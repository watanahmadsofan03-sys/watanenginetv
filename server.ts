import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AnimeDetail,
  AnimeSortKey,
  CastMember,
  CatalogDetail,
  CategoryShelf,
  MediaItem,
  MovieCategoryKey,
  MovieDetail,
  SeriesDetail,
  SeriesEpisode,
  SortOption,
  VideoSource,
  YouTubeOfficialItem,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Preserve window.opener channel so Firebase Google Sign-In popups resolve cleanly
app.use((_req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

// Lightweight in-memory TTL cache to keep all 3 free APIs fast and polite
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T, ttlMs = CACHE_TTL_MS): void {
  if (cache.size > 400) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function stripHtml(raw: unknown): string {
  if (typeof raw !== 'string') {
    if (Array.isArray(raw)) return stripHtml(raw.join(' '));
    return '';
  }
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateText(text: string, maxLen = 280): string {
  if (!text) return '';
  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${lastSpace > 120 ? sliced.slice(0, lastSpace) : sliced}...`;
}

function normalizeYear(raw: unknown): string {
  if (!raw) return '—';
  const match = String(raw).match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
  return match ? match[1] : String(raw).slice(0, 4);
}

function formatRuntime(raw: unknown): string | undefined {
  if (!raw) return undefined;
  const str = String(raw).trim();
  if (!str) return undefined;
  if (/^\d+(\.\d+)?$/.test(str)) {
    const totalSeconds = Math.round(Number(str));
    if (totalSeconds <= 0) return undefined;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${Math.max(1, minutes)}m`;
  }
  const parts = str.split(':').map((p) => Number(p));
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    const [h, m] = parts;
    return h > 0 ? `${h}h ${m}m` : `${Math.max(1, m)}m`;
  }
  if (parts.length === 2 && parts.every((n) => !Number.isNaN(n))) {
    const [m] = parts;
    return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.max(1, m)}m`;
  }
  return str;
}

function extractGenres(subject: unknown, fallback: string): string[] {
  const list = Array.isArray(subject)
    ? subject
    : typeof subject === 'string'
      ? subject.split(/[;,]/)
      : [];
  const cleaned: string[] = [];
  for (const item of list) {
    const s = String(item).trim();
    if (!s || s.length > 22 || /archive|collection|domain|youtube|video|movie|movies|film/i.test(s)) {
      continue;
    }
    if (!cleaned.includes(s)) cleaned.push(s);
    if (cleaned.length >= 3) break;
  }
  return cleaned.length > 0 ? cleaned : [fallback];
}

function sanitizeSearchTerm(q: string): string {
  return q
    .replace(/[()[\]{}"'^~*:?\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

const HAS_ARABIC_RE = /[\u0600-\u06FF]/;

const POPULAR_ARABIC_ALIASES: Record<string, string> = {
  'سبايدر مان': 'Spider-Man',
  'سبايدرمان': 'Spider-Man',
  'الرجل العنكبوت': 'Spider-Man',
  'جودزيلا': 'Godzilla',
  'غودزيلا': 'Godzilla',
  'باتمان': 'Batman',
  'الرجل الوطواط': 'Batman',
  'سوبرمان': 'Superman',
  'سوبر مان': 'Superman',
  'افينجرز': 'Avengers',
  'أفينجرز': 'Avengers',
  'المنتقمون': 'Avengers',
  'ايرون مان': 'Iron Man',
  'آيرون مان': 'Iron Man',
  'هاري بوتر': 'Harry Potter',
  'انترستيلر': 'Interstellar',
  'إنترستيلر': 'Interstellar',
  'ديون': 'Dune',
  'جوكر': 'Joker',
  'الفيل الازرق': 'The Blue Elephant',
  'الفيل الأزرق': 'The Blue Elephant',
  'ولاد رزق': 'Welad Rizk',
  'الممر': 'El Mamar',
  'كيرا والجن': 'Kira El Gin',
  'جون ويك': 'John Wick',
  'افاتار': 'Avatar',
  'أفاتار': 'Avatar',
  'ديدبول': 'Deadpool',
  'فاست اند فيوريوس': 'Fast & Furious',
  'المهمة المستحيلة': 'Mission Impossible',
  'سيد الخواتم': 'Lord of the Rings',
  'حرب النجوم': 'Star Wars',
  'ناروتو': 'Naruto',
  'ون بيس': 'One Piece',
  'هجوم العمالقة': 'Attack on Titan',
};

async function resolveEnglishSearchTerm(rawQuery: string): Promise<string | null> {
  const clean = sanitizeSearchTerm(rawQuery);
  if (!clean || !HAS_ARABIC_RE.test(clean)) return null;

  const normalizedKey = clean.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
  for (const [ar, en] of Object.entries(POPULAR_ARABIC_ALIASES)) {
    const arNorm = ar.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
    if (normalizedKey === arNorm || normalizedKey.includes(arNorm)) {
      return en;
    }
  }

  const cacheKey = `ar2en:${clean.toLowerCase()}`;
  const cached = getCached<string>(cacheKey);
  if (cached) return cached;

  try {
    const url = `https://ar.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      clean
    )}&gsrlimit=3&prop=langlinks&lllang=en&format=json`;
    const data = (await fetchJsonWithTimeout(url, undefined, 7000)) as {
      query?: {
        pages?: Record<
          string,
          { index?: number; title?: string; langlinks?: Array<{ '*': string }> }
        >;
      };
    };

    const pages = Object.values(data?.query?.pages || {}).sort(
      (a, b) => (a.index || 99) - (b.index || 99)
    );
    const candidates: string[] = [];
    for (const p of pages) {
      const en = p.langlinks?.[0]?.['*'];
      if (!en) continue;
      if (/^list of /i.test(en)) continue;
      const stripped = en.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
      if (stripped && !HAS_ARABIC_RE.test(stripped)) {
        candidates.push(stripped);
      }
    }

    let best = candidates[0] || '';
    const shorter = candidates.find((c) => best.startsWith(c) && c.length >= 3);
    if (shorter) best = shorter;
    const colonHead = best.split(':')[0].trim();
    if (colonHead.length >= 3 && candidates.some((c) => c.toLowerCase().startsWith(colonHead.toLowerCase()))) {
      best = colonHead;
    }

    if (best) setCached(cacheKey, best, 24 * 60 * 60 * 1000);
    return best || null;
  } catch {
    return null;
  }
}

async function fetchJsonWithTimeout(url: string, init?: RequestInit, timeoutMs = 12000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': 'WATAN-TV/1.0 (+free-public-apis)',
        Accept: 'application/json',
        ...(init?.headers || {}),
      },
    });
    if (!response.ok) {
      throw new Error(`Upstream API HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// ---------- 1. INTERNET ARCHIVE (FREE PLAYABLE MOVIES) ----------

interface ArchiveDoc {
  identifier: string;
  title?: string | string[];
  description?: string | string[];
  year?: string | number;
  date?: string;
  downloads?: number;
  avg_rating?: number;
  subject?: string | string[];
  creator?: string | string[];
  language?: string | string[];
}

interface ArchiveSearchResponse {
  response?: {
    docs?: ArchiveDoc[];
    numFound?: number;
  };
}

const ARCHIVE_CATEGORY_QUERIES: Record<MovieCategoryKey, { query: string; label: string }> = {
  all: {
    query: 'collection:(feature_films OR SciFi_Horror OR Film_Noir OR Comedy_Films) AND mediatype:movies AND format:"h.264"',
    label: 'Feature',
  },
  hd_movies: {
    query: 'mediatype:movies AND format:"h.264" AND collection:(nasa OR blender_foundation OR SciFi_Horror OR feature_films OR Film_Noir OR Comedy_Films) AND (subject:("4k" OR "1080p" OR "hd" OR "restored" OR "remastered" OR "blender" OR "open movie") OR title:("1080p" OR "4K" OR "HD" OR "Remastered" OR "Restored")) AND NOT title:("hindi" OR "tamil" OR "telugu" OR "malayalam" OR "dubbed" OR "brrip" OR "blu ray" OR "dvdrip" OR "x264" OR "hevc" OR "2020" OR "2021" OR "2022" OR "2023" OR "2024")',
    label: 'HD / 4K',
  },
  arabic_movies: {
    query: 'mediatype:movies AND format:"h.264" AND (subject:("egyptian cinema" OR "egyptian film" OR "egyptian movie" OR "classic arabic" OR "arabic movie" OR "arabic film") OR title:("فيلم عربي" OR "فيلم مصري" OR "فيلم قديم" OR "فيلم مغربي" OR "فيلم الرسالة")) AND NOT subject:(fatwa OR quran OR lecture OR islam OR jihad OR sermon OR fiqh OR tafsir)',
    label: 'أفلام عربية',
  },
  arabic_series: {
    query: 'mediatype:movies AND format:"h.264" AND (title:("مسلسل" OR "حكايات" OR "كرتون") OR subject:("arabic series" OR "arabic drama" OR "مسلسل")) AND NOT title:("فتاوى" OR "فتوى" OR "درس" OR "تفسير" OR "خطبة" OR "الشيخ" OR "صلاة" OR "قرآن" OR "فقه" OR "سورة" OR "حديث" OR "شرعية") AND NOT subject:(fatwa OR quran OR lecture OR sermon OR fiqh OR tafsir OR jihad)',
    label: 'مسلسل عربي',
  },
  world_cinema: {
    query: 'mediatype:movies AND (collection:feature_films OR collection:Classic_Cinema) AND subject:("japanese" OR "italian" OR "french" OR "german" OR "spanish" OR "korean" OR "world cinema" OR "foreign") AND format:"h.264" AND NOT title:("libertines" OR "erotic" OR "sex" OR "nude" OR "hindi" OR "bollywood" OR "rockstar" OR "madame and her niece" OR "nekromantik" OR "pleasures of the flesh" OR "carne" OR "sniper")',
    label: 'World Cinema',
  },
  scifi: {
    query: 'collection:SciFi_Horror AND subject:("sci-fi" OR "science fiction" OR space OR alien OR robot) AND mediatype:movies',
    label: 'Sci-Fi',
  },
  noir: {
    query: 'collection:Film_Noir AND mediatype:movies',
    label: 'Film Noir',
  },
  comedy: {
    query: 'collection:Comedy_Films AND mediatype:movies',
    label: 'Comedy',
  },
  horror: {
    query: 'collection:SciFi_Horror AND subject:(horror OR zombie OR vampire OR monster OR ghost) AND mediatype:movies',
    label: 'Horror',
  },
  animation: {
    query: 'collection:animationandcartoons AND mediatype:movies',
    label: 'Animation',
  },
  documentary: {
    query: 'subject:(documentary) AND collection:(feature_films OR documentaries OR opensource_movies) AND mediatype:movies',
    label: 'Documentary',
  },
  classic: {
    query: 'collection:feature_films AND mediatype:movies AND format:"h.264"',
    label: 'Classic',
  },
};

