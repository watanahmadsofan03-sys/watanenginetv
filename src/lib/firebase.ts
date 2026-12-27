import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported } from 'firebase/analytics';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  getRedirectResult,
  inMemoryPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type UserCredential,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

if (typeof window !== 'undefined' && firebaseConfig.measurementId) {
  void isAnalyticsSupported()
    .then((supported) => {
      if (supported) getAnalytics(app);
    })
    .catch(() => {
      // Ignore blocked analytics (e.g. ad blockers / privacy browsers)
    });
}

// Explicitly pass firestoreDatabaseId from firebase-applet-config.json
// Use forced HTTP long-polling so Firestore connects immediately inside iframes and strict proxies
// instead of stalling 10 seconds on WebChannel.
export const db = initializeFirestore(
  app,
  { experimentalForceLongPolling: true },
  firebaseConfig.firestoreDatabaseId || '(default)'
);

function createFirebaseAuth(): Auth {
  try {
    return initializeAuth(app, {
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const auth = createFirebaseAuth();
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Non-blocking startup connectivity check (avoids noisy error logs on offline/sandboxed frames)
export async function testConnection(): Promise<void> {
  if (!navigator.onLine) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    // permission-denied or unavailable in unauthenticated/sandboxed boot is expected and safe to ignore
    const code = (error as { code?: string })?.code;
    if (code === 'failed-precondition' || code === 'invalid-argument') {
      console.warn('Firestore configuration notice:', (error as Error).message);
    }
  }
}

let activeSignIn: Promise<UserCredential> | null = null;

export function signInWithGoogle(): Promise<UserCredential> {
  if (activeSignIn) return activeSignIn;
  // Call signInWithPopup synchronously inside the click gesture so browsers don't block it
  const promise = signInWithPopup(auth, googleProvider, browserPopupRedirectResolver).finally(() => {
    activeSignIn = null;
  });
  activeSignIn = promise;
  return promise;
}

export function signInWithGoogleRedirect(): Promise<void> {
  return signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
}

export async function consumeGoogleRedirectResult(): Promise<UserCredential | null> {
  try {
    return await getRedirectResult(auth, browserPopupRedirectResolver);
  } catch (err) {
    console.warn('Redirect sign-in notice:', (err as { code?: string })?.code || err);
    return null;
  }
}

export function getGoogleAuthErrorMessage(err: unknown, lang: 'ar' | 'en'): string {
  const code = (err as { code?: string })?.code || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (lang === 'ar') {
    switch (code) {
      case 'auth/popup-closed-by-user':
        return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية. جرّب الضغط مجدداً أو فتح الموقع في تبويب مستقل.';
      case 'auth/cancelled-popup-request':
        return 'تم إلغاء الطلب السابق، يرجى الضغط مرة واحدة فقط للمتابعة.';
      case 'auth/popup-blocked':
        return 'قام المتصفح بحظر نافذة جوجل المنبثقة. اسمح بالنوافذ المنبثقة أو افتح الموقع في تبويب مستقل.';
      case 'auth/unauthorized-domain':
        return `هذا النطاق (${host}) غير مضاف في النطاقات المصرّح بها داخل إعدادات Firebase Auth.`;
      case 'auth/operation-not-allowed':
        return 'خيار تسجيل الدخول بحساب جوجل غير مفعّل في إعدادات Firebase Auth.';
      case 'auth/network-request-failed':
        return 'تعذر الاتصال بخدمات جوجل. تحقق من الاتصال بالإنترنت أو عطّل مانع الإعلانات مؤقتاً.';
      case 'auth/web-storage-unsupported':
        return 'المتصفح يمنع تخزين بيانات الجلسة هنا. جرّب فتح الموقع في تبويب عادي.';
      case 'auth/operation-not-supported-in-this-environment':
        return 'تسجيل الدخول المنبثق غير مدعوم داخل هذا الإطار. افتح الموقع في تبويب مستقل ثم سجّل دخولك.';
      case 'auth/internal-error':
        return 'حدث خطأ داخلي من متصفحك أو الإطار المضمّن. افتح الموقع في تبويب مستقل وحاول مجدداً.';
      default:
        return code
          ? `تعذر تسجيل الدخول بحساب جوجل (${code}). جرّب فتح الموقع في تبويب مستقل.`
          : 'تعذر تسجيل الدخول بحساب جوجل، يرجى المحاولة مجدداً.';
    }
  }

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'The sign-in popup was closed before completing. Try again or open the app in a new tab.';
    case 'auth/cancelled-popup-request':
      return 'Previous sign-in request was cancelled. Please click once to retry.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google popup. Allow popups or open the app in a new tab.';
    case 'auth/unauthorized-domain':
      return `Domain (${host}) is not listed in Firebase Auth authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is disabled in Firebase Auth settings.';
    case 'auth/network-request-failed':
      return 'Network error reaching Google. Check your connection or ad blocker.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage is blocked in this mode. Open the app in a standard tab.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Popup sign-in is not supported in this embedded frame. Open in a new tab.';
    case 'auth/internal-error':
      return 'Internal auth error in this browser/frame. Try opening the app in a new tab.';
    default:
      return code
        ? `Google sign-in failed (${code}). Try opening the app in a new tab.`
        : 'Google sign-in failed. Please try again.';
  }
}

export async function signOutAccount() {
  return signOut(auth);
}
