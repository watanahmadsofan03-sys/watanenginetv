import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import type { AppLang, MediaItem } from '../types';
import { MediaImage } from './MediaImage';

interface Top10CarouselProps {
  title: string;
  lang: AppLang;
  items: MediaItem[];
  onPlay: (item: MediaItem) => void;
  onDetails: (item: MediaItem) => void;
}

export function Top10Carousel({ title, lang, items, onPlay, onDetails }: Top10CarouselProps) {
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
    <section className="py-6 lg:py-8">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
        <div className="flex items-end justify-between gap-4 mb-5">
          <h2 className="inline-flex items-center gap-3 text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            <span className="w-1 h-6 rounded-full bg-accent" style={{ boxShadow: '0 0 12px var(--nf-accent-glow)' }} />
            <span>{title}</span>
          </h2>
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scroll('prev')}
              aria-label="Previous"
              className="w-9 h-9 rounded-full bg-[#121216]/90 hover:bg-white/15 backdrop-blur-md border border-white/12 hover:border-white/30 text-white flex items-center justify-center transition-all cursor-pointer"
            >
              {lang === 'ar' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => scroll('next')}
              aria-label="Next"
              className="w-9 h-9 rounded-full bg-[#121216]/90 hover:bg-white/15 backdrop-blur-md border border-white/12 hover:border-white/30 text-white flex items-center justify-center transition-all cursor-pointer"
            >
              {lang === 'ar' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div ref={scrollRef} className="flex gap-5 sm:gap-7 overflow-x-auto no-scrollbar py-2 scroll-smooth">
          {items.slice(0, 10).map((item, idx) => (
            <article key={`top10-${item.kind}-${item.id}`} className="group flex items-end shrink-0">
              {/* Signature Giant Ranked Number — glows with accent theme on hover */}
              <span
                aria-hidden="true"
                className={`top10-number tabular-nums text-[96px] sm:text-[128px] leading-none shrink-0 z-0 ${
                  lang === 'ar' ? '-ml-5 sm:-ml-6' : '-mr-5 sm:-mr-6'
                }`}
              >
                {idx + 1}
              </span>

              <button
                type="button"
                onClick={() => (item.kind === 'movie' && item.source !== 'imdb' ? onPlay(item) : onDetails(item))}
                className="nf-card-luxe relative z-10 w-[132px] sm:w-[158px] aspect-[2/3] rounded-xl bg-[#121216] border border-white/12 shadow-2xl group-hover:-translate-y-2 cursor-pointer"
                aria-label={item.title}
              >
                <MediaImage
                  src={item.posterUrl}
                  alt={item.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-108"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span
                    className="w-11 h-11 rounded-full bg-accent text-white flex items-center justify-center border border-white/25 transform scale-75 group-hover:scale-100 transition-transform duration-200"
                    style={{ boxShadow: '0 8px 24px var(--nf-accent-glow)' }}
                  >
                    <Play className="w-4 h-4 fill-current" />
                  </span>
                </div>
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
