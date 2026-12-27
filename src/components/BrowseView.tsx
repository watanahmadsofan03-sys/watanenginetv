import { useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import type {
  ActiveView,
  AnimeSortKey,
  AppLang,
  ContinueWatchingItem,
  MediaItem,
  MovieCategoryKey,
  SortOption,
} from '../types';
import type { Translations } from '../lib/i18n';
import { getAnimeList, getMovies, getSeriesList } from '../lib/api';
import { MediaCard } from './MediaCard';

interface BrowseViewProps {
  view: Exclude<ActiveView, 'home'>;
  t: Translations;
  lang: AppLang;
  initialCategory?: MovieCategoryKey;
  myList: MediaItem[];
  likedList: MediaItem[];
  history: ContinueWatchingItem[];
  isInMyList: (item: MediaItem) => boolean;
  checkLiked: (item: MediaItem) => boolean;
  onPlay: (item: MediaItem) => void;
  onDetails: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleLike: (item: MediaItem) => void;
  onRemoveHistory: (item: MediaItem) => void;
  onClearHistory: () => void;
}

const MOVIE_CATEGORIES: Array<{ id: MovieCategoryKey; ar: string; en: string }> = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'hd_movies', ar: 'دقة عالية HD / 4K', en: 'HD / 4K' },
  { id: 'arabic_series', ar: 'مسلسلات عربية', en: 'Arabic Series' },
  { id: 'arabic_movies', ar: 'أفلام عربية', en: 'Arabic Movies' },
  { id: 'world_cinema', ar: 'سينما العالم', en: 'World Cinema' },
  { id: 'classic', ar: 'كلاسيكي', en: 'Classic' },
  { id: 'scifi', ar: 'خيال علمي', en: 'Sci-Fi' },
  { id: 'noir', ar: 'نوار ودراما', en: 'Film Noir' },
  { id: 'comedy', ar: 'كوميديا', en: 'Comedy' },
  { id: 'horror', ar: 'رعب', en: 'Horror' },
  { id: 'animation', ar: 'أنيميشن', en: 'Animation' },
  { id: 'documentary', ar: 'وثائقي', en: 'Documentary' },
];

const ANIME_GENRES = [
  'All',
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Horror',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Sports',
  'Supernatural',
  'Thriller',
];

const ANIME_SORTS: Array<{ id: AnimeSortKey; ar: string; en: string }> = [
  { id: 'TRENDING_DESC', ar: 'الرائج الآن', en: 'Trending' },
  { id: 'POPULARITY_DESC', ar: 'الأكثر شعبية', en: 'Popular' },
  { id: 'SCORE_DESC', ar: 'الأعلى تقييماً', en: 'Top Rated' },
  { id: 'START_DATE_DESC', ar: 'الأحدث', en: 'Newest' },
];

const MOVIE_SORTS: Array<{ id: SortOption; ar: string; en: string }> = [
  { id: 'downloads', ar: 'الأكثر مشاهدة', en: 'Most Watched' },
  { id: 'rating', ar: 'الأعلى تقييماً', en: 'Top Rated' },
  { id: 'newest', ar: 'الأحدث', en: 'Newest' },
  { id: 'oldest', ar: 'الأقدم', en: 'Oldest' },
];

const SERIES_GENRES = ['All', 'Drama', 'Crime', 'Science-Fiction', 'Action', 'Comedy', 'Thriller', 'Horror', 'Mystery'];

