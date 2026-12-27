import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { AppLang, MediaItem } from '../types';
import { MediaCard } from './MediaCard';

interface MediaCarouselProps {
  title: string;
  lang: AppLang;
  seeAllLabel: string;
  stoppedLabel?: string;
  items: MediaItem[];
  isInMyList: (item: MediaItem) => boolean;
  isLiked: (item: MediaItem) => boolean;
  onPlay: (item: MediaItem) => void;
  onDetails: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleLike: (item: MediaItem) => void;
  onSeeAll?: () => void;
  progressMap?: Record<string, { currentTime: number; duration: number }>;
  onRemoveContinue?: (item: MediaItem) => void;
}

export function MediaCarousel({
  title,
  lang,
  seeAllLabel,
  stoppedLabel,
  items,
  isInMyList,
  isLiked,
  onPlay,
  onDetails,
  onToggleMyList,
  onToggleLike,
  onSeeAll,
  progressMap,
  onRemoveContinue,
}: MediaCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  const scroll = (dir: 'prev' | 'next') => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(360, el.clientWidth * 0.78);
    const sign = lang === 'ar' ? (dir === 'next' ? -1 : 1) : dir === 'next' ? 1 : -1;
    el.scrollBy({ left: distance * sign, behavior: 'smooth' });
  };

  return (
    <section className="relative py-5 lg:py-7">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
        <div className="flex items-end justify-between gap-4 mb-4">
          <h2 className="inline-flex items-center gap-3 text-xl sm:text-2xl font-bold text-white tracking-tight">
            <span className="w-1 h-5 rounded-full bg-accent" style={{ boxShadow: '0 0 10px var(--nf-accent-glow)' }} />
            <span>{title}</span>
          </h2>

          <div className="flex items-center gap-2 shrink-0">
            {onSeeAll && (
              <button
                type="button"
                onClick={onSeeAll}
                className="text-xs sm:text-sm font-medium text-[#b3b3bc] hover:text-accent transition-colors whitespace-nowrap shrink-0 cursor-pointer mx-1"
              >
                {seeAllLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => scroll('prev')}
              aria-label="Previous"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#121216]/90 hover:bg-white/15 backdrop-blur-md border border-white/12 hover:border-white/30 text-white transition-all cursor-pointer"
            >
              {lang === 'ar' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => scroll('next')}
              aria-label="Next"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#121216]/90 hover:bg-white/15 backdrop-blur-md border border-white/12 hover:border-white/30 text-white transition-all cursor-pointer"
            >
              {lang === 'ar' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div ref={scrollRef} className="flex gap-4 sm:gap-5 overflow-x-auto no-scrollbar pb-2 scroll-smooth">
          {items.map((item) => {
            const key = `${item.kind}:${item.id}`;
            return (
              <MediaCard
                key={key}
                item={item}
                lang={lang}
                isSaved={isInMyList(item)}
                isLiked={isLiked(item)}
                stoppedLabel={stoppedLabel}
                progress={progressMap?.[key]}
                onPlay={onPlay}
                onDetails={onDetails}
                onToggleMyList={onToggleMyList}
                onToggleLike={onToggleLike}
                onRemoveContinue={onRemoveContinue ? () => onRemoveContinue(item) : undefined}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
