import type { AccentTheme, AppLang, ContinueWatchingItem, MediaItem, UserProfile } from '../types';

const PROFILES_KEY = 'nasaflix_profiles_v1';
const ACTIVE_PROFILE_KEY = 'nasaflix_active_profile_v1';
const ACCENT_KEY = 'nasaflix_accent_v1';
const LANG_KEY = 'nasaflix_lang_v1';

const DEFAULT_PROFILES: UserProfile[] = [
  { id: 'main', name: 'Main', color: '#e50914', initial: 'M' },
  { id: 'anime', name: 'Anime', color: '#8b5cf6', initial: 'A' },
  { id: 'kids', name: 'Kids', color: '#0ea5e9', initial: 'K' },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function loadProfiles(): UserProfile[] {
  const list = safeRead<UserProfile[]>(PROFILES_KEY, DEFAULT_PROFILES);
  return Array.isArray(list) && list.length > 0 ? list : DEFAULT_PROFILES;
}

export function saveProfiles(profiles: UserProfile[]): void {
  safeWrite(PROFILES_KEY, profiles);
}

export function loadActiveProfileId(): string {
  return safeRead<string>(ACTIVE_PROFILE_KEY, 'main');
}

export function saveActiveProfileId(id: string): void {
  safeWrite(ACTIVE_PROFILE_KEY, id);
}

export function loadAccent(): AccentTheme {
  const val = safeRead<AccentTheme>(ACCENT_KEY, 'red');
  return ['red', 'violet', 'sky', 'amber'].includes(val) ? val : 'red';
}

export function saveAccent(accent: AccentTheme): void {
  safeWrite(ACCENT_KEY, accent);
}

export function loadLang(): AppLang {
  const val = safeRead<AppLang>(LANG_KEY, 'ar');
  return val === 'en' ? 'en' : 'ar';
}

export function saveLang(lang: AppLang): void {
  safeWrite(LANG_KEY, lang);
}

// Profile-scoped collections
const listKey = (profileId: string) => `nasaflix_mylist_${profileId}`;
const likedKey = (profileId: string) => `nasaflix_liked_${profileId}`;
const historyKey = (profileId: string) => `nasaflix_history_${profileId}`;

export function loadMyList(profileId: string): MediaItem[] {
  const data = safeRead<MediaItem[]>(listKey(profileId), []);
  return Array.isArray(data) ? data : [];
}

export function saveMyList(profileId: string, items: MediaItem[]): void {
  safeWrite(listKey(profileId), items);
}

export function loadLiked(profileId: string): MediaItem[] {
  const data = safeRead<MediaItem[]>(likedKey(profileId), []);
  return Array.isArray(data) ? data : [];
}

export function saveLiked(profileId: string, items: MediaItem[]): void {
  safeWrite(likedKey(profileId), items);
}

export function loadHistory(profileId: string): ContinueWatchingItem[] {
  const data = safeRead<ContinueWatchingItem[]>(historyKey(profileId), []);
  if (!Array.isArray(data)) return [];
  return data.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function saveWatchProgress(
  profileId: string,
  item: MediaItem,
  currentTime: number,
  duration: number
): ContinueWatchingItem[] {
  const list = loadHistory(profileId);
  const filtered = list.filter((entry) => !(entry.item.id === item.id && entry.item.kind === item.kind));

  const validProgress = Number.isFinite(currentTime) && Number.isFinite(duration) && duration > 0;
  if (validProgress && currentTime / duration >= 0.95) {
    safeWrite(historyKey(profileId), filtered);
    return filtered;
  }

  const next: ContinueWatchingItem[] = [
    {
      item,
      currentTime: validProgress ? currentTime : 0,
      duration: validProgress ? duration : 0,
      updatedAt: Date.now(),
    },
    ...filtered,
  ].slice(0, 30);

  safeWrite(historyKey(profileId), next);
  return next;
}

export function removeHistoryItem(profileId: string, id: string, kind: MediaItem['kind']): ContinueWatchingItem[] {
  const filtered = loadHistory(profileId).filter(
    (entry) => !(entry.item.id === id && entry.item.kind === kind)
  );
  safeWrite(historyKey(profileId), filtered);
  return filtered;
}

export function clearHistory(profileId: string): void {
  safeWrite(historyKey(profileId), []);
}

export function formatDownloads(count?: number, lang: AppLang = 'ar'): string | null {
  if (!count || count <= 0) return null;
  if (count >= 1_000_000) {
    return lang === 'ar' ? `${(count / 1_000_000).toFixed(1)}م مشاهدة` : `${(count / 1_000_000).toFixed(1)}M views`;
  }
  if (count >= 1_000) {
    return lang === 'ar' ? `${Math.round(count / 1_000)}ألف مشاهدة` : `${Math.round(count / 1_000)}K views`;
  }
  return lang === 'ar' ? `${count} مشاهدة` : `${count} views`;
}

export function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