function getSortParam(sort: SortOption): string {
  switch (sort) {
    case 'rating':
      return 'avg_rating desc';
    case 'newest':
      return 'year desc';
    case 'oldest':
      return 'year asc';
    case 'downloads':
    default:
      return 'downloads desc';
  }
}

function cleanArchiveTitle(raw: string): string {
  return raw
    .replace(/\[[^\]]*(?:720p|1080p|4k|brrip|bd\s*rip|hd|x264|hevc|web-?dl|rarbg|telly|hdmi)[^\]]*\]/gi, '')
    .replace(/\b(?:blu-?ray|bd\s*rip|bdrip|dvdrip|web-?dl|webrip|x-?264|hevc|rarbg|z-?flix|upscale|y-?2-?mate)\b/gi, '')
    .replace(/(\b(19|20)\d{2}\b)\s+\1/g, '$1')
    .replace(/[,._-]{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ARCHIVE_BLOCKLIST =
  /(sex|porn|erotic|nude|xxx|hentai|adult|exploitation|fetish|jihad|isis|al-?qaeda|alemarah|fatwa|fatawy|sermon|fiqh|tafsir|rarbg|z-?flix|hdmi\s*z|nekromantik|madame[\s._-]+and[\s._-]+her[\s._-]+niece|pleasures[\s._-]+of[\s._-]+the[\s._-]+flesh|virgin[\s._-]+witch|big[\s._-]+switch|libertines|sniper[\s._-]*training|training_vid|carne-1968|hindi[\s._-]+dubbed|tamil-movies|telugu|malayalam|raw-beast|sultan-2016|rustom2016|bhaag-milkha)/i;
const ARCHIVE_ARABIC_BLOCKLIST = /(فتاوى|فتوى|جهادي|جهاد|دالاماره|شرعية|خطبة|تفسير|سورة|فقه|الشيخ|ابن عثيمين|قرآن)/;

function mapArchiveDocToMedia(doc: ArchiveDoc, fallbackGenre: string): MediaItem | null {
  if (!doc || !doc.identifier) return null;
  const rawTitle = Array.isArray(doc.title) ? doc.title[0] : doc.title;
  const rawCleaned = stripHtml(rawTitle);
  if (!rawCleaned || rawCleaned.length < 2) return null;
  const checkStr = `${doc.identifier} ${rawCleaned}`;
  if (ARCHIVE_BLOCKLIST.test(checkStr) || ARCHIVE_ARABIC_BLOCKLIST.test(checkStr)) return null;
  // Filter bare numeric titles like "2021" or "2019"
  const title = cleanArchiveTitle(rawCleaned);
  if (!title || title.length < 3 || /^\d{4}$/.test(title)) return null;

  const creatorRaw = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator;
  const description = truncateText(
    stripHtml(doc.description) || 'Public-domain feature film available for free instant streaming.',
    260
  );
  const imgUrl = `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`;

  return {
    id: doc.identifier,
    kind: 'movie',
    title,
    description,
    year: normalizeYear(doc.year || doc.date),
    rating:
      typeof doc.avg_rating === 'number' && doc.avg_rating > 0
        ? Number((doc.avg_rating * 2).toFixed(1)) // normalize 5-star to /10 scale for visual consistency
        : null,
    downloads: typeof doc.downloads === 'number' ? doc.downloads : undefined,
    genres: extractGenres(doc.subject, fallbackGenre),
    creator: creatorRaw ? stripHtml(creatorRaw) : undefined,
    posterUrl: imgUrl,
    backdropUrl: imgUrl,
    language: Array.isArray(doc.language) ? doc.language[0] : doc.language,
    source: 'archive',
    embedUrl: `https://archive.org/embed/${encodeURIComponent(doc.identifier)}`,
  };
}

async function runArchiveSingleQuery(
  query: string,
  sort: SortOption,
  rows: number,
  page: number,
  fallbackGenre: string
): Promise<{ items: MediaItem[]; total: number }> {
  const params = new URLSearchParams();
  params.set('q', query);
  params.append('fl[]', 'identifier');
  params.append('fl[]', 'title');
  params.append('fl[]', 'description');
  params.append('fl[]', 'year');
  params.append('fl[]', 'date');
  params.append('fl[]', 'downloads');
  params.append('fl[]', 'avg_rating');
  params.append('fl[]', 'subject');
  params.append('fl[]', 'creator');
  params.append('fl[]', 'language');
  params.append('sort[]', getSortParam(sort));
  params.set('rows', String(rows));
  params.set('page', String(page));
  params.set('output', 'json');

  const data = (await fetchJsonWithTimeout(
    `https://archive.org/advancedsearch.php?${params.toString()}`
  )) as ArchiveSearchResponse;

  const docs = data?.response?.docs || [];
  const seen = new Set<string>();
  const seenTitles = new Set<string>();
  const items: MediaItem[] = [];
  for (const doc of docs) {
    if (seen.has(doc.identifier)) continue;
    const mapped = mapArchiveDocToMedia(doc, fallbackGenre);
    if (mapped) {
      const normTitle = mapped.title
        .toLowerCase()
        .replace(/\(.*?\)|\[.*?\]/g, '')
        .replace(/\b(arabic|english|french|message|fr|full|hd|720p|1080p|4k|restored|كامل|بالعربي)\b/gi, '')
        .replace(/[^\p{L}\p{N}]+/gu, '')
        .slice(0, 24);
      if (normTitle.length >= 4 && seenTitles.has(normTitle)) continue;
      seen.add(doc.identifier);
      if (normTitle.length >= 4) seenTitles.add(normTitle);
      items.push(mapped);
    }
  }

  return {
    items,
    total: Number(data?.response?.numFound) || items.length,
  };
}

async function searchArchiveMovies(options: {
  category?: MovieCategoryKey;
  q?: string;
  englishAlias?: string | null;
  sort?: SortOption;
  rows?: number;
  page?: number;
}): Promise<{ items: MediaItem[]; total: number }> {
  const category = options.category && ARCHIVE_CATEGORY_QUERIES[options.category] ? options.category : 'all';
  const sort = options.sort || 'downloads';
  const rows = Math.min(Math.max(Number(options.rows) || 18, 1), 40);
  const page = Math.max(Number(options.page) || 1, 1);
  const cleanQ = options.q ? sanitizeSearchTerm(options.q) : '';

  const base = ARCHIVE_CATEGORY_QUERIES[category];
  if (!cleanQ) {
    const cacheKey = `archive:cat:${category}:${sort}:${rows}:${page}`;
    const cached = getCached<{ items: MediaItem[]; total: number }>(cacheKey);
    if (cached) return cached;
    const result = await runArchiveSingleQuery(base.query, sort, rows, page, base.label);
    setCached(cacheKey, result);
    return result;
  }

  const resolvedEn =
    options.englishAlias !== undefined
      ? options.englishAlias
      : await resolveEnglishSearchTerm(cleanQ);
  const cacheKey = `archive:search:${sort}:${rows}:${page}:${cleanQ.toLowerCase()}:${(resolvedEn || '').toLowerCase()}`;
  const cached = getCached<{ items: MediaItem[]; total: number }>(cacheKey);
  if (cached) return cached;

  // Build broad mediatype:movies title queries across ALL public Archive collections (not just feature_films)
  const terms = [cleanQ];
  if (resolvedEn && resolvedEn.toLowerCase() !== cleanQ.toLowerCase()) {
    terms.push(resolvedEn);
    const firstWord = resolvedEn.split(/\s+/)[0];
    if (firstWord && firstWord.length >= 4 && firstWord.toLowerCase() !== resolvedEn.toLowerCase()) {
      terms.push(firstWord);
    }
  }

  const titleClauses = terms.map((t) => `title:(${t})`).join(' OR ');
  const primaryQuery = `(${titleClauses}) AND mediatype:movies AND NOT subject:(fatwa OR quran OR lecture OR sermon OR fiqh OR tafsir OR jihad)`;
  let result = await runArchiveSingleQuery(primaryQuery, sort, Math.min(rows + 8, 40), page, 'Movie');

  // If title-only search is sparse, broaden to general keyword search inside mediatype:movies
  if (result.items.length < 4 && page === 1) {
    const broadClauses = terms.map((t) => `(${t})`).join(' OR ');
    const broadQuery = `(${broadClauses}) AND mediatype:movies AND format:"h.264" AND NOT subject:(fatwa OR quran OR lecture OR sermon OR fiqh OR tafsir OR jihad)`;
    const fallback = await runArchiveSingleQuery(broadQuery, sort, rows, page, 'Movie');
    const seenIds = new Set(result.items.map((x) => x.id));
    for (const item of fallback.items) {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        result.items.push(item);
      }
    }
    result.total = Math.max(result.total, fallback.total);
  }

  const trimmed = { items: result.items.slice(0, rows), total: result.total };
  setCached(cacheKey, trimmed);
  return trimmed;
}

// ---------- 2. TVMAZE API (FREE TV SERIES) ----------

interface TvMazeShow {
  id: number;
  name: string;
  summary?: string;
  premiered?: string;
  ended?: string;
  status?: string;
  language?: string;
  genres?: string[];
  rating?: { average?: number | null };
  runtime?: number | null;
  averageRuntime?: number | null;
  image?: { medium?: string; original?: string };
  network?: { name?: string };
  webChannel?: { name?: string };
  officialSite?: string;
  _embedded?: {
    episodes?: Array<{
      id: number;
      name: string;
      season: number;
      number: number;
      airdate?: string;
      runtime?: number;
      summary?: string;
      image?: { medium?: string; original?: string };
      rating?: { average?: number | null };
    }>;
    cast?: Array<{
      person: { id: number; name: string; image?: { medium?: string; original?: string } };
      character: { name: string };
    }>;
  };
}

function mapTvMazeShow(show: TvMazeShow): MediaItem {
  const poster = show.image?.medium || show.image?.original || '';
  const backdrop = show.image?.original || show.image?.medium || '';
  const avgRuntime = show.averageRuntime || show.runtime;
  return {
    id: String(show.id),
    kind: 'series',
    title: show.name,
    description: truncateText(stripHtml(show.summary) || 'Explore full episode guides, ratings, and cast info.', 260),
    year: normalizeYear(show.premiered),
    rating: typeof show.rating?.average === 'number' ? Number(show.rating.average.toFixed(1)) : null,
    runtime: avgRuntime ? `${avgRuntime}m` : undefined,
    genres: (show.genres || []).slice(0, 3),
    creator: show.network?.name || show.webChannel?.name,
    posterUrl: poster.replace(/^http:\/\//, 'https://'),
    backdropUrl: backdrop.replace(/^http:\/\//, 'https://'),
    language: show.language,
    source: 'tvmaze',
    status: show.status,
  };
}

async function fetchTvMazeSeries(q?: string, genre?: string): Promise<MediaItem[]> {
  const cleanQ = q ? sanitizeSearchTerm(q) : '';
  const cleanGenre = genre?.trim().toLowerCase() || '';
  const cacheKey = `tvmaze:list:${cleanQ.toLowerCase()}:${cleanGenre}`;
  const cached = getCached<MediaItem[]>(cacheKey);
  if (cached) return cached;

  let items: MediaItem[] = [];
  if (cleanQ) {
    const data = (await fetchJsonWithTimeout(
      `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(cleanQ)}`
    )) as Array<{ show: TvMazeShow }>;
    items = (Array.isArray(data) ? data : [])
      .map((entry) => entry.show)
      .filter((s) => s && s.id && s.name && s.image)
      .slice(0, 24)
      .map(mapTvMazeShow);
  } else {
    const data = (await fetchJsonWithTimeout('https://api.tvmaze.com/shows?page=0')) as TvMazeShow[];
    items = (Array.isArray(data) ? data : [])
      .filter((s) => s && s.image?.original && (s.rating?.average || 0) >= 7.0)
      .filter((s) => !cleanGenre || (s.genres || []).some((g) => g.toLowerCase() === cleanGenre))
      .sort((a, b) => (b.rating?.average || 0) - (a.rating?.average || 0))
      .slice(0, 36)
      .map(mapTvMazeShow);
  }

  setCached(cacheKey, items);
  return items;
}

// ---------- 3. ANILIST GRAPHQL API (FREE ANIME + HD BANNERS + OFFICIAL TRAILERS) ----------

interface AniListMedia {
  id: number;
  title?: { romaji?: string; english?: string; native?: string };
  description?: string;
  seasonYear?: number;
  startDate?: { year?: number };
  averageScore?: number;
  episodes?: number;
  duration?: number;
  format?: string;
  status?: string;
  season?: string;
  genres?: string[];
  coverImage?: { extraLarge?: string; large?: string };
  bannerImage?: string;
  trailer?: { id?: string; site?: string };
  siteUrl?: string;
  studios?: { nodes?: Array<{ name?: string }> };
  characters?: {
    edges?: Array<{
      role?: string;
      node?: { id: number; name?: { full?: string }; image?: { large?: string; medium?: string } };
    }>;
  };
  recommendations?: {
    nodes?: Array<{ mediaRecommendation?: AniListMedia }>;
  };
}

function mapAniListToMedia(m: AniListMedia): MediaItem {
  const title = m.title?.english || m.title?.romaji || 'Anime';
  const trailerId = m.trailer?.id ? m.trailer.id.trim() : undefined;
  const trailerSite = m.trailer?.site ? m.trailer.site.trim().toLowerCase() : undefined;
  const poster = m.coverImage?.extraLarge || m.coverImage?.large || '';
  const backdrop = m.bannerImage || poster;

  return {
    id: String(m.id),
    kind: 'anime',
    title,
    originalTitle: m.title?.romaji || m.title?.native,
    description: truncateText(stripHtml(m.description) || 'Popular anime series with official trailer and full details.', 260),
    year: m.seasonYear ? String(m.seasonYear) : m.startDate?.year ? String(m.startDate.year) : '—',
    rating: typeof m.averageScore === 'number' && m.averageScore > 0 ? Number((m.averageScore / 10).toFixed(1)) : null,
    episodesCount: m.episodes ?? null,
    runtime: m.duration ? `${m.duration}m` : undefined,
    genres: (m.genres || []).slice(0, 3),
    creator: m.studios?.nodes?.[0]?.name,
    posterUrl: poster,
    backdropUrl: backdrop,
    language: 'Japanese',
    source: 'anilist',
    trailerId: trailerSite === 'youtube' ? trailerId : undefined,
    trailerSite,
    status: m.status,
  };
}

async function fetchAniListAnime(options: {
  sort?: AnimeSortKey;
  genre?: string;
  q?: string;
  page?: number;
  perPage?: number;
}): Promise<{ items: MediaItem[]; hasNextPage: boolean }> {
  const sort = options.sort || 'TRENDING_DESC';
  const page = Math.max(Number(options.page) || 1, 1);
  const perPage = Math.min(Math.max(Number(options.perPage) || 24, 1), 40);
  const cleanQ = options.q ? sanitizeSearchTerm(options.q) : '';
  const cleanGenre = options.genre?.trim() || '';

  const cacheKey = `anilist:${sort}:${cleanGenre.toLowerCase()}:${cleanQ.toLowerCase()}:${page}:${perPage}`;
  const cached = getCached<{ items: MediaItem[]; hasNextPage: boolean }>(cacheKey);
  if (cached) return cached;

  const query = `
    query ($page: Int, $perPage: Int, $sort: [MediaSort], $search: String, $genre: String) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { hasNextPage }
        media(type: ANIME, sort: $sort, search: $search, genre: $genre, isAdult: false) {
          id
          title { romaji english native }
          description(asHtml: false)
          seasonYear
          startDate { year }
          averageScore
          episodes
          duration
          format
          status
          genres
          coverImage { extraLarge large }
          bannerImage
          trailer { id site }
          studios(isMain: true) { nodes { name } }
        }
      }
    }
  `;

  const variables: Record<string, unknown> = {
    page,
    perPage,
    sort: cleanQ ? ['SEARCH_MATCH', 'POPULARITY_DESC'] : [sort],
  };
  if (cleanQ) variables.search = cleanQ;
  if (cleanGenre && cleanGenre !== 'All') variables.genre = cleanGenre;

  const data = (await fetchJsonWithTimeout('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })) as {
    data?: {
      Page?: {
        pageInfo?: { hasNextPage?: boolean };
        media?: AniListMedia[];
      };
    };
  };

  const mediaList = data?.data?.Page?.media || [];
  const result = {
    items: mediaList.filter((m) => m && m.id && m.coverImage?.large).map(mapAniListToMedia),
    hasNextPage: Boolean(data?.data?.Page?.pageInfo?.hasNextPage),
  };

  setCached(cacheKey, result);
  return result;
}

async function fetchAniListDetail(id: number): Promise<AnimeDetail> {
  const cacheKey = `anilist:detail:${id}`;
  const cached = getCached<AnimeDetail>(cacheKey);
  if (cached) return cached;

  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        id
        title { romaji english native }
        description(asHtml: false)
        seasonYear
        startDate { year }
        averageScore
        episodes
        duration
        format
        status
        season
        genres
        siteUrl
        coverImage { extraLarge large }
        bannerImage
        trailer { id site }
        studios(isMain: true) { nodes { name } }
        characters(sort: [ROLE, RELEVANCE], perPage: 12) {
          edges {
            role
            node { id name { full } image { large medium } }
          }
        }
        recommendations(perPage: 10, sort: [RATING_DESC]) {
          nodes {
            mediaRecommendation {
              id
              title { romaji english }
              seasonYear
              averageScore
              genres
              coverImage { large }
              bannerImage
            }
          }
        }
      }
    }
  `;

  const data = (await fetchJsonWithTimeout('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { id } }),
  })) as { data?: { Media?: AniListMedia } };

  const m = data?.data?.Media;
  if (!m) throw new Error('Anime not found');

  const base = mapAniListToMedia(m);
  const cast: CastMember[] = (m.characters?.edges || [])
    .filter((edge) => edge?.node?.name?.full)
    .map((edge) => ({
      id: edge.node!.id,
      name: edge.node!.name!.full!,
      character: edge.role || 'Character',
      imageUrl: edge.node!.image?.large || edge.node!.image?.medium,
    }));

  const recommendations: MediaItem[] = (m.recommendations?.nodes || [])
    .map((n) => n.mediaRecommendation)
    .filter((r): r is AniListMedia => Boolean(r && r.id && r.coverImage?.large))
    .map(mapAniListToMedia);

  const detail: AnimeDetail = {
    ...base,
    kind: 'anime',
    description: stripHtml(m.description) || base.description,
    status: m.status,
    format: m.format,
    studio: m.studios?.nodes?.[0]?.name,
    season: m.season ? `${m.season} ${m.seasonYear || ''}`.trim() : undefined,
    episodesCount: m.episodes ?? null,
    duration: m.duration ?? null,
    cast,
    recommendations,
    officialSite: m.siteUrl,
  };

  setCached(cacheKey, detail);
  return detail;
}

// ---------- 4. GLOBAL LIVE-ACTION CATALOG (FREE ZERO-KEY IMDb SUGGEST + WIKIPEDIA + OFFICIAL TRAILERS) ----------

interface ImdbSuggestItem {
  id?: string;
  l?: string;
  q?: string;
  qid?: string;
  s?: string;
  y?: number;
  yr?: string;
  i?: { imageUrl?: string; width?: number; height?: number };
}

function upscaleImdbPoster(url?: string): string {
  if (!url) return '';
  // Request crisp ~900px wide HD poster from Amazon CDN
  return url.replace(/\._V1_.*\.(jpg|png|webp)$/i, '._V1_QL75_UX900_.$1');
}

async function fetchImdbSuggest(rawQuery: string, limit = 14): Promise<MediaItem[]> {
  const clean = sanitizeSearchTerm(rawQuery).toLowerCase();
  if (!clean || clean.length < 2) return [];
  const cacheKey = `imdb:suggest:${clean}:${limit}`;
  const cached = getCached<MediaItem[]>(cacheKey);
  if (cached) return cached;

  try {
    const first = clean.replace(/[^a-z0-9]/g, '')[0] || 'a';
    const url = `https://v3.sg.media-imdb.com/suggestion/${encodeURIComponent(first)}/${encodeURIComponent(clean)}.json`;
    const data = (await fetchJsonWithTimeout(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, 5000)) as {
      d?: ImdbSuggestItem[];
    };
    const list = Array.isArray(data?.d) ? data.d : [];
    const allowedQids = new Set(['movie', 'tvSeries', 'tvMovie', 'tvMiniSeries', 'feature']);
    const items: MediaItem[] = [];
    const seen = new Set<string>();

    for (const entry of list) {
      if (!entry.id || !entry.id.startsWith('tt') || seen.has(entry.id)) continue;
      if (!entry.l || !entry.i?.imageUrl) continue;
      const qid = entry.qid || '';
      if (qid && !allowedQids.has(qid)) continue;
      if (!qid && entry.q && /video\s*game|podcast|music/i.test(entry.q)) continue;
      const isSeries = qid === 'tvSeries' || qid === 'tvMiniSeries';
      const poster = upscaleImdbPoster(entry.i.imageUrl);
      seen.add(entry.id);
      items.push({
        id: entry.id,
        kind: 'movie',
        title: entry.l,
        description: entry.s
          ? `Cast: ${entry.s}. Open for full synopsis, official HD trailer, and streaming links.`
          : 'Open for full synopsis, official HD trailer, and streaming links.',
        year: entry.y ? String(entry.y) : entry.yr ? entry.yr.slice(0, 4) : '—',
        rating: null,
        genres: [isSeries ? 'Series' : 'Live-Action'],
        creator: entry.s || undefined,
        posterUrl: poster,
        backdropUrl: poster,
        source: 'imdb',
        imdbUrl: `https://www.imdb.com/title/${encodeURIComponent(entry.id)}/`,
      });
      if (items.length >= limit) break;
    }

    setCached(cacheKey, items, 30 * 60 * 1000);
    return items;
  } catch {
    return [];
  }
}

const GLOBAL_LIVE_ACTION_SEEDS = [
  'Spider-Man Brand New Day',
  'Superman 2025',
  'Mission Impossible The Final Reckoning',
  'F1 The Movie 2025',
  'Jurassic World Rebirth',
  'The Fantastic Four First Steps',
  'Avatar Fire and Ash',
  'The Odyssey 2026',
  'Dune Part Two',
  'Deadpool Wolverine',
  'Gladiator II',
  'Captain America Brave New World',
  'Thunderbolts 2025',
  'Oppenheimer',
  'Interstellar',
  'The Batman 2022',
];

const MODERN_ARABIC_SEEDS = [
  'Welad Rizk 3',
  'El Harifa 2',
  'El Harifa 2024',
  'Al Hawa Sultan',
  'Beit El Ruby',
  'Kira El Gin',
  'The Blue Elephant 2',
  'Farha 2021',
  'Capernaum 2018',
  'El Mamar',
  'El Badla',
  'Hepta The Last Lecture',
  'Omar 2013',
  'Ibrahim Labyad',
];

// Verified real legal 4K/Full HD Blender Foundation Open Movies on Internet Archive
const OPEN_4K_BLENDER_FILMS: MediaItem[] = [
  {
    id: 'big-buck-bunny-4k-60fps',
    kind: 'movie',
    title: 'Big Buck Bunny (4K 60fps)',
    description: 'Blender Foundation open-source animated film rendered in crisp 4K UHD (3840×2160) at 60 frames per second.',
    year: '2024',
    rating: 8.6,
    runtime: '10m',
    genres: ['4K UHD', 'Animation', 'Open Movie'],
    creator: 'Blender Foundation',
    posterUrl: 'https://archive.org/services/img/big-buck-bunny-4k-60fps',
    backdropUrl: 'https://archive.org/services/img/big-buck-bunny-4k-60fps',
    source: 'archive',
    embedUrl: 'https://archive.org/embed/big-buck-bunny-4k-60fps',
  },
  {
    id: 'cosmos-laundromat-first-cycle_202601',
    kind: 'movie',
    title: 'Cosmos Laundromat: First Cycle (HD)',
    description: 'Award-winning Blender Institute sci-fi animated film in Full HD about a desperate sheep who meets a mysterious salesman.',
    year: '2026',
    rating: 8.4,
    runtime: '12m',
    genres: ['Full HD', 'Sci-Fi', 'Open Movie'],
    creator: 'Blender Institute',
    posterUrl: 'https://archive.org/services/img/cosmos-laundromat-first-cycle_202601',
    backdropUrl: 'https://archive.org/services/img/cosmos-laundromat-first-cycle_202601',
    source: 'archive',
    embedUrl: 'https://archive.org/embed/cosmos-laundromat-first-cycle_202601',
  },
  {
    id: 'Tears-of-Steel',
    kind: 'movie',
    title: 'Tears of Steel (1080p Sci-Fi)',
    description: 'Live-action & VFX sci-fi short film produced by Blender Foundation in Amsterdam — battle robots and save the future.',
    year: '2020',
    rating: 8.1,
    runtime: '12m',
    genres: ['1080p', 'Sci-Fi', 'Action'],
    creator: 'Blender Foundation',
    posterUrl: 'https://archive.org/services/img/Tears-of-Steel',
    backdropUrl: 'https://archive.org/services/img/Tears-of-Steel',
    source: 'archive',
    embedUrl: 'https://archive.org/embed/Tears-of-Steel',
  },
  {
    id: 'spring_blenderopenmovie',
    kind: 'movie',
    title: 'Spring — Blender Open Movie',
    description: 'Poetic fantasy animated film following a shepherd girl and her dog facing ancient spirits to continue the cycle of life.',
    year: '2019',
    rating: 8.5,
    runtime: '8m',
    genres: ['HD', 'Fantasy', 'Animation'],
    creator: 'Blender Studio',
    posterUrl: 'https://archive.org/services/img/spring_blenderopenmovie',
    backdropUrl: 'https://archive.org/services/img/spring_blenderopenmovie',
    source: 'archive',
    embedUrl: 'https://archive.org/embed/spring_blenderopenmovie',
  },
  {
    id: 'Sintel-ThirdOpenMovieByBlenderFoundation',
    kind: 'movie',
    title: 'Sintel — Open Fantasy Film',
    description: 'Epic fantasy short about a young woman searching across mountains and deserts for her lost baby dragon.',
    year: '2018',
    rating: 8.7,
    runtime: '15m',
    genres: ['Fantasy', 'Adventure', 'Open Movie'],
    creator: 'Blender Foundation',
    posterUrl: 'https://archive.org/services/img/Sintel-ThirdOpenMovieByBlenderFoundation',
    backdropUrl: 'https://archive.org/services/img/Sintel-ThirdOpenMovieByBlenderFoundation',
    source: 'archive',
    embedUrl: 'https://archive.org/embed/Sintel-ThirdOpenMovieByBlenderFoundation',
  },
];

async function fetchNasa4KFilms(): Promise<MediaItem[]> {
  const cacheKey = 'nasa:4k:films:v1';
  const cached = getCached<MediaItem[]>(cacheKey);
  if (cached) return cached;

  try {
    const queries = [
      'https://images-api.nasa.gov/search?q=Earth%204K%20Space&media_type=video&year_start=2021&page_size=14',
      'https://images-api.nasa.gov/search?q=4K%20Launch%20Space%20Station&media_type=video&year_start=2022&page_size=10',
    ];
    const settled = await Promise.allSettled(queries.map((u) => fetchJsonWithTimeout(u, undefined, 7000)));
    const seen = new Set<string>();
    const items: MediaItem[] = [];
    const skipRe = /(news conference|media briefing|resource reel|this week @nasa|announcement)/i;

    for (const res of settled) {
      if (res.status !== 'fulfilled') continue;
      const data = res.value as {
        collection?: {
          items?: Array<{
            data?: Array<{
              nasa_id?: string;
              title?: string;
              description?: string;
              date_created?: string;
              center?: string;
              keywords?: string[];
            }>;
            links?: Array<{ href?: string; rel?: string; render?: string }>;
          }>;
        };
      };
      for (const entry of data?.collection?.items || []) {
        const meta = entry.data?.[0];
        const nasaId = meta?.nasa_id?.trim();
        if (!nasaId || seen.has(nasaId)) continue;
        const rawTitle = (meta?.title || '').replace(/_/g, ' ').trim();
        if (!rawTitle || skipRe.test(rawTitle) || skipRe.test(nasaId)) continue;
        const thumb = entry.links?.find((l) => l.render === 'image' && l.href)?.href || entry.links?.[0]?.href || '';
        if (!thumb) continue;
        seen.add(nasaId);
        const safeThumb = thumb.replace(/^http:\/\//, 'https://');
        items.push({
          id: nasaId,
          kind: 'movie',
          title: rawTitle.replace(/\s*-?\s*4KMP4$/i, '').slice(0, 90),
          description: truncateText(stripHtml(meta?.description) || 'Official NASA 4K UHD documentary film with direct MP4 playback.', 260),
          year: normalizeYear(meta?.date_created),
          rating: 8.8,
          genres: ['4K UHD', 'Documentary', 'Space'],
          creator: meta?.center ? `NASA (${meta.center})` : 'NASA',
          posterUrl: safeThumb,
          backdropUrl: safeThumb,
          source: 'nasa',
        });
        if (items.length >= 12) break;
      }
    }

    if (items.length > 0) setCached(cacheKey, items, 6 * 60 * 60 * 1000);
    return items;
  } catch {
    return [];
  }
}

async function fetchCuratedImdbShelf(cacheKey: string, seeds: string[]): Promise<MediaItem[]> {
  const cached = getCached<MediaItem[]>(cacheKey);
  if (cached) return cached;

  const settled = await Promise.allSettled(seeds.map((s) => fetchImdbSuggest(s, 3)));
  const items: MediaItem[] = [];
  const seen = new Set<string>();
  for (const res of settled) {
    if (res.status !== 'fulfilled' || !res.value.length) continue;
    const pick = res.value.find((m) => !seen.has(m.id));
    if (pick) {
      seen.add(pick.id);
      items.push(pick);
    }
  }
  if (items.length > 0) setCached(cacheKey, items, 6 * 60 * 60 * 1000);
  return items;
}

async function fetchWikiSynopsis(title: string, year?: string): Promise<{ text: string; wikiUrl?: string }> {
  const cacheKey = `wiki:syn:${title.toLowerCase()}:${year || ''}`;
  const cached = getCached<{ text: string; wikiUrl?: string }>(cacheKey);
  if (cached) return cached;

  const candidates = [
    { lang: 'ar', q: `${title} فيلم` },
    { lang: 'en', q: year && year !== '—' ? `${title} ${year} film` : `${title} film` },
    { lang: 'en', q: title },
  ];

  for (const c of candidates) {
    try {
      const searchUrl = `https://${c.lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        c.q
      )}&srlimit=1&format=json`;
      const sData = (await fetchJsonWithTimeout(searchUrl, undefined, 4000)) as {
        query?: { search?: Array<{ title?: string }> };
      };
      const pageTitle = sData?.query?.search?.[0]?.title;
      if (!pageTitle) continue;
      // Ensure Arabic match actually relates to film/series rather than unrelated topic
      if (c.lang === 'ar' && !pageTitle.toLowerCase().includes(title.toLowerCase().split(' ')[0])) {
        const langCheck = `https://ar.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
          pageTitle
        )}&prop=langlinks&lllang=en&format=json`;
        const lData = (await fetchJsonWithTimeout(langCheck, undefined, 3000)) as {
          query?: { pages?: Record<string, { langlinks?: Array<{ '*': string }> }> };
        };
        const enMatch = Object.values(lData?.query?.pages || {})[0]?.langlinks?.[0]?.['*'] || '';
        if (!enMatch.toLowerCase().includes(title.toLowerCase().split(' ')[0])) continue;
      }

      const sumUrl = `https://${c.lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`;
      const sum = (await fetchJsonWithTimeout(sumUrl, undefined, 4000)) as {
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (sum?.extract && sum.extract.length > 60) {
        const result = {
          text: sum.extract,
          wikiUrl: sum.content_urls?.desktop?.page,
        };
        setCached(cacheKey, result, 24 * 60 * 60 * 1000);
        return result;
      }
    } catch {
      // try next candidate
    }
  }

  return { text: '' };
}

const OFFICIAL_CHANNEL_RE =
  /(official|pictures|studios?|entertainment|sony|warner|universal|disney|netflix|paramount|lionsgate|toho|fox|marvel|dc\b|a24|hbo|bbc|amazon|prime video|apple tv|hulu|youtube movies|rotana|mbc|shahid|watch\s*it|cbc|dmc|al\s*nahar|on\s*drama|art\s*aflam|synergy|el\s*adl|misr|روتانا|ام بي سي|شاهد|دراما|أفلام|افلام|مسلسلات|العدل|سينرجي|رسمي|الرسمية|قناة)/i;

function extractYtText(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const obj = node as { simpleText?: string; runs?: Array<{ text?: string }> };
  if (typeof obj.simpleText === 'string') return obj.simpleText.trim();
  if (Array.isArray(obj.runs)) return obj.runs.map((r) => r?.text || '').join('').trim();
  return '';
}

async function queryYouTubeVideoRenderers(
  searchQuery: string,
  category: 'trailer' | 'official'
): Promise<YouTubeOfficialItem[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en-US,en;q=0.9,ar;q=0.8' },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/s);
    if (!match?.[1]) return [];
    const data = JSON.parse(match[1]) as {
      contents?: {
        twoColumnSearchResultsRenderer?: {
          primaryContents?: {
            sectionListRenderer?: {
              contents?: Array<{
                itemSectionRenderer?: {
                  contents?: Array<{ videoRenderer?: Record<string, unknown> }>;
                };
              }>;
            };
          };
        };
      };
    };

    const sections = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
    const items: YouTubeOfficialItem[] = [];
    for (const section of sections) {
      const contents = section?.itemSectionRenderer?.contents || [];
      for (const entry of contents) {
        const vr = entry?.videoRenderer;
        if (!vr) continue;
        const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
        if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) continue;
        const title = extractYtText(vr.title);
        const channelTitle = extractYtText(vr.ownerText) || extractYtText(vr.longBylineText);
        const durationText = extractYtText(vr.lengthText) || undefined;
        const badges = Array.isArray(vr.ownerBadges) ? vr.ownerBadges : [];
        const isVerified = badges.some((b) => {
          const br = (b as { metadataBadgeRenderer?: { style?: string; tooltip?: string } })?.metadataBadgeRenderer;
          return /VERIFIED/i.test(br?.style || '') || /Verified|Official/i.test(br?.tooltip || '');
        });
        const looksOfficial = isVerified || OFFICIAL_CHANNEL_RE.test(channelTitle);

        // For non-trailer searches, strictly keep verified or official studio/rights-holder channels only
        if (category === 'official' && !looksOfficial) continue;
        if (!title || !channelTitle) continue;
        // Skip reaction / review / explanation videos for cleaner results
        if (category === 'trailer' && /\b(reaction|review|ending explained|breakdown|parody|fan\s*made)\b/i.test(title)) {
          continue;
        }

        items.push({
          videoId,
          title,
          channelTitle,
          durationText,
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          url: `https://www.youtube.com/watch?v=${videoId}`,
          isVerified: looksOfficial,
          category,
        });
        if (items.length >= 4) return items;
      }
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchOfficialYouTubeResults(title: string, year?: string): Promise<YouTubeOfficialItem[]> {
  const cleanTitle = sanitizeSearchTerm(title);
  if (!cleanTitle) return [];
  const cacheKey = `yt:official:v1:${cleanTitle.toLowerCase()}:${year || ''}`;
  const cached = getCached<YouTubeOfficialItem[]>(cacheKey);
  if (cached) return cached;

  const yearPart = year && year !== '—' ? year : '';
  const [trailerRes, officialRes] = await Promise.allSettled([
    queryYouTubeVideoRenderers(`${cleanTitle} ${yearPart} official trailer`.trim(), 'trailer'),
    queryYouTubeVideoRenderers(`${cleanTitle} ${yearPart} official full`.trim(), 'official'),
  ]);

  const combined: YouTubeOfficialItem[] = [];
  const seen = new Set<string>();
  const trailers = trailerRes.status === 'fulfilled' ? trailerRes.value : [];
  const officials = officialRes.status === 'fulfilled' ? officialRes.value : [];

  for (const item of [...trailers.slice(0, 2), ...officials, ...trailers.slice(2)]) {
    if (seen.has(item.videoId)) continue;
    seen.add(item.videoId);
    combined.push(item);
    if (combined.length >= 6) break;
  }

  if (combined.length > 0) setCached(cacheKey, combined, 12 * 60 * 60 * 1000);
  return combined;
}

async function fetchYouTubeTrailerId(title: string, year?: string): Promise<string | undefined> {
  const list = await fetchOfficialYouTubeResults(title, year);
  return list.find((v) => v.category === 'trailer')?.videoId || list[0]?.videoId;
}

// ---------- API ROUTES ----------

app.get('/api/home', async (_req, res) => {
  try {
    const cacheKey = 'home:watantv:v7';
    const cached = getCached<{ featured: MediaItem[]; top10: MediaItem[]; shelves: CategoryShelf[] }>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const [
      globalLiveActionRes,
      modernArabicRes,
      nasa4kRes,
      arabicSeriesRes,
      arabicMoviesRes,
      hdMoviesRes,
      worldCinemaRes,
      trendingAnimeRes,
      topAnimeRes,
      seriesRes,
      classicRes,
      scifiRes,
      noirRes,
      comedyRes,
    ] = await Promise.allSettled([
      fetchCuratedImdbShelf('shelf:global_live_action:v2', GLOBAL_LIVE_ACTION_SEEDS),
      fetchCuratedImdbShelf('shelf:modern_arabic:v2', MODERN_ARABIC_SEEDS),
      fetchNasa4KFilms(),
      searchArchiveMovies({ category: 'arabic_series', sort: 'downloads', rows: 28 }),
      searchArchiveMovies({ category: 'arabic_movies', sort: 'downloads', rows: 28 }),
      searchArchiveMovies({ category: 'hd_movies', sort: 'downloads', rows: 28 }),
      searchArchiveMovies({ category: 'world_cinema', sort: 'downloads', rows: 28 }),
      fetchAniListAnime({ sort: 'TRENDING_DESC', perPage: 16 }),
      fetchAniListAnime({ sort: 'POPULARITY_DESC', perPage: 16 }),
      fetchTvMazeSeries(),
      searchArchiveMovies({ category: 'classic', sort: 'downloads', rows: 20 }),
      searchArchiveMovies({ category: 'scifi', sort: 'downloads', rows: 20 }),
      searchArchiveMovies({ category: 'noir', sort: 'downloads', rows: 20 }),
      searchArchiveMovies({ category: 'comedy', sort: 'downloads', rows: 20 }),
    ]);

    const globalLiveAction = globalLiveActionRes.status === 'fulfilled' ? globalLiveActionRes.value : [];
    const modernArabic = modernArabicRes.status === 'fulfilled' ? modernArabicRes.value : [];
    const nasa4kFilms = nasa4kRes.status === 'fulfilled' ? nasa4kRes.value : [];
    const open4kCinema = [...OPEN_4K_BLENDER_FILMS, ...nasa4kFilms];
    const arabicSeries = (arabicSeriesRes.status === 'fulfilled' ? arabicSeriesRes.value.items : []).slice(0, 16);
    const arabicMovies = (arabicMoviesRes.status === 'fulfilled' ? arabicMoviesRes.value.items : []).slice(0, 16);
    const hdMovies = (hdMoviesRes.status === 'fulfilled' ? hdMoviesRes.value.items : []).slice(0, 16);
    const worldCinema = (worldCinemaRes.status === 'fulfilled' ? worldCinemaRes.value.items : []).slice(0, 16);
    const trendingAnime = trendingAnimeRes.status === 'fulfilled' ? trendingAnimeRes.value.items : [];
    const topAnime = topAnimeRes.status === 'fulfilled' ? topAnimeRes.value.items : [];
    const seriesItems = seriesRes.status === 'fulfilled' ? seriesRes.value : [];
    const classicItems = classicRes.status === 'fulfilled' ? classicRes.value.items : [];
    const scifiItems = scifiRes.status === 'fulfilled' ? scifiRes.value.items : [];
    const noirItems = noirRes.status === 'fulfilled' ? noirRes.value.items : [];
    const comedyItems = comedyRes.status === 'fulfilled' ? comedyRes.value.items : [];

    // Lead Featured Hero with newest 2024-2026 releases + top series + real playable 4K Open Film
    const featuredCandidates: MediaItem[] = [
      globalLiveAction[0],
      globalLiveAction[1],
      globalLiveAction[2],
      open4kCinema[0],
      seriesItems[0] || classicItems[0],
    ].filter((m): m is MediaItem => Boolean(m));

    // Top 10 Ranked: newest global hits, modern Arabic cinema, top series, and 4K Open Movies
    const top10Pool: MediaItem[] = [];
    for (let i = 0; i < 4; i++) {
      if (globalLiveAction[i]) top10Pool.push(globalLiveAction[i]);
      if (modernArabic[i]) top10Pool.push(modernArabic[i]);
      if (open4kCinema[i]) top10Pool.push(open4kCinema[i]);
      if (seriesItems[i]) top10Pool.push(seriesItems[i]);
    }
    const top10 = top10Pool.slice(0, 10);

    const rawShelves: CategoryShelf[] = [
      { id: 'global_movies', titleAr: 'أحدث الأفلام العالمية (2024–2026)', titleEn: 'Latest Global Movies (2024–2026)', kind: 'movie', items: globalLiveAction },
      { id: 'modern_arabic', titleAr: 'أحدث الأفلام العربية الشهيرة', titleEn: 'Latest Arabic Cinema', kind: 'movie', items: modernArabic },
      { id: 'open_4k', titleAr: 'سينما 4K وHD مفتوحة (تشغيل مباشر كامل)', titleEn: 'Open 4K & HD Cinema (Direct Play)', kind: 'movie', items: open4kCinema },
      { id: 'series', titleAr: 'مسلسلات عالمية عالية التقييم', titleEn: 'Top Rated TV Series', kind: 'series', items: seriesItems.slice(0, 18) },
      { id: 'arabic_series', titleAr: 'مسلسلات عربية كاملة (مجاني)', titleEn: 'Free Arabic Series', kind: 'movie', items: arabicSeries },
      { id: 'hd_movies', titleAr: 'أفلام مرممة بدقة عالية HD (مجاني)', titleEn: 'Restored HD Classics', kind: 'movie', items: hdMovies },
      { id: 'arabic_movies', titleAr: 'أفلام عربية كلاسيكية (مجاني كامل)', titleEn: 'Classic Arabic Movies', kind: 'movie', items: arabicMovies },
      { id: 'world_cinema', titleAr: 'سينما العالم الكلاسيكية (مجاني كامل)', titleEn: 'World Cinema Classics', kind: 'movie', items: worldCinema },
      { id: 'scifi', titleAr: 'خيال علمي وتشويق (مجاني)', titleEn: 'Sci-Fi & Thriller', kind: 'movie', items: scifiItems },
      { id: 'noir', titleAr: 'كلاسيكيات الدراما والنوار (مجاني)', titleEn: 'Film Noir Classics', kind: 'movie', items: noirItems },
      { id: 'comedy', titleAr: 'كوميديا لا تُنسى (مجاني)', titleEn: 'Timeless Comedy', kind: 'movie', items: comedyItems },
      { id: 'trending_anime', titleAr: 'الأنمي الرائج الآن', titleEn: 'Trending Anime', kind: 'anime', items: trendingAnime },
      { id: 'popular_anime', titleAr: 'الأكثر شعبية في الأنمي', titleEn: 'Popular Anime', kind: 'anime', items: topAnime },
    ];
    const shelves: CategoryShelf[] = rawShelves.filter((s) => s.items.length > 0);

    const payload = {
      featured: featuredCandidates.slice(0, 5),
      top10,
      shelves,
    };

    if (shelves.length > 0) setCached(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.error('Error building home feed:', err);
    res.status(502).json({ error: 'Failed to load home feed from public APIs.' });
  }
});

app.get('/api/nasa/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || id.length > 180) {
      res.status(400).json({ error: 'Invalid NASA video id.' });
      return;
    }

    const cacheKey = `nasa:detail:${id}`;
    const cached = getCached<MovieDetail>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const [assetRes, metaRes] = await Promise.allSettled([
      fetchJsonWithTimeout(`https://images-api.nasa.gov/asset/${encodeURIComponent(id)}`, undefined, 9000),
      fetchJsonWithTimeout(`https://images-api.nasa.gov/search?nasa_id=${encodeURIComponent(id)}&media_type=video`, undefined, 7000),
    ]);

    const items = assetRes.status === 'fulfilled'
      ? ((assetRes.value as { collection?: { items?: Array<{ href?: string }> } })?.collection?.items || [])
      : [];

    const mp4Hrefs = items
      .map((it) => (it.href || '').replace(/^http:\/\//, 'https://'))
      .filter((h) => h.endsWith('.mp4'));

    const pickOrder = [
      { match: /~orig\.mp4$/i, label: '4K Original (MP4)' },
      { match: /~large\.mp4$/i, label: '1080p HD (MP4)' },
      { match: /~medium\.mp4$/i, label: '720p HD (MP4)' },
      { match: /~small\.mp4$/i, label: '480p (MP4)' },
      { match: /~mobile\.mp4$/i, label: 'Mobile (MP4)' },
    ];

    const videoSources: VideoSource[] = [];
    for (const p of pickOrder) {
      const hit = mp4Hrefs.find((h) => p.match.test(h));
      if (hit) {
        videoSources.push({ url: hit, label: p.label, format: 'MP4' });
      }
    }
    if (videoSources.length === 0 && mp4Hrefs[0]) {
      videoSources.push({ url: mp4Hrefs[0], label: 'HD (MP4)', format: 'MP4' });
    }

    const searchItem = metaRes.status === 'fulfilled'
      ? ((metaRes.value as {
          collection?: {
            items?: Array<{
              data?: Array<{ title?: string; description?: string; date_created?: string; center?: string; keywords?: string[] }>;
              links?: Array<{ href?: string }>;
            }>;
          };
        })?.collection?.items?.[0])
      : undefined;

    const meta = searchItem?.data?.[0];
    const poster = (searchItem?.links?.[0]?.href || '').replace(/^http:\/\//, 'https://');
    const detail: MovieDetail = {
      id,
      kind: 'movie',
      title: (meta?.title || id).replace(/_/g, ' ').replace(/\s*-?\s*4KMP4$/i, '').trim(),
      description: stripHtml(meta?.description) || 'Official NASA 4K UHD documentary film with direct multi-quality MP4 playback.',
      year: normalizeYear(meta?.date_created),
      rating: 8.8,
      genres: ['4K UHD', 'Documentary', 'Space'],
      creator: meta?.center ? `NASA (${meta.center})` : 'NASA',
      posterUrl: poster,
      backdropUrl: poster,
      source: 'nasa',
      videoSources,
      embedUrl: videoSources[0]?.url || '',
      archivePageUrl: `https://images.nasa.gov/details/${encodeURIComponent(id)}`,
      subjects: meta?.keywords?.slice(0, 6) || ['4K', 'Space', 'NASA'],
    };

    setCached(cacheKey, detail, 60 * 60 * 1000);
    res.json(detail);
  } catch (err) {
    console.error('Error loading NASA 4K detail:', err);
    res.status(502).json({ error: 'Failed to load NASA 4K video.' });
  }
});

app.get('/api/movies', async (req, res) => {
  try {
    const category = String(req.query.category || 'all') as MovieCategoryKey;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const sort = String(req.query.sort || 'downloads') as SortOption;
    const page = Number(req.query.page) || 1;
    const rows = Number(req.query.rows) || 24;
    const result = await searchArchiveMovies({ category, q, sort, page, rows });
    res.json(result);
  } catch (err) {
    console.error('Error fetching movies:', err);
    res.status(502).json({ error: 'Failed to load movies.' });
  }
});

app.get('/api/movie/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !/^[a-zA-Z0-9._-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid movie id.' });
      return;
    }

    const cacheKey = `archive:detail:${id}`;
    const cached = getCached<MovieDetail>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const data = (await fetchJsonWithTimeout(
      `https://archive.org/metadata/${encodeURIComponent(id)}`
    )) as {
      metadata?: Record<string, unknown>;
      files?: Array<{ name: string; format?: string; size?: string; length?: string; width?: string; height?: string }>;
    };

    const meta = data?.metadata || {};
    const files = Array.isArray(data?.files) ? data.files : [];

    const playableFiles = files.filter((file) => {
      if (!file?.name) return false;
      const lower = file.name.toLowerCase();
      return lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.ogv');
    });

    playableFiles.sort((a, b) => {
      const score = (f: typeof a) => {
        const lower = f.name.toLowerCase();
        const fmt = (f.format || '').toLowerCase();
        let s = 0;
        if (lower.endsWith('.mp4')) s += 100;
        if (fmt.includes('h.264') || fmt.includes('mpeg4')) s += 50;
        if (lower.includes('512kb')) s -= 25;
        if (lower.endsWith('.ia.mp4')) s += 20;
        const h = Number(f.height) || 0;
        if (h >= 2160) s += 160;
        else if (h >= 1080) s += 120;
        else if (h >= 720) s += 80;
        else if (h >= 480) s += 30;
        if (/2160p|4k/i.test(lower)) s += 90;
        else if (/1080p/i.test(lower)) s += 70;
        else if (/720p/i.test(lower)) s += 45;
        return s;
      };
      return score(b) - score(a);
    });

    const formatSource = (file: (typeof playableFiles)[number], isEpisode = false): VideoSource => {
      const height = Number(file.height) || undefined;
      const width = Number(file.width) || undefined;
      const sizeBytes = Number(file.size) || 0;
      const sizeMB = sizeBytes > 0 ? Math.round(sizeBytes / (1024 * 1024)) : undefined;
      const ext = path.extname(file.name).replace('.', '').toUpperCase() || 'MP4';
      const baseName = path.basename(file.name, path.extname(file.name)).replace(/[._-]+/g, ' ').trim();

      let label: string;
      if (isEpisode) {
        label = baseName.slice(0, 48);
      } else if (height && height >= 2160) {
        label = `4K UHD ${ext}`;
      } else if (height && height >= 1080) {
        label = `1080p Full HD`;
      } else if (height && height >= 720) {
        label = `720p HD`;
      } else if (height) {
        label = `${height}p ${ext}`;
      } else if (/2160p|4k/i.test(file.name)) {
        label = '4K UHD MP4';
      } else if (/1080p/i.test(file.name)) {
        label = '1080p Full HD';
      } else if (/720p/i.test(file.name)) {
        label = '720p HD';
      } else if (file.name.toLowerCase().includes('512kb')) {
        label = `SD ${ext}`;
      } else {
        label = `HD Stream ${ext}`;
      }

      return {
        url: `https://archive.org/download/${encodeURIComponent(id)}/${file.name
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`,
        label,
        format: file.format || ext,
        sizeMB,
        width,
        height,
      };
    };

    // Detect multi-episode series (ignore quality variants like 720p/1080p/DVD5/480p of the same film)
    const primaryMp4s = playableFiles.filter((f) => {
      const lower = f.name.toLowerCase();
      return lower.endsWith('.mp4') && !lower.includes('512kb') && !lower.endsWith('.ia.mp4');
    });
    const episodePattern = /(?:^|[\s._-])(?:e|ep|episode|part|pt|s\d+e)\s*0*\d{1,3}(?:$|[\s._-])|(?:الحلقة|حلقة|الجزء)\s*\d+|(?:^|\/)\d{1,3}\.mp4$/i;
    const qualityOnlyPattern = /(?:2160p|1080p|720p|576p|480p|360p|dvd\d?|xvid|divx|h\.?264|h\.?265|hevc|bluray|bdrip|web-?dl|restore|remaster)/i;
    const episodeCandidates = primaryMp4s.filter((f) => {
      const base = path.basename(f.name, path.extname(f.name));
      return episodePattern.test(f.name) || (!qualityOnlyPattern.test(base) && /\d+$/.test(base.trim()));
    });
    const isSeriesArchive =
      primaryMp4s.length >= 2 &&
      primaryMp4s.length <= 60 &&
      episodeCandidates.length >= 2 &&
      episodeCandidates.length >= Math.ceil(primaryMp4s.length * 0.6);

    const episodes: VideoSource[] = isSeriesArchive
      ? [...episodeCandidates]
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
          .map((f) => formatSource(f, true))
      : [];

    const rawSources = playableFiles.map((f) => formatSource(f, false));
    const seenSourceLabels = new Set<string>();
    const videoSources: VideoSource[] = [];
    for (const src of rawSources) {
      if (isSeriesArchive && episodes.length > 0 && videoSources.length >= 3) break;
      const key = `${src.label}:${src.height || 0}`;
      if (seenSourceLabels.has(key) && videoSources.length >= 1) continue;
      seenSourceLabels.add(key);
      videoSources.push(src);
      if (videoSources.length >= 6) break;
    }

    const runtimeFile = playableFiles.find((f) => f.length);
    const title = stripHtml(Array.isArray(meta.title) ? meta.title[0] : meta.title) || id;
    const imgUrl = `https://archive.org/services/img/${encodeURIComponent(id)}`;
    const creator = stripHtml(Array.isArray(meta.creator) ? meta.creator[0] : meta.creator) || undefined;

    const detail: MovieDetail = {
      id,
      kind: 'movie',
      title,
      description: stripHtml(meta.description) || 'Public-domain feature film from the Internet Archive.',
      year: normalizeYear(meta.year || meta.date),
      rating: null,
      runtime: formatRuntime(runtimeFile?.length || meta.runtime),
      genres: extractGenres(meta.subject, 'Feature'),
      creator,
      director: stripHtml(Array.isArray(meta.director) ? meta.director[0] : meta.director) || creator,
      posterUrl: imgUrl,
      backdropUrl: imgUrl,
      language: Array.isArray(meta.language) ? String(meta.language[0]) : meta.language ? String(meta.language) : undefined,
      source: 'archive',
      streamUrl: episodes[0]?.url || videoSources[0]?.url,
      videoSources,
      episodes: episodes.length >= 2 ? episodes : undefined,
      embedUrl: `https://archive.org/embed/${encodeURIComponent(id)}`,
      archivePageUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
      subjects: (Array.isArray(meta.subject) ? meta.subject.map(String) : []).slice(0, 8),
      licenseUrl: typeof meta.licenseurl === 'string' ? meta.licenseurl : undefined,
    };

    setCached(cacheKey, detail);
    res.json(detail);
  } catch (err) {
    console.error('Error fetching movie detail:', err);
    res.status(502).json({ error: 'Failed to load movie stream details.' });
  }
});

