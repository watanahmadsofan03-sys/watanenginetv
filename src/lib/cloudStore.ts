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

export const ADMIN_EMAIL = 'watanahmadsofan03@gmail.com';

export function isAdminUser(user: User | null): boolean {
  return Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function customEntryToMediaItem(entry: import('../types').CustomMediaEntry): MediaItem {
  const firstDirect = entry.servers.find((s) => s.type === 'direct' || s.type === 'hls');
  const firstEmbed = entry.servers.find((s) => s.type === 'embed');
  return {
    id: entry.id,
    kind: entry.kind,
    title: entry.title,
    description: entry.description || '',
    year: entry.year || '—',
    rating: entry.rating,
    genres: entry.genre ? [entry.genre] : [],
    posterUrl: entry.posterUrl,
    backdropUrl: entry.backdropUrl || entry.posterUrl,
    source: 'custom',
    streamUrl: firstDirect?.url,
    embedUrl: firstEmbed?.url,
    privateServers: entry.servers,
  };
}

export async function loadCustomMedia(): Promise<import('../types').CustomMediaEntry[]> {
  try {
    const q = query(collection(db, 'custom_media'), limit(100));
    const snap = await getDocs(q);
    const entries: import('../types').CustomMediaEntry[] = [];
    snap.docs.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawServers = Array.isArray(data.servers) ? data.servers : [];
      const servers: import('../types').PrivateServer[] = rawServers
        .map((s, idx) => {
          const obj = s as Record<string, unknown>;
          const url = typeof obj.url === 'string' ? obj.url.trim() : '';
          if (!isSafeHttpUrl(url)) return null;
          return {
            id: typeof obj.id === 'string' && obj.id ? obj.id : `srv_${idx + 1}`,
            name: clampStr(typeof obj.name === 'string' ? obj.name : `Server ${idx + 1}`, 60),
            quality: clampStr(typeof obj.quality === 'string' ? obj.quality : 'HD', 20),
            type: obj.type === 'embed' ? 'embed' : obj.type === 'hls' ? 'hls' : 'direct',
            url: clampStr(url, 800),
          } satisfies import('../types').PrivateServer;
        })
        .filter((s): s is import('../types').PrivateServer => Boolean(s));

      entries.push({
        id: d.id,
        ownerId: String(data.ownerId || ''),
        title: String(data.title || 'Untitled'),
        description: typeof data.description === 'string' ? data.description : '',
        kind: data.kind === 'series' || data.kind === 'anime' ? data.kind : 'movie',
        year: typeof data.year === 'string' ? data.year : '—',
        rating: typeof data.rating === 'number' ? data.rating : null,
        genre: typeof data.genre === 'string' ? data.genre : '',
        posterUrl: typeof data.posterUrl === 'string' ? data.posterUrl : '',
        backdropUrl: typeof data.backdropUrl === 'string' ? data.backdropUrl : '',
        servers,
        updatedAt: (data.updatedAt as { toMillis?: () => number })?.toMillis?.() || Date.now(),
      });
    });
    return entries.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export async function saveCustomMedia(
  user: User,
  payload: Omit<import('../types').CustomMediaEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || `watan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'custom_media', id);
  const cleanServers = payload.servers
    .filter((s) => isSafeHttpUrl(s.url))
    .slice(0, 12)
    .map((s, idx) => ({
      id: clampStr(s.id || `srv_${idx + 1}`, 40),
      name: clampStr(s.name.trim() || `Server ${idx + 1}`, 60),
      quality: clampStr(s.quality.trim() || 'HD', 20),
      type: s.type === 'embed' ? 'embed' : s.type === 'hls' ? 'hls' : 'direct',
      url: clampStr(s.url.trim(), 800),
    }));

  if (cleanServers.length === 0) {
    throw new Error('Please add at least one valid video server URL (http/https).');
  }

  const data: Record<string, unknown> = {
    ownerId: user.uid,
    title: clampStr(payload.title.trim(), 200),
    description: clampStr(payload.description.trim(), 1500),
    kind: payload.kind,
    year: clampStr(payload.year.trim() || '—', 20),
    genre: clampStr(payload.genre.trim(), 60),
    posterUrl: isSafeHttpUrl(payload.posterUrl) ? clampStr(payload.posterUrl.trim(), 600) : '',
    backdropUrl: isSafeHttpUrl(payload.backdropUrl) ? clampStr(payload.backdropUrl.trim(), 600) : '',
    servers: cleanServers,
    updatedAt: serverTimestamp(),
  };

  if (typeof payload.rating === 'number' && Number.isFinite(payload.rating)) {
    data.rating = Math.min(10, Math.max(0, payload.rating));
  }

  if (!existingId) {
    data.createdAt = serverTimestamp();
  }

  try {
    if (existingId) {
      await updateDoc(ref, data);
    } else {
      await setDoc(ref, data);
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `custom_media/${id}`);
  }
}

export async function deleteCustomMedia(id: string): Promise<void> {
  const path = `custom_media/${id}`;
  try {
    await deleteDoc(doc(db, 'custom_media', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
