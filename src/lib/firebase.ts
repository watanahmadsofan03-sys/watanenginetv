import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported } from 'firebase/analytics';
import {
  GoogleAuthProvider,
  getAuth,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
  type UserCredential,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const SAME_ORIGIN_AUTH_HOST = 'watan-tv.vercel.app';
const isSameOriginAuthHost =
  typeof window !== 'undefined' && window.location.hostname === SAME_ORIGIN_AUTH_HOST;

const resolvedFirebaseConfig = isSameOriginAuthHost
  ? { ...firebaseConfig, authDomain: SAME_ORIGIN_AUTH_HOST }
  : firebaseConfig;

const app = initializeApp(resolvedFirebaseConfig);

if (typeof window !== 'undefined' && resolvedFirebaseConfig.measurementId) {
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
  resolvedFirebaseConfig.firestoreDatabaseId || '(default)'
);

// Use standard getAuth(app) so Firebase manages IndexedDB/localStorage persistence and popup/redirect
// resolution natively without mismatched custom resolver state across tabs.
export const auth = getAuth(app);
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

// Optional connectivity check (not auto-invoked on boot to avoid unauthenticated read noise)
export async function testConnection(): Promise<void> {
  if (!navigator.onLine) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === 'failed-precondition' || code === 'invalid-argument') {
      console.warn('Firestore configuration notice:', (error as Error).message);
    }
  }
}

const REDIRECT_FLAG_KEY = 'watan_pending_google_redirect_v2';
const REDIRECT_TTL_MS = 3 * 60 * 1000;
let activeSignIn: Promise<UserCredential> | null = null;

function isMobileOrTabletDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|SamsungBrowser/i.test(navigator.userAgent);
}

function setRedirectFlag(): void {
  try {
    localStorage.setItem(REDIRECT_FLAG_KEY, String(Date.now()));
  } catch {
    try {
      sessionStorage.setItem(REDIRECT_FLAG_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  }
}

function readAndClearRedirectFlag(): boolean {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(REDIRECT_FLAG_KEY);
    if (raw) localStorage.removeItem(REDIRECT_FLAG_KEY);
  } catch {
    // ignore storage errors
  }
  if (!raw) {
    try {
      raw = sessionStorage.getItem(REDIRECT_FLAG_KEY);
      if (raw) sessionStorage.removeItem(REDIRECT_FLAG_KEY);
    } catch {
      // ignore storage errors
    }
  }
  if (!raw) return false;
  const ts = Number(raw);
  return Number.isFinite(ts) && Date.now() - ts < REDIRECT_TTL_MS;
}

function clearRedirectFlag(): void {
  try {
    localStorage.removeItem(REDIRECT_FLAG_KEY);
  } catch {
    // ignore storage errors
  }
  try {
    sessionStorage.removeItem(REDIRECT_FLAG_KEY);
  } catch {
    // ignore storage errors
  }
}

export function hasPendingGoogleRedirect(): boolean {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(REDIRECT_FLAG_KEY);
  } catch {
    // ignore
  }
  if (!raw) {
    try {
      raw = sessionStorage.getItem(REDIRECT_FLAG_KEY);
    } catch {
      // ignore
    }
  }
  if (!raw) return false;
  const ts = Number(raw);
  return Number.isFinite(ts) && Date.now() - ts < REDIRECT_TTL_MS;
}

export function waitForAuthUser(timeoutMs = 1500): Promise<User | null> {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (user: User | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      unsub();
      resolve(user);
    };
    const unsub = auth.onAuthStateChanged((user) => {
      if (user) finish(user);
    });
    const timer = window.setTimeout(() => finish(auth.currentUser), timeoutMs);
  });
}

export function signInWithGoogle(): Promise<UserCredential | null> {
  if (activeSignIn) return activeSignIn;
  // On phone/tablet browsers running on our same-origin Vercel host, redirect sign-in
  // avoids mobile popup-drop bugs and works without third-party cookie restrictions.
  if (isSameOriginAuthHost && isMobileOrTabletDevice()) {
    setRedirectFlag();
    return signInWithRedirect(auth, googleProvider).then(() => null);
  }
  // Clear any stale redirect flag and invoke signInWithPopup synchronously inside the click gesture
  clearRedirectFlag();
  const promise = signInWithPopup(auth, googleProvider).finally(() => {
    activeSignIn = null;
  });
  activeSignIn = promise;
  return promise;
}

export function signInWithGoogleRedirect(): Promise<void> {
  setRedirectFlag();
  return signInWithRedirect(auth, googleProvider);
}

