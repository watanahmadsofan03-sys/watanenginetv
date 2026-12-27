export type MediaKind = 'movie' | 'series' | 'anime';
export type AccentTheme = 'red' | 'violet' | 'sky' | 'amber';
export type AppLang = 'ar' | 'en';

export interface UserProfile {
  id: string;
  name: string;
  color: string;
  initial: string;
}

export interface MediaItem {
  id: string;
  kind: MediaKind;
  title: string;
  originalTitle?: string;
  description: string;
  year: string;
  rating: number | null;
  downloads?: number;
  runtime?: string;
  episodesCount?: number | null;
  genres: string[];
  creator?: string;
  posterUrl: string;
  backdropUrl: string;
  language?: string;
  source: 'archive' | 'tvmaze' | 'anilist' | 'imdb' | 'custom' | 'nasa';
  embedUrl?: string;
  streamUrl?: string;
  trailerId?: string;
  trailerSite?: string;
  status?: string;
  imdbUrl?: string;
  freeStreamId?: string;
  privateServers?: PrivateServer[];
}

export interface PrivateServer {
  id: string;
  name: string;
  quality: string;
  type: 'direct' | 'hls' | 'embed';
  url: string;
}

export interface CustomMediaEntry {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  kind: MediaKind;
  year: string;
  rating: number | null;
  genre: string;
  posterUrl: string;
  backdropUrl: string;
  servers: PrivateServer[];
  createdAt?: number;
  updatedAt?: number;
}

export interface WatchLink {
  label: string;
  url: string;
}

export interface YouTubeOfficialItem {
  videoId: string;
  title: string;
  channelTitle: string;
  durationText?: string;
  thumbnailUrl: string;
  url: string;
  isVerified: boolean;
  category: 'trailer' | 'official';
}

export interface CatalogDetail extends MediaItem {
  kind: 'movie';
  source: 'imdb';
  stars?: string;
  wikiUrl?: string;
  imdbUrl: string;
  freeStreamId?: string;
  freeStreamTitle?: string;
  watchLinks: WatchLink[];
  youtubeVideos?: YouTubeOfficialItem[];
}

export interface VideoSource {
  url: string;
  label: string;
  format: string;
  sizeMB?: number;
  width?: number;
  height?: number;
}

export interface MovieDetail extends MediaItem {
  kind: 'movie';
  videoSources: VideoSource[];
  episodes?: VideoSource[];
  embedUrl: string;
  archivePageUrl: string;
  subjects: string[];
  director?: string;
  licenseUrl?: string;
}

export interface SeriesEpisode {
  id: number;
  name: string;
  season: number;
  number: number;
  airdate?: string;
  runtime?: number;
  summary: string;
  imageUrl?: string;
  rating?: number | null;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  imageUrl?: string;
}

export interface SeriesDetail extends MediaItem {
  kind: 'series';
  status?: string;
  network?: string;
  premiered?: string;
  ended?: string;
  officialSite?: string;
  episodes: SeriesEpisode[];
  cast: CastMember[];
  totalSeasons: number;
}

export interface AnimeDetail extends MediaItem {
  kind: 'anime';
  status?: string;
  format?: string;
  studio?: string;
  season?: string;
  episodesCount?: number | null;
  duration?: number | null;
  cast: CastMember[];
  recommendations: MediaItem[];
  officialSite?: string;
}

export interface CategoryShelf {
  id: string;
  titleAr: string;
  titleEn: string;
  kind: MediaKind;
  ranked?: boolean;
  items: MediaItem[];
}

export interface HomeResponse {
  featured: MediaItem[];
  top10: MediaItem[];
  shelves: CategoryShelf[];
}

export interface ContinueWatchingItem {
  item: MediaItem;
  currentTime: number;
  duration: number;
  updatedAt: number;
}

export type ActiveView =
  | 'home'
  | 'movies'
  | 'series'
  | 'anime'
  | 'genres'
  | 'mylist'
  | 'liked'
  | 'history';

export type MovieCategoryKey =
  | 'all'
  | 'hd_movies'
  | 'arabic_movies'
  | 'arabic_series'
  | 'world_cinema'
  | 'scifi'
  | 'noir'
  | 'comedy'
  | 'horror'
  | 'animation'
  | 'documentary'
  | 'classic';

export type AnimeSortKey = 'POPULARITY_DESC' | 'SCORE_DESC' | 'TRENDING_DESC' | 'START_DATE_DESC';
export type SortOption = 'downloads' | 'rating' | 'newest' | 'oldest';
