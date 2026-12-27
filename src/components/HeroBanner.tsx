import { useEffect, useState } from 'react';
import { Check, Heart, Info, Play, Plus, Shuffle } from 'lucide-react';
import type { AppLang, MediaItem } from '../types';
import type { Translations } from '../lib/i18n';
import { formatDownloads } from '../lib/storage';
import { MediaImage } from './MediaImage';

const FALLBACK_BACKDROPS = [
  '/src/assets/images/hero_cinema_backdrop_1798048377985.jpg',
  '/src/assets/images/scifi_cosmos_banner_1798048379745.jpg',
  '/src/assets/images/noir_cinema_banner_1798048380506.jpg',
];

interface HeroBannerProps {
  t: Translations;
  lang: AppLang;
  items: MediaItem[];
  isInMyList: (item: MediaItem) => boolean;
  isLiked: (item: MediaItem) => boolean;
  onPlay: (item: MediaItem) => void;
  onDetails: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleLike: (item: MediaItem) => void;
  onSurprise: () => void;
}

export function HeroBanner({
  t,
  lang,
  items,
  isInMyList,
  isLiked,
  onPlay,
  onDetails,
  onToggleMyList,
  onToggleLike,
  onSurprise,
}: HeroBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const safeItems = items.slice(0, 5);
  const current = safeItems[activeIndex % Math.max(safeItems.length, 1)];

  useEffect(() => {
    if (safeItems.length <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % safeItems.length);
    }, 8500);
    return () => window.clearInterval(timer);
  }, [safeItems.length, paused]);

  const handlePosterMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: py * -12, y: px * 14 });
  };

  if (!current) {
    return (
      <section className="relative w-full min-h-[82vh] bg-[#070709] flex items-end overflow-hidden">
        <img
          src={FALLBACK_BACKDROPS[0]}
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-50 nf-ken-burns"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070709] via-[#070709]/65 to-[#070709]/35" />
        <div className="relative max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-12 pb-16 pt-32">
          <div className="h-5 w-28 bg-white/10 rounded animate-pulse mb-4" />
          <div className="h-14 w-96 max-w-full bg-white/12 rounded animate-pulse mb-4" />
          <div className="h-5 w-[500px] max-w-full bg-white/8 rounded animate-pulse mb-8" />
          <div className="flex gap-3">
            <div className="h-12 w-36 bg-white/15 rounded-lg animate-pulse" />
            <div className="h-12 w-32 bg-white/10 rounded-lg animate-pulse" />
          </div>
        </div>
      </section>
    );
  }

  const saved = isInMyList(current);
  const liked = isLiked(current);
  const hasRealBanner =
    Boolean(current.backdropUrl) &&
    current.kind === 'anime' &&
    current.backdropUrl !== current.posterUrl;
  const heroBg = hasRealBanner
    ? current.backdropUrl
    : current.posterUrl && current.source === 'imdb'
      ? current.posterUrl
      : FALLBACK_BACKDROPS[activeIndex % FALLBACK_BACKDROPS.length];

  const typeLabel =
    current.kind === 'movie' ? t.movieTag : current.kind === 'anime' ? t.animeTag : t.seriesTag;
  const views = formatDownloads(current.downloads, lang);

  const metaParts: string[] = [];
  if (current.year && current.year !== '—') metaParts.push(current.year);
  if (current.genres.length > 0) metaParts.push(current.genres.slice(0, 2).join(' · '));
  if (current.rating) metaParts.push(`★ ${current.rating.toFixed(1)}`);
  if (views) metaParts.push(views);

  return (
    <section
      className="relative w-full min-h-[82vh] lg:min-h-[88vh] flex items-end overflow-hidden bg-[#070709]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Ultra-HD backdrop with slow Ken Burns cinematic zoom */}
      <MediaImage
        key={`bg-${current.kind}-${current.id}`}
        src={heroBg}
        alt=""
        fallbackSrc={FALLBACK_BACKDROPS[activeIndex % FALLBACK_BACKDROPS.length]}
        eager
        className={`absolute inset-0 w-full h-full object-cover object-center nf-ken-burns ${
          current.source === 'imdb' ? 'blur-[14px] scale-110 opacity-55' : 'opacity-85'
        }`}
      />

      {/* Volumetric Accent Aura */}
      <div
        aria-hidden="true"
        className="nf-orb-orbit pointer-events-none absolute -top-20 w-[680px] h-[520px] rounded-full blur-[120px] opacity-30"
        style={{
          [lang === 'ar' ? 'left' : 'right']: '-8%',
          background: 'radial-gradient(circle, var(--nf-accent) 0%, transparent 68%)',
        }}
      />

      {/* Strong measured cinema scrims */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#070709] via-[#070709]/52 to-[#070709]/30"
      />
      <div
        aria-hidden="true"
        className={`absolute inset-0 ${
          lang === 'ar'
            ? 'bg-gradient-to-l from-[#070709]/95 via-[#070709]/58 to-transparent'
            : 'bg-gradient-to-r from-[#070709]/95 via-[#070709]/58 to-transparent'
        }`}
      />

      <div className="relative z-10 max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-12 pt-32 pb-16 lg:pb-20">
        <div key={`copy-${current.kind}-${current.id}`} className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
          <div className="lg:col-span-8 flex flex-col items-start">
            <div className="nf-fade-up inline-flex items-center gap-2.5 text-xs sm:text-sm font-bold text-accent mb-3 tracking-wide">
              <span className="inline-block w-6 h-[2px] rounded-full bg-accent" style={{ boxShadow: '0 0 10px var(--nf-accent-glow)' }} />
              <span>{typeLabel}</span>
            </div>

            <h1
              className="nf-fade-up nf-delay-1 text-[clamp(2.35rem,4.9vw,4.35rem)] font-extrabold leading-[1.06] text-white max-w-3xl mb-4"
              style={{ textShadow: '0 8px 34px rgba(0,0,0,0.65)' }}
            >
              {current.title}
            </h1>

            {metaParts.length > 0 && (
              <div className="nf-fade-up nf-delay-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#e5e5e5] tabular-nums mb-5">
                {metaParts.map((part, idx) => (
                  <span key={`${part}-${idx}`} className="inline-flex items-center gap-2.5">
                    {idx > 0 && <span aria-hidden="true" className="text-white/35">·</span>}
                    <span>{part}</span>
                  </span>
                ))}
              </div>
            )}

            <p className="nf-fade-up nf-delay-2 text-[15px] sm:text-base text-[#d4d4d8] leading-[1.75] max-w-2xl line-clamp-3 mb-8">
              {current.description}
            </p>

            <div className="nf-fade-up nf-delay-3 flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => onPlay(current)}
                className="nf-cta-luxe inline-flex items-center gap-2.5 px-6 sm:px-8 py-3.5 text-sm sm:text-[15px] font-bold text-white rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>{current.source === 'imdb' || (current.kind === 'anime' && current.trailerId) ? t.watchTrailer : t.playNow}</span>
              </button>

              <button
                type="button"
                onClick={() => onDetails(current)}
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm sm:text-[15px] font-semibold text-white bg-white/12 hover:bg-white/22 backdrop-blur-xl border border-white/16 hover:border-white/30 rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Info className="w-4 h-4" />
                <span>{t.moreInfo}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleMyList(current)}
                aria-label={saved ? t.inMyList : t.myList}
                title={saved ? t.inMyList : t.myList}
                className="inline-flex items-center justify-center w-12 h-12 text-white bg-black/45 hover:bg-black/75 backdrop-blur-md border border-white/15 hover:border-white/30 rounded-xl transition-all duration-200 cursor-pointer"
              >
                {saved ? <Check className="w-5 h-5 text-accent" /> : <Plus className="w-5 h-5" />}
              </button>

              <button
                type="button"
                onClick={() => onToggleLike(current)}
                aria-label={t.navLiked}
                title={t.navLiked}
                className="inline-flex items-center justify-center w-12 h-12 text-white bg-black/45 hover:bg-black/75 backdrop-blur-md border border-white/15 hover:border-white/30 rounded-xl transition-all duration-200 cursor-pointer"
              >
                <Heart className={`w-5 h-5 ${liked ? 'fill-current text-accent' : ''}`} />
              </button>

              <button
                type="button"
                onClick={onSurprise}
                className="inline-flex items-center gap-2 px-4 py-3.5 text-sm font-medium text-[#e5e5e5] hover:text-white bg-black/40 hover:bg-white/15 backdrop-blur-md border border-white/12 hover:border-white/25 rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="w-4 h-4" />
                <span className="hidden sm:inline">{t.surpriseMe}</span>
              </button>
            </div>
          </div>

          {/* 3D Interactive Floating Feature Poster */}
          <div className="hidden lg:flex lg:col-span-4 justify-end nf-fade-up nf-delay-2 relative">
            <div
              aria-hidden="true"
              className="absolute -inset-6 rounded-[36px] blur-3xl opacity-45 pointer-events-none"
              style={{ background: 'radial-gradient(circle, var(--nf-accent-glow) 0%, transparent 72%)' }}
            />
            <button
              type="button"
              onClick={() => onDetails(current)}
              onMouseMove={handlePosterMove}
              onMouseLeave={() => setTilt({ x: 0, y: 0 })}
              style={{
                transform: `perspective(1100px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
                transition: tilt.x === 0 && tilt.y === 0 ? 'transform 450ms cubic-bezier(0.16, 1, 0.3, 1)' : 'transform 80ms ease-out',
              }}
              className="group nf-card-luxe relative w-[248px] aspect-[2/3] rounded-2xl overflow-hidden shadow-[0_32px_70px_-15px_rgba(0,0,0,0.92)] border border-white/18 bg-[#121216] cursor-pointer"
              aria-label={current.title}
            >
              <MediaImage
                src={current.posterUrl}
                alt={current.title}
                eager
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </button>
          </div>
        </div>

        {/* Animated live slide progress bars */}
        {safeItems.length > 1 && (
          <div className="flex items-center gap-2 mt-10" role="tablist">
            {safeItems.map((slide, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={`${slide.kind}-${slide.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={slide.title}
                  onClick={() => setActiveIndex(idx)}
                  className={`relative h-1.5 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                    active ? 'w-14 bg-white/25' : 'w-5 bg-white/25 hover:bg-white/45'
                  }`}
                >
                  {active && (
                    <span
                      key={`bar-${activeIndex}-${paused ? 'p' : 'r'}`}
                      className="nf-hero-progress absolute inset-0 bg-accent rounded-full"
                      style={{
                        animationPlayState: paused ? 'paused' : 'running',
                        boxShadow: '0 0 10px var(--nf-accent-glow)',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