export interface RedirectCheckResult {
  credential: UserCredential | null;
  errorCode: string | null;
  droppedSession: boolean;
}

export async function consumeGoogleRedirectResult(): Promise<RedirectCheckResult> {
  const hadPending = readAndClearRedirectFlag();

  try {
    const credential = await getRedirectResult(auth);
    if (credential?.user) {
      return { credential, errorCode: null, droppedSession: false };
    }
    const existing = await waitForAuthUser(hadPending ? 1200 : 0);
    if (existing) {
      return { credential: null, errorCode: null, droppedSession: false };
    }
    return {
      credential: null,
      errorCode: null,
      droppedSession: hadPending,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || 'unknown';
    console.warn('Redirect sign-in notice:', code, err);
    return {
      credential: null,
      errorCode: code,
      droppedSession: false,
    };
  }
}

export function getGoogleAuthErrorMessage(err: unknown, lang: 'ar' | 'en'): string {
  const code = typeof err === 'string' ? err : (err as { code?: string })?.code || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (lang === 'ar') {
    switch (code) {
      case 'auth/popup-closed-by-user':
        return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية. جرّب الضغط مجدداً أو افتح الموقع في متصفح Chrome أو ادخل كضيف.';
      case 'auth/cancelled-popup-request':
        return 'تم إلغاء الطلب السابق، يرجى الضغط مرة واحدة فقط للمتابعة.';
      case 'auth/popup-blocked':
        return 'قام المتصفح بحظر نافذة جوجل المنبثقة. اسمح بالنوافذ المنبثقة أو استخدم زر الطريقة البديلة بالأسفل.';
      case 'auth/unauthorized-domain':
        return `هذا النطاق (${host}) غير مضاف في النطاقات المصرّح بها داخل إعدادات Firebase Auth.`;
      case 'auth/operation-not-allowed':
        return 'خيار تسجيل الدخول بحساب جوجل غير مفعّل في إعدادات Firebase Auth.';
      case 'auth/network-request-failed':
        return 'تعذر الاتصال بخدمات جوجل. تحقق من الاتصال بالإنترنت أو عطّل مانع الإعلانات مؤقتاً.';
      case 'auth/web-storage-unsupported':
        return 'المتصفح يمنع تخزين بيانات الجلسة هنا. فعّل الكوكيز أو افتح الموقع في تبويب عادي.';
      case 'auth/operation-not-supported-in-this-environment':
        return 'تسجيل الدخول المنبثق غير مدعوم داخل هذا الإطار. افتح الموقع في تبويب مستقل ثم سجّل دخولك.';
      case 'auth/internal-error':
        return 'حدث خطأ داخلي من متصفحك أو الإطار المضمّن. جرّب فتح الموقع في تبويب مستقل.';
      case 'auth/redirect-dropped':
        return 'متصفحك منع حفظ جلسة إعادة التوجيه بعد اختيار الحساب (حظر كوكيز الطرف الثالث). استخدم زر "المتابعة بحساب جوجل" في نافذة منبثقة من متصفح Chrome، أو فعّل الكوكيز، أو تصفح كضيف.';
      default:
        return code
          ? `تعذر تسجيل الدخول بحساب جوجل (${code}). جرّب فتح الموقع في تبويب مستقل.`
          : 'تعذر تسجيل الدخول بحساب جوجل، يرجى المحاولة مجدداً.';
    }
  }

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'The sign-in popup was closed before completing. Try again in Chrome or browse as guest.';
    case 'auth/cancelled-popup-request':
      return 'Previous sign-in request was cancelled. Please click once to retry.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google popup. Allow popups or try the redirect option below.';
    case 'auth/unauthorized-domain':
      return `Domain (${host}) is not listed in Firebase Auth authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is disabled in Firebase Auth settings.';
    case 'auth/network-request-failed':
      return 'Network error reaching Google. Check your connection or ad blocker.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage is blocked. Enable cookies or open in a standard tab.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Popup sign-in is not supported in this embedded frame. Open in a new tab.';
    case 'auth/internal-error':
      return 'Internal auth error in this browser/frame. Try opening the app in a new tab.';
    case 'auth/redirect-dropped':
      return 'Your browser dropped the redirect session (third-party cookie blocking). Use popup sign-in in Chrome, enable cookies, or continue as guest.';
    default:
      return code
        ? `Google sign-in failed (${code}). Try opening the app in a new tab.`
        : 'Google sign-in failed. Please try again.';
  }
}

export async function signOutAccount() {
  return signOut(auth);
}