const GENRE_CARDS = [
  { label: 'Arabic Series', ar: 'مسلسلات عربية', kind: 'movie' as const, movieCat: 'arabic_series' as MovieCategoryKey },
  { label: 'Arabic Movies', ar: 'أفلام عربية', kind: 'movie' as const, movieCat: 'arabic_movies' as MovieCategoryKey },
  { label: 'Ultra-HD 4K', ar: 'أفلام HD و 4K', kind: 'movie' as const, movieCat: 'hd_movies' as MovieCategoryKey },
  { label: 'World Cinema', ar: 'سينما العالم', kind: 'movie' as const, movieCat: 'world_cinema' as MovieCategoryKey },
  { label: 'Action', ar: 'أكشن', kind: 'anime' as const },
  { label: 'Sci-Fi', ar: 'خيال علمي', kind: 'movie' as const, movieCat: 'scifi' as MovieCategoryKey },
  { label: 'Fantasy', ar: 'فانتازيا', kind: 'anime' as const },
  { label: 'Drama', ar: 'دراما', kind: 'series' as const },
  { label: 'Comedy', ar: 'كوميديا', kind: 'movie' as const, movieCat: 'comedy' as MovieCategoryKey },
  { label: 'Horror', ar: 'رعب', kind: 'movie' as const, movieCat: 'horror' as MovieCategoryKey },
  { label: 'Crime', ar: 'جريمة', kind: 'series' as const },
  { label: 'Film Noir', ar: 'نوار كلاسيكي', kind: 'movie' as const, movieCat: 'noir' as MovieCategoryKey },
];

