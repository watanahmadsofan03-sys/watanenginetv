import { useEffect, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import type { AppLang, MediaItem } from '../types';
import type { Translations } from '../lib/i18n';
import { globalSearch } from '../lib/api';
import { MediaCard } from './MediaCard';

interface SearchOverlayProps {
  open: boolean;
  t: Translations;
  lang: AppLang;
  onClose: () => void;
  isInMyList: (item: MediaItem) => boolean;
  isLiked: (item: MediaItem) => boolean;
  onPlay: (item: MediaItem) => void;
  onDetails: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleLike: (item: MediaItem) => void;
}

const SUGGESTIONS = ['سبايدر مان', 'جودزيلا', 'Interstellar', 'الفيل الأزرق', 'Batman', 'Breaking Bad'];

export function SearchOverlay({
  open,
  t,
  lang,
  onClose,
  isInMyList,
  isLiked,
  onPlay,
  onDetails,
  onToggleMyList,
  onToggleLike,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<MediaItem[]>([]);
  const [movies, setMovies] = useState<MediaItem[]>([]);
  const [series, setSeries] = useState<MediaItem[]>([]);
  const [anime, setAnime] = useState<MediaItem[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setCatalog([]);
      setMovies([]);
      setSeries([]);
      setAnime([]);
      setError(null);
      setHasSearched(false);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await globalSearch(trimmed, controller.signal);
        setCatalog(res.catalog || []);
        setMovies(res.movies);
        setSeries(res.series);
        setAnime(res.anime);
        setHasSearched(true);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError((err as Error).message || 'Search failed');
        }
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  if (!open) return null;

  const totalResults = catalog.length + movies.length + series.length + anime.length;

  const sections = [
    {
      key: 'catalog',
      title: lang === 'ar' ? 'أفلام ومسلسلات عالمية واقعية (إعلان وتفاصيل)' : 'Global Live-Action (Trailer & Info)',
      items: catalog,
    },
    {
      key: 'movies',
      title: lang === 'ar' ? 'أفلام كاملة متاحة مجاناً' : 'Free Full Movies & Series',
      items: movies,
    },
    { key: 'series', title: t.series, items: series },
    { key: 'anime', title: t.anime, items: anime },
  ].filter((s) => s.items.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0b0b0d]/96 backdrop-blur-lg overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8">
        <div className="flex items-center gap-4 border-b border-white/12 pb-5">
          <Search className="w-6 h-6 text-[#9ca3af] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="flex-1 bg-transparent text-lg sm:text-2xl font-semibold text-white placeholder:text-[#71717a] focus:outline-none min-w-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="px-3 py-1.5 text-xs font-medium text-[#9ca3af] hover:text-white cursor-pointer whitespace-nowrap"
            >
              {t.clear}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-10 h-10 rounded-full bg-white/8 hover:bg-white/16 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!query.trim() && (
          <div className="py-10">
            <p className="text-sm text-[#9ca3af] mb-4">{t.suggestions}</p>
            <div className="flex flex-wrap gap-2.5">
              {SUGGESTIONS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="px-4 py-2 text-sm text-[#e5e5e5] bg-[#141414] hover:bg-[#1f1f24] border border-white/10 rounded-lg transition-colors cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#9ca3af]">
            <Loader2 className="w-7 h-7 animate-spin text-accent" />
            <p className="text-sm">{t.loading}</p>
          </div>
        )}

        {!loading && error && (
          <div className="py-16 text-center text-[#f87171]">
            <p>{error}</p>
          </div>
        )}

        {!loading && !error && hasSearched && totalResults === 0 && (
          <div className="py-20 text-center">
            <p className="text-xl font-bold text-white mb-2">{t.noResults}</p>
          </div>
        )}

        {!loading && !error && totalResults > 0 && (
          <div className="py-8 flex flex-col gap-12">
            {sections.map((section) => (
              <section key={section.key}>
                <div className="flex items-baseline gap-2.5 mb-5">
                  <h3 className="text-xl font-bold text-white">{section.title}</h3>
                  <span className="text-xs text-[#9ca3af] tabular-nums">
                    {section.items.length} {t.results}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
                  {section.items.map((item) => (
                    <MediaCard
                      key={`${item.kind}:${item.id}`}
                      item={item}
                      lang={lang}
                      layout="grid"
                      isSaved={isInMyList(item)}
                      isLiked={isLiked(item)}
                      onPlay={(m) => {
                        onClose();
                        onPlay(m);
                      }}
                      onDetails={(m) => {
                        onClose();
                        onDetails(m);
                      }}
                      onToggleMyList={onToggleMyList}
                      onToggleLike={onToggleLike}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