app.get('/api/series', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const genre = typeof req.query.genre === 'string' ? req.query.genre : undefined;
    const items = await fetchTvMazeSeries(q, genre);
    res.json({ items, total: items.length });
  } catch (err) {
    console.error('Error fetching series:', err);
    res.status(502).json({ error: 'Failed to load TV series.' });
  }
});

app.get('/api/series/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !/^\d+$/.test(id)) {
      res.status(400).json({ error: 'Invalid series id.' });
      return;
    }

    const cacheKey = `tvmaze:detail:${id}`;
    const cached = getCached<SeriesDetail>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const show = (await fetchJsonWithTimeout(
      `https://api.tvmaze.com/shows/${encodeURIComponent(id)}?embed[]=episodes&embed[]=cast`
    )) as TvMazeShow;

    const episodes: SeriesEpisode[] = (show._embedded?.episodes || []).slice(0, 120).map((ep) => ({
      id: ep.id,
      name: ep.name,
      season: ep.season,
      number: ep.number,
      airdate: ep.airdate,
      runtime: ep.runtime,
      summary: truncateText(stripHtml(ep.summary) || 'No synopsis available for this episode.', 200),
      imageUrl: (ep.image?.medium || ep.image?.original || '').replace(/^http:\/\//, 'https://') || undefined,
      rating: ep.rating?.average ?? null,
    }));

    const cast: CastMember[] = (show._embedded?.cast || []).slice(0, 12).map((c) => ({
      id: c.person.id,
      name: c.person.name,
      character: c.character?.name || '',
      imageUrl: (c.person.image?.medium || c.person.image?.original || '').replace(/^http:\/\//, 'https://') || undefined,
    }));

    const base = mapTvMazeShow(show);
    const detail: SeriesDetail = {
      ...base,
      kind: 'series',
      description: stripHtml(show.summary) || base.description,
      status: show.status,
      network: show.network?.name || show.webChannel?.name,
      premiered: show.premiered,
      ended: show.ended,
      officialSite: show.officialSite,
      episodes,
      cast,
      totalSeasons: new Set(episodes.map((e) => e.season)).size || 1,
    };

    setCached(cacheKey, detail);
    res.json(detail);
  } catch (err) {
    console.error('Error fetching series detail:', err);
    res.status(502).json({ error: 'Failed to load series details.' });
  }
});