export function BrowseView({
  view,
  t,
  lang,
  initialCategory = 'all',
  myList,
  likedList,
  history,
  isInMyList,
  checkLiked,
  onPlay,
  onDetails,
  onToggleMyList,
  onToggleLike,
  onRemoveHistory,
  onClearHistory,
}: BrowseViewProps) {
  const [movieCategory, setMovieCategory] = useState<MovieCategoryKey>(initialCategory);
  const [movieSort, setMovieSort] = useState<SortOption>('downloads');
  const [animeGenre, setAnimeGenre] = useState('All');
  const [animeSort, setAnimeSort] = useState<AnimeSortKey>('TRENDING_DESC');
  const [seriesGenre, setSeriesGenre] = useState('All');
  const [selectedHubGenre, setSelectedHubGenre] = useState<(typeof GENRE_CARDS)[number] | null>(null);

  const [items, setItems] = useState<MediaItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setMovieCategory(initialCategory);
  }, [initialCategory, view]);

  useEffect(() => {
    if (view === 'mylist' || view === 'liked' || view === 'history') return;
    if (view === 'genres' && !selectedHubGenre) {
      setItems([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setPage(1);

    const run = async () => {
      if (view === 'movies' || (view === 'genres' && selectedHubGenre?.kind === 'movie')) {
        const cat = view === 'genres' && selectedHubGenre?.movieCat ? selectedHubGenre.movieCat : movieCategory;
        const res = await getMovies({ category: cat, sort: movieSort, page: 1, rows: 24 }, controller.signal);
        setItems(res.items);
        setHasMore(res.items.length < res.total);
      } else if (view === 'series' || (view === 'genres' && selectedHubGenre?.kind === 'series')) {
        const g = view === 'genres' && selectedHubGenre ? selectedHubGenre.label : seriesGenre === 'All' ? undefined : seriesGenre;
        const res = await getSeriesList({ genre: g }, controller.signal);
        setItems(res.items);
        setHasMore(false);
      } else if (view === 'anime' || (view === 'genres' && selectedHubGenre?.kind === 'anime')) {
        const g = view === 'genres' && selectedHubGenre ? selectedHubGenre.label : animeGenre === 'All' ? undefined : animeGenre;
        const res = await getAnimeList({ sort: animeSort, genre: g, page: 1 }, controller.signal);
        setItems(res.items);
        setHasMore(res.hasNextPage);
      }
    };

    run()
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError((err as Error).message || 'Failed to load catalog.');
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [view, movieCategory, movieSort, animeGenre, animeSort, seriesGenre, selectedHubGenre, retryKey]);

  const handleLoadMore = async () => {
    if (loadingMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      if (view === 'movies' || (view === 'genres' && selectedHubGenre?.kind === 'movie')) {
        const cat = view === 'genres' && selectedHubGenre?.movieCat ? selectedHubGenre.movieCat : movieCategory;
        const res = await getMovies({ category: cat, sort: movieSort, page: nextPage, rows: 24 });
        setItems((prev) => {
          const ids = new Set(prev.map((m) => m.id));
          return [...prev, ...res.items.filter((m) => !ids.has(m.id))];
        });
        setHasMore(res.items.length >= 24);
      } else if (view === 'anime' || (view === 'genres' && selectedHubGenre?.kind === 'anime')) {
        const g = view === 'genres' && selectedHubGenre ? selectedHubGenre.label : animeGenre === 'All' ? undefined : animeGenre;
        const res = await getAnimeList({ sort: animeSort, genre: g, page: nextPage });
        setItems((prev) => {
          const ids = new Set(prev.map((m) => m.id));
          return [...prev, ...res.items.filter((m) => !ids.has(m.id))];
        });
        setHasMore(res.hasNextPage);
      }
      setPage(nextPage);
    } finally {
      setLoadingMore(false);
    }
  };

  // Profile Collection Views: My List / Liked / History
  if (view === 'mylist' || view === 'liked' || view === 'history') {
    const progressMap = Object.fromEntries(
      history.map((c) => [`${c.item.kind}:${c.item.id}`, { currentTime: c.currentTime, duration: c.duration }])
    );
    const listItems = view === 'mylist' ? myList : view === 'liked' ? likedList : history.map((h) => h.item);
    const title = view === 'mylist' ? t.navMyList : view === 'liked' ? t.navLiked : t.navHistory;
    const emptyMsg = view === 'mylist' ? t.emptyMyList : view === 'liked' ? t.emptyLiked : t.emptyHistory;

    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-28 pb-20 min-h-[75vh]">
        <div className="flex items-center justify-between gap-4 mb-8">
          <div className="flex items-baseline gap-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white">{title}</h1>
            <span className="text-sm text-[#9ca3af] tabular-nums">{listItems.length}</span>
          </div>
          {view === 'history' && history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#9ca3af] hover:text-white bg-white/5 hover:bg-white/10 rounded-lg cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.clearHistory}</span>
            </button>
          )}
        </div>

        {listItems.length === 0 ? (
          <div className="py-20 px-6 rounded-2xl bg-[#141414] border border-white/8 text-center">
            <p className="text-sm sm:text-base text-[#9ca3af]">{emptyMsg}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {listItems.map((item) => (
              <MediaCard
                key={`${view}:${item.kind}:${item.id}`}
                item={item}
                lang={lang}
                layout="grid"
                stoppedLabel={t.stoppedAt}
                isSaved={isInMyList(item)}
                isLiked={checkLiked(item)}
                progress={view === 'history' ? progressMap[`${item.kind}:${item.id}`] : undefined}
                onPlay={onPlay}
                onDetails={onDetails}
                onToggleMyList={onToggleMyList}
                onToggleLike={onToggleLike}
                onRemoveContinue={view === 'history' ? () => onRemoveHistory(item) : undefined}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Genres Hub View
  if (view === 'genres' && !selectedHubGenre) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-28 pb-20 min-h-[75vh]">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white mb-8">{t.navGenres}</h1>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {GENRE_CARDS.map((card) => (
            <button
              key={`${card.kind}-${card.label}`}
              type="button"
              onClick={() => setSelectedHubGenre(card)}
              className="group relative h-28 sm:h-32 rounded-xl overflow-hidden bg-[#141414] border border-white/10 hover:border-white/30 flex items-center justify-center p-4 transition-all cursor-pointer"
            >
              <span className="absolute inset-0 bg-gradient-to-br from-white/5 via-transparent to-black/50 group-hover:from-white/10 transition-colors" />
              <div className="relative text-center">
                <p className="text-lg sm:text-xl font-bold text-white group-hover:text-accent transition-colors">
                  {lang === 'ar' ? card.ar : card.label}
                </p>
                <p className="text-xs text-[#9ca3af] mt-1">
                  {card.kind === 'anime' ? t.anime : card.kind === 'series' ? t.series : t.movies}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const pageTitle =
    view === 'genres' && selectedHubGenre
      ? lang === 'ar' ? selectedHubGenre.ar : selectedHubGenre.label
      : view === 'movies'
        ? t.movies
        : view === 'series'
          ? t.series
          : t.anime;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-28 pb-20 min-h-[75vh]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          {view === 'genres' && selectedHubGenre && (
            <button
              type="button"
              onClick={() => setSelectedHubGenre(null)}
              className="px-3 py-1.5 text-xs font-medium text-[#d4d4d8] bg-white/8 hover:bg-white/15 rounded-lg cursor-pointer"
            >
              {t.navGenres}
            </button>
          )}
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">{pageTitle}</h1>
        </div>

        {(view === 'movies' || view === 'anime') && (
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="sort-select" className="text-xs text-[#9ca3af] whitespace-nowrap">
              {t.sortLabel}
            </label>
            <select
              id="sort-select"
              value={view === 'movies' ? movieSort : animeSort}
              onChange={(e) =>
                view === 'movies'
                  ? setMovieSort(e.target.value as SortOption)
                  : setAnimeSort(e.target.value as AnimeSortKey)
              }
              className="bg-[#141414] text-white text-sm border border-white/12 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 ring-accent cursor-pointer"
            >
              {(view === 'movies' ? MOVIE_SORTS : ANIME_SORTS).map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#141414]">
                  {lang === 'ar' ? opt.ar : opt.en}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Category / Genre interactive tabs */}
      {view === 'movies' && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-7 border-b border-white/8">
          {MOVIE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setMovieCategory(cat.id)}
              className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                movieCategory === cat.id
                  ? 'bg-accent text-white'
                  : 'bg-[#141414] text-[#b3b3bc] hover:bg-[#1e1e24] hover:text-white'
              }`}
            >
              {lang === 'ar' ? cat.ar : cat.en}
            </button>
          ))}
        </div>
      )}

      {view === 'anime' && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-7 border-b border-white/8">
          {ANIME_GENRES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setAnimeGenre(g)}
              className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                animeGenre === g
                  ? 'bg-accent text-white'
                  : 'bg-[#141414] text-[#b3b3bc] hover:bg-[#1e1e24] hover:text-white'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      )}

      {view === 'series' && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-7 border-b border-white/8">
          {SERIES_GENRES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setSeriesGenre(g)}
              className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                seriesGenre === g
                  ? 'bg-accent text-white'
                  : 'bg-[#141414] text-[#b3b3bc] hover:bg-[#1e1e24] hover:text-white'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      )}

      {/* Loading skeletons */}
      {loading && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-3">
              <div className="aspect-[2/3] w-full rounded-xl bg-[#141414] animate-pulse" />
              <div className="h-4 w-3/4 bg-white/8 rounded animate-pulse" />
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="py-20 text-center">
          <p className="text-[#f87171] mb-4">{error}</p>
          <button
            type="button"
            onClick={() => setRetryKey((k) => k + 1)}
            className="px-5 py-2.5 text-sm font-medium bg-accent text-white rounded-lg cursor-pointer"
          >
            {t.retry}
          </button>
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5 gap-y-8">
            {items.map((item) => (
              <MediaCard
                key={`${item.kind}:${item.id}`}
                item={item}
                lang={lang}
                layout="grid"
                isSaved={isInMyList(item)}
                isLiked={checkLiked(item)}
                onPlay={onPlay}
                onDetails={onDetails}
                onToggleMyList={onToggleMyList}
                onToggleLike={onToggleLike}
              />
            ))}
          </div>

          {hasMore && (
            <div className="mt-12 flex justify-center">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 px-8 py-3 text-sm font-semibold text-white bg-[#141414] hover:bg-[#1e1e24] border border-white/12 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin text-accent" />}
                <span>{loadingMore ? t.loading : t.loadMore}</span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
