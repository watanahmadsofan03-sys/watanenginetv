import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { AccentTheme, AppLang, ContinueWatchingItem, MediaItem } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

function toSafeKey(kind: MediaItem['kind'], id: string): string {
  const cleaned = `${kind}_${id}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned.slice(0, 120);
}

function clampStr(val: string | undefined, max: number): string {
  if (!val) return '';
  return val.slice(0, max);
}

function buildSavedPayload(uid: string, item: MediaItem) {
  const payload: Record<string, unknown> = {
    ownerId: uid,
    mediaId: clampStr(item.id, 128),
    kind: item.kind,
    title: clampStr(item.title || 'Untitled', 200),
    source: item.source,
    createdAt: serverTimestamp(),
  };
  if (item.posterUrl) payload.posterUrl = clampStr(item.posterUrl, 600);
  if (item.backdropUrl) payload.backdropUrl = clampStr(item.backdropUrl, 600);
  if (item.year) payload.year = clampStr(item.year, 20);
  if (item.genres[0]) payload.genre = clampStr(item.genres[0], 60);
  if (typeof item.rating === 'number' && Number.isFinite(item.rating)) {
    payload.rating = Math.min(100, Math.max(0, item.rating));
  }
  if (item.trailerId) payload.trailerId = clampStr(item.trailerId, 64);
  return payload;
}

function docToMediaItem(data: Record<string, unknown>): MediaItem {
  return {
    id: String(data.mediaId || ''),
    kind: (data.kind as MediaItem['kind']) || 'movie',
    title: String(data.title || ''),
    description: '',
    year: typeof data.year === 'string' ? data.year : '—',
    rating: typeof data.rating === 'number' ? data.rating : null,
    genres: typeof data.genre === 'string' && data.genre ? [data.genre] : [],
    posterUrl: typeof data.posterUrl === 'string' ? data.posterUrl : '',
    backdropUrl: typeof data.backdropUrl === 'string' ? data.backdropUrl : '',
    source: (data.source as MediaItem['source']) || 'archive',
    trailerId: typeof data.trailerId === 'string' ? data.trailerId : undefined,
  };
}

export async function ensureUserSettings(
  user: User,
  defaults: { accent: AccentTheme; lang: AppLang }
): Promise<{ accent?: AccentTheme; lang?: AppLang } | null> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const displayName = clampStr(user.displayName || 'WATAN TV Member', 80);
      const data: Record<string, unknown> = {
        ownerId: user.uid,
        displayName,
        accent: defaults.accent,
        lang: defaults.lang,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (user.photoURL) data.photoURL = clampStr(user.photoURL, 500);
      await setDoc(ref, data);
      return defaults;
    }
    const existing = snap.data();
    return {
      accent: ['red', 'violet', 'sky', 'amber'].includes(existing.accent) ? existing.accent : undefined,
      lang: existing.lang === 'en' || existing.lang === 'ar' ? existing.lang : undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  prefs: { accent?: AccentTheme; lang?: AppLang }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (prefs.accent) patch.accent = prefs.accent;
    if (prefs.lang) patch.lang = prefs.lang;
    await updateDoc(ref, patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadCloudCollection(
  uid: string,
  sub: 'mylist' | 'liked'
): Promise<MediaItem[]> {
  const path = `users/${uid}/${sub}`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => docToMediaItem(d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function toggleCloudSaved(
  uid: string,
  sub: 'mylist' | 'liked',
  item: MediaItem,
  add: boolean
): Promise<void> {
  const key = toSafeKey(item.kind, item.id);
  const path = `users/${uid}/${sub}/${key}`;
  try {
    const ref = doc(db, 'users', uid, sub, key);
    if (add) {
      await setDoc(ref, buildSavedPayload(uid, item));
    } else {
      await deleteDoc(ref);
    }
  } catch (err) {
    handleFirestoreError(err, add ? OperationType.CREATE : OperationType.DELETE, path);
  }
}

export async function loadCloudHistory(uid: string): Promise<ContinueWatchingItem[]> {
  const path = `users/${uid}/history`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const entries: ContinueWatchingItem[] = snap.docs.map((d) => {
      const data = d.data();
      const updated = data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now();
      return {
        item: docToMediaItem(data),
        currentTime: typeof data.currentTime === 'number' ? data.currentTime : 0,
        duration: typeof data.duration === 'number' ? data.duration : 0,
        updatedAt: updated,
      };
    });
    return entries.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCloudHistory(
  uid: string,
  item: MediaItem,
  currentTime: number,
  duration: number
): Promise<void> {
  const key = toSafeKey(item.kind, item.id);
  const path = `users/${uid}/history/${key}`;
  try {
    const ref = doc(db, 'users', uid, 'history', key);
    const safeCurrent = Math.min(86400, Math.max(0, Number.isFinite(currentTime) ? currentTime : 0));
    const safeDuration = Math.min(86400, Math.max(0, Number.isFinite(duration) ? duration : 0));

    if (safeDuration > 0 && safeCurrent / safeDuration >= 0.95) {
      await deleteDoc(ref);
      return;
    }

    const snap = await getDoc(ref);
    const base: Record<string, unknown> = {
      title: clampStr(item.title || 'Untitled', 200),
      source: item.source,
      currentTime: safeCurrent,
      duration: safeDuration,
      updatedAt: serverTimestamp(),
    };
    if (item.posterUrl) base.posterUrl = clampStr(item.posterUrl, 600);
    if (item.backdropUrl) base.backdropUrl = clampStr(item.backdropUrl, 600);
    if (item.year) base.year = clampStr(item.year, 20);
    if (item.genres[0]) base.genre = clampStr(item.genres[0], 60);
    if (typeof item.rating === 'number' && Number.isFinite(item.rating)) {
      base.rating = Math.min(100, Math.max(0, item.rating));
    }
    if (item.trailerId) base.trailerId = clampStr(item.trailerId, 64);

    if (snap.exists()) {
      await updateDoc(ref, base);
    } else {
      await setDoc(ref, {
        ...base,
        ownerId: uid,
        mediaId: clampStr(item.id, 128),
        kind: item.kind,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeCloudHistoryItem(uid: string, item: MediaItem): Promise<void> {
  const key = toSafeKey(item.kind, item.id);
  const path = `users/${uid}/history/${key}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'history', key));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearCloudHistory(uid: string): Promise<void> {
  const path = `users/${uid}/history`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