app.get('/api/anime', async (req, res) => {
  try {
    const sort = String(req.query.sort || 'TRENDING_DESC') as AnimeSortKey;
    const genre = typeof req.query.genre === 'string' ? req.query.genre : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const page = Number(req.query.page) || 1;
    const result = await fetchAniListAnime({ sort, genre, q, page, perPage: 24 });
    res.json(result);
  } catch (err) {
    console.error('Error fetching anime:', err);
    res.status(502).json({ error: 'Failed to load anime catalog.' });
  }
});

app.get('/api/anime/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid anime id.' });
      return;
    }
    const detail = await fetchAniListDetail(id);
    res.json(detail);
  } catch (err) {
    console.error('Error fetching anime detail:', err);
    res.status(502).json({ error: 'Failed to load anime details.' });
  }
});

app.get('/api/catalog/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !/^tt\d{4,12}$/.test(id)) {
      res.status(400).json({ error: 'Invalid catalog id.' });
      return;
    }

    const title = typeof req.query.title === 'string' && req.query.title.trim() ? req.query.title.trim() : id;
    const year = typeof req.query.year === 'string' && req.query.year.trim() ? req.query.year.trim() : '—';
    const stars = typeof req.query.stars === 'string' && req.query.stars.trim() ? req.query.stars.trim() : undefined;
    const img = typeof req.query.img === 'string' && req.query.img.trim() ? req.query.img.trim() : '';

    const cacheKey = `catalog:detail:${id}`;
    const cached = getCached<CatalogDetail>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const yearNum = Number(year);
    const isClassicDomainEra = Number.isFinite(yearNum) && yearNum > 1890 && yearNum <= 1970;

    // Fetch synopsis (Arabic/English Wikipedia), official verified YouTube videos & trailers, and classic public-domain Archive match
    const [wikiRes, ytRes, archiveMatchRes] = await Promise.allSettled([
      fetchWikiSynopsis(title, year),
      fetchOfficialYouTubeResults(title, year),
      isClassicDomainEra
        ? searchArchiveMovies({ q: `${title} ${year}`, rows: 5 })
        : Promise.resolve({ items: [] as MediaItem[], total: 0 }),
    ]);

    const wiki = wikiRes.status === 'fulfilled' ? wikiRes.value : { text: '' };
    const youtubeVideos = ytRes.status === 'fulfilled' ? ytRes.value : [];
    const trailerId = youtubeVideos.find((v) => v.category === 'trailer')?.videoId || youtubeVideos[0]?.videoId;
    const archiveItems = archiveMatchRes.status === 'fulfilled' ? archiveMatchRes.value.items : [];

    // Only link a free full-movie stream for pre-1970 classic public-domain matches with no rip/cam/sample tags
    const normTarget = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    const matchedFree = isClassicDomainEra
      ? archiveItems.find((item) => {
          const check = `${item.id} ${item.title}`;
          if (/(dvdscr|camrip|webrip|web-?dl|yts|rarbg|sample|10bit|hdr|x265|hevc|trailer|teaser|review|reaction|clip)/i.test(check)) {
            return false;
          }
          const normCand = item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
          const yearOk = !item.year || item.year === '—' || item.year === year;
          return yearOk && normTarget.length >= 4 && (normCand.includes(normTarget) || normTarget.includes(normCand));
        })
      : undefined;

    const queryLabel = encodeURIComponent(year !== '—' ? `${title} ${year}` : title);
    const detail: CatalogDetail = {
      id,
      kind: 'movie',
      source: 'imdb',
      title,
      description: wiki.text || (stars ? `Starring ${stars}.` : 'Watch the official HD trailer and find official streaming options.'),
      year,
      rating: null,
      genres: ['Live-Action'],
      creator: stars,
      stars,
      posterUrl: img,
      backdropUrl: img,
      trailerId,
      trailerSite: trailerId ? 'YOUTUBE' : undefined,
      wikiUrl: wiki.wikiUrl,
      imdbUrl: `https://www.imdb.com/title/${encodeURIComponent(id)}/`,
      freeStreamId: matchedFree?.id,
      freeStreamTitle: matchedFree?.title,
      youtubeVideos,
      watchLinks: [
        { label: 'JustWatch', url: `https://www.justwatch.com/us/search?q=${queryLabel}` },
        { label: 'IMDb', url: `https://www.imdb.com/title/${encodeURIComponent(id)}/` },
        { label: 'YouTube', url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${year !== '—' ? year : ''} official`)}` },
      ],
    };

    setCached(cacheKey, detail, 12 * 60 * 60 * 1000);
    res.json(detail);
  } catch (err) {
    console.error('Error fetching catalog detail:', err);
    res.status(502).json({ error: 'Failed to load catalog details.' });
  }
});

