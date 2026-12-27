import type {
  AnimeDetail,
  AnimeSortKey,
  CatalogDetail,
  HomeResponse,
  MediaItem,
  MovieCategoryKey,
  MovieDetail,
  SeriesDetail,
  SortOption,
  YouTubeOfficialItem,
} from '../types';

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    let message = 'Request failed';
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) message = body.error;
    } catch {
      // keep fallback
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export function getHomeFeed(signal?: AbortSignal): Promise<HomeResponse> {
  return fetchJson<HomeResponse>('/api/home', signal);
}

export function getMovies(
  params: { category?: MovieCategoryKey; q?: string; sort?: SortOption; page?: number; rows?: number },
  signal?: AbortSignal
): Promise<{ items: MediaItem[]; total: number }> {
  const search = new URLSearchParams();
  if (params.category) search.set('category', params.category);
  if (params.q) search.set('q', params.q);
  if (params.sort) search.set('sort', params.sort);
  if (params.page) search.set('page', String(params.page));
  if (params.rows) search.set('rows', String(params.rows));
  return fetchJson<{ items: MediaItem[]; total: number }>(`/api/movies?${search.toString()}`, signal);
}

export function getMovieDetail(id: string, signal?: AbortSignal): Promise<MovieDetail> {
  return fetchJson<MovieDetail>(`/api/movie/${encodeURIComponent(id)}`, signal);
}

export function getNasaFilmDetail(id: string, signal?: AbortSignal): Promise<MovieDetail> {
  return fetchJson<MovieDetail>(`/api/nasa/${encodeURIComponent(id)}`, signal);
}

export function getCatalogDetail(item: MediaItem, signal?: AbortSignal): Promise<CatalogDetail> {
  const search = new URLSearchParams();
  if (item.title) search.set('title', item.title);
  if (item.year && item.year !== '—') search.set('year', item.year);
  if (item.creator) search.set('stars', item.creator);
  if (item.posterUrl) search.set('img', item.posterUrl);
  return fetchJson<CatalogDetail>(`/api/catalog/${encodeURIComponent(item.id)}?${search.toString()}`, signal);
}

export function getOfficialYouTubeVideos(
  title: string,
  year?: string,
  signal?: AbortSignal
): Promise<{ items: YouTubeOfficialItem[]; searchUrl: string }> {
  const search = new URLSearchParams();
  search.set('q', title);
  if (year && year !== '—') search.set('year', year);
  return fetchJson<{ items: YouTubeOfficialItem[]; searchUrl: string }>(
    `/api/youtube-official?${search.toString()}`,
    signal
  );
}

export function getSeriesList(
  params?: { q?: string; genre?: string },
  signal?: AbortSignal
): Promise<{ items: MediaItem[]; total: number }> {
  const search = new URLSearchParams();
  if (params?.q) search.set('q', params.q);
  if (params?.genre) search.set('genre', params.genre);
  const qs = search.toString();
  return fetchJson<{ items: MediaItem[]; total: number }>(`/api/series${qs ? `?${qs}` : ''}`, signal);
}

export function getSeriesDetail(id: string, signal?: AbortSignal): Promise<SeriesDetail> {
  return fetchJson<SeriesDetail>(`/api/series/${encodeURIComponent(id)}`, signal);
}

export function getAnimeList(
  params: { sort?: AnimeSortKey; genre?: string; q?: string; page?: number },
  signal?: AbortSignal
): Promise<{ items: MediaItem[]; hasNextPage: boolean }> {
  const search = new URLSearchParams();
  if (params.sort) search.set('sort', params.sort);
  if (params.genre) search.set('genre', params.genre);
  if (params.q) search.set('q', params.q);
  if (params.page) search.set('page', String(params.page));
  return fetchJson<{ items: MediaItem[]; hasNextPage: boolean }>(`/api/anime?${search.toString()}`, signal);
}

export function getAnimeDetail(id: string, signal?: AbortSignal): Promise<AnimeDetail> {
  return fetchJson<AnimeDetail>(`/api/anime/${encodeURIComponent(id)}`, signal);
}

export function globalSearch(
  q: string,
  signal?: AbortSignal
): Promise<{ catalog: MediaItem[]; movies: MediaItem[]; series: MediaItem[]; anime: MediaItem[]; resolvedQuery?: string }> {
  return fetchJson<{
    catalog: MediaItem[];
    movies: MediaItem[];
    series: MediaItem[];
    anime: MediaItem[];
    resolvedQuery?: string;
  }>(`/api/search?q=${encodeURIComponent(q)}`, signal);
}

export function getSurprisePick(): Promise<MediaItem> {
  return fetchJson<MediaItem>('/api/surprise');
}