app.get('/api/youtube-official', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const year = typeof req.query.year === 'string' ? req.query.year.trim() : undefined;
    if (!q) {
      res.json({ items: [], searchUrl: 'https://www.youtube.com/' });
      return;
    }
    const items = await fetchOfficialYouTubeResults(q, year);
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${q} ${year && year !== '—' ? year : ''} official`.trim()
    )}`;
    res.json({ items, searchUrl });
  } catch (err) {
    console.error('Error fetching official YouTube videos:', err);
    res.status(502).json({ error: 'Failed to search official YouTube channels.' });
  }
});

app.get('/api/search', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      res.json({ catalog: [], movies: [], series: [], anime: [] });
      return;
    }

    const englishAlias = await resolveEnglishSearchTerm(q);
    const intlQuery = englishAlias || q;

    const [catalogRes, moviesRes, seriesRes, animeRes] = await Promise.allSettled([
      fetchImdbSuggest(intlQuery, 12),
      searchArchiveMovies({ q, englishAlias, sort: 'downloads', rows: 18 }),
      fetchTvMazeSeries(intlQuery),
      fetchAniListAnime({ q: intlQuery, perPage: 14 }),
    ]);

    let catalog = catalogRes.status === 'fulfilled' ? catalogRes.value : [];
    const movies = moviesRes.status === 'fulfilled' ? moviesRes.value.items : [];
    let series = seriesRes.status === 'fulfilled' ? seriesRes.value.slice(0, 12) : [];
    let anime = animeRes.status === 'fulfilled' ? animeRes.value.items : [];

    // Merge base franchise results when resolved alias is specific (e.g. "Godzilla Minus One" -> also include "Godzilla")
    const baseWord = englishAlias ? englishAlias.split(/\s+/)[0] : '';
    if (baseWord && baseWord.length >= 4 && baseWord.toLowerCase() !== intlQuery.toLowerCase()) {
      const retryCatalog = catalog.length < 6 ? fetchImdbSuggest(baseWord, 12) : Promise.resolve(catalog);
      const retrySeries = series.length === 0 ? fetchTvMazeSeries(baseWord) : Promise.resolve(series);
      const retryAnime =
        anime.length === 0 ? fetchAniListAnime({ q: baseWord, perPage: 14 }) : Promise.resolve({ items: anime, hasNextPage: false });
      const [c2, s2, a2] = await Promise.allSettled([retryCatalog, retrySeries, retryAnime]);
      if (catalog.length < 6 && c2.status === 'fulfilled') {
        const seenIds = new Set(catalog.map((x) => x.id));
        for (const it of c2.value) {
          if (!seenIds.has(it.id)) {
            seenIds.add(it.id);
            catalog.push(it);
          }
        }
        catalog = catalog.slice(0, 12);
      }
      if (series.length === 0 && s2.status === 'fulfilled') series = s2.value.slice(0, 12);
      if (anime.length === 0 && a2.status === 'fulfilled') anime = a2.value.items;
    }

    res.json({
      catalog,
      movies,
      series,
      anime,
      resolvedQuery: englishAlias || undefined,
    });
  } catch (err) {
    console.error('Error in global search:', err);
    res.status(502).json({ error: 'Search failed.' });
  }
});

app.get('/api/surprise', async (_req, res) => {
  try {
    const [animeRes, seriesRes, moviesRes] = await Promise.allSettled([
      fetchAniListAnime({ sort: 'POPULARITY_DESC', perPage: 20 }),
      fetchTvMazeSeries(),
      searchArchiveMovies({ category: 'classic', sort: 'downloads', rows: 20 }),
    ]);
    const pool: MediaItem[] = [
      ...(animeRes.status === 'fulfilled' ? animeRes.value.items : []),
      ...(seriesRes.status === 'fulfilled' ? seriesRes.value : []),
      ...(moviesRes.status === 'fulfilled' ? moviesRes.value.items : []),
    ];
    if (pool.length === 0) {
      res.status(404).json({ error: 'No items available.' });
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    res.json(pick);
  } catch {
    res.status(502).json({ error: 'Surprise pick failed.' });
  }
});

app.get('/__/firebase/init.json', (req, res) => {
  try {
    const candidates = [
      path.resolve(__dirname, 'firebase-applet-config.json'),
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
    ];
    const cfgPath = candidates.find((p) => fs.existsSync(p));
    if (!cfgPath) {
      res.status(404).json({ error: 'Firebase init config not found.' });
      return;
    }
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as Record<string, string>;
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const authDomain = host === 'watan-tv.vercel.app' ? 'watan-tv.vercel.app' : raw.authDomain;
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({
      apiKey: raw.apiKey,
      appId: raw.appId,
      authDomain,
      measurementId: raw.measurementId,
      messagingSenderId: raw.messagingSenderId,
      projectId: raw.projectId,
      storageBucket: raw.storageBucket,
    });
  } catch {
    res.status(500).json({ error: 'Firebase init config unavailable.' });
  }
});

// ---------- STATIC / VITE ----------

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found.' });
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WATAN TV server running on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;
