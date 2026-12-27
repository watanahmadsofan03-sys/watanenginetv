import { useEffect, useMemo, useState, type CSSProperties, type MouseEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cloud,
  Film,
  Globe,
  Loader2,
  Palette,
  Play,
  Server,
  Star,
} from 'lucide-react';
import type { AppLang, MediaItem } from '../types';
import { MediaImage } from './MediaImage';

const FALLBACK_WALL = [
  '/src/assets/images/hero_cinema_backdrop_1798048377985.jpg',
  '/src/assets/images/scifi_cosmos_banner_1798048379745.jpg',
  '/src/assets/images/noir_cinema_banner_1798048380506.jpg',
  '/src/assets/images/classic_poster_fallback_1798048379758.jpg',
];

function GoogleIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#ffffff"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#ffffff"
        fillOpacity="0.92"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#ffffff"
        fillOpacity="0.86"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#ffffff"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

interface WelcomePageProps {
  lang: AppLang;
  previewItems: MediaItem[];
  signingIn: boolean;
  authError: string | null;
  onGoogleSignIn: () => void;
  onOpenSignIn: () => void;
  onContinueAsGuest: () => void;
  onChangeLang: (lang: AppLang) => void;
}

function buildFallbackItems(): MediaItem[] {
  return FALLBACK_WALL.map((url, idx) => ({
    id: `fallback-${idx}`,
    title: idx === 0 ? 'Cinema Night' : idx === 1 ? 'Cosmic Horizon' : idx === 2 ? 'Midnight Noir' : 'Classic Reel',
    description: '',
    kind: 'movie',
    year: '2026',
    rating: 8.4,
    genres: [],
    posterUrl: url,
    backdropUrl: url,
    source: 'archive',
  }));
}

function ensureMinimum(items: MediaItem[], minCount: number): MediaItem[] {
  const base = items.length > 0 ? items : buildFallbackItems();
  const out: MediaItem[] = [];
  while (out.length < minCount) {
    out.push(...base);
  }
  return out.slice(0, Math.max(minCount, base.length));
}

export function WelcomePage({
  lang,
  previewItems,
  signingIn,
  authError,
  onGoogleSignIn,
  onOpenSignIn,
  onContinueAsGuest,
  onChangeLang,
}: WelcomePageProps) {
  const [hoveredPreview, setHoveredPreview] = useState(0);
  const [stagePaused, setStagePaused] = useState(false);
  const [spotlight, setSpotlight] = useState({ x: 50, y: 38 });
  const [stageTilt, setStageTilt] = useState({ x: 0, y: 0 });
  const isAr = lang === 'ar';

  const showcaseItems = useMemo(
    () => (previewItems.length > 0 ? previewItems.slice(0, 4) : buildFallbackItems()),
    [previewItems]
  );

  // Split preview items into distinct continuous cinema reels
  const { heroRow1, heroRow2, heroRow3, stripRow1, stripRow2 } = useMemo(() => {
    const pool = ensureMinimum(previewItems, 18);
    const sliceCycle = (start: number, count: number) => {
      const list: MediaItem[] = [];
      for (let i = 0; i < count; i++) {
        list.push(pool[(start + i) % pool.length]);
      }
      return list;
    };

    const r1 = sliceCycle(0, 12);
    const r2 = sliceCycle(6, 12);
    const r3 = sliceCycle(12, 12);
    const s1 = sliceCycle(0, Math.min(16, Math.max(12, previewItems.length)));
    const s2 = sliceCycle(Math.floor(pool.length / 2), Math.min(16, Math.max(12, previewItems.length)));

    return { heroRow1: r1, heroRow2: r2, heroRow3: r3, stripRow1: s1, stripRow2: s2 };
  }, [previewItems]);

  // Smooth auto-rotation for the hero showcase card
  useEffect(() => {
    if (stagePaused || showcaseItems.length <= 1) return;
    const timer = window.setInterval(() => {
      setHoveredPreview((prev) => (prev + 1) % showcaseItems.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [stagePaused, showcaseItems.length]);

  const handleHeroMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setSpotlight({ x, y });
  };

  const handleStageMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setStageTilt({ x: py * -8, y: px * 10 });
  };

  const copy = isAr
    ? {
        kicker: 'أفلام · مسلسلات · أنمي',
        h1a: 'أفلامك.',
        h1b: 'مسلسلاتك.',
        h1c: 'شاشتك الخاصة.',
        subtitle:
          'منصة سينمائية فاخرة تجمع الأفلام العالمية والمسلسلات العربية والأنمي في مشغل واحد مع مزامنة حسابك عبر جوجل.',
        googleBtn: 'المتابعة بحساب جوجل',
        signingIn: 'جاري تسجيل الدخول...',
        explore: 'استكشف المزايا',
        guest: 'الدخول وتصفح المكتبة كضيف',
        signInNav: 'تسجيل الدخول',
        devices: 'هاتف · تابلت · حاسوب · تلفاز ذكي',
        reelKicker: 'بانوراما المكتبة الحية',
        reelTitle: 'أعمال عالمية وعربية تتحرك أمامك الآن.',
        reelHint: 'مرّر المؤشر للإيقاف المؤقت أو اضغط للدخول',
        featKicker: 'تصميم استثنائي',
        featTitle: 'كل ما تحبه في مركز سينمائي واحد.',
        f1Title: 'مشغل متعدد السيرفرات',
        f1Desc: 'بث مباشر بجودة HD للأفلام المفتوحة مع التبديل السلس لمشغل الأرشيف البديل والعروض الرسمية عالية الدقة.',
        f2Title: 'مزامنة سحابية بحساب جوجل',
        f2Desc: 'سجّل دخولك مرة واحدة لتبقى قائمتك والمفضلة ونقطة التوقف في المشاهدة محفوظة على جميع أجهزتك.',
        f3Title: 'أفلام ومسلسلات وأنمي',
        f3Desc: 'مكتبة متجددة باستمرار تغطي السينما العالمية والمسلسلات العربية والأنمي عبر واجهات مفتوحة ومجانية.',
        f4Title: 'العربية والإنجليزية',
        f4Desc: 'تحويل فوري بين الواجهة العربية الكاملة (RTL) والإنجليزية (LTR) بخطوط Cairo وPlus Jakarta Sans.',
        f5Title: '4 ألوان سينمائية',
        f5Desc: 'خصّص أجواء منصتك بين الأحمر السينمائي، البنفسجي، الأزرق السماوي، أو الذهبي الكهرماني.',
        ctaTitle: 'جاهز لبدء المشاهدة؟',
        ctaDesc: 'سجّل دخولك بحساب جوجل خلال ثوانٍ واستمتع بتجربة سينمائية متكاملة.',
        liveLabel: 'بث مباشر HD',
        syncLabel: 'مزامنة جوجل',
        stat1Val: '+10K',
        stat1Label: 'عمل وفيلم ومسلسل',
        stat2Val: 'HD / 4K',
        stat2Label: 'جودة عرض فائقة',
        stat3Val: '4',
        stat3Label: 'ثيمات سينمائية',
        footerNote: 'منصة WATAN TV السينمائية · بث مفتوح ومجاني بالكامل',
      }
    : {
        kicker: 'Movies · Series · Anime',
        h1a: 'Your movies.',
        h1b: 'Your shows.',
        h1c: 'Your screen.',
        subtitle:
          'Stream global cinema, Arabic series, and trending anime in one luxury cinema hub with instant Google sign-in and cloud sync.',
        googleBtn: 'Continue with Google',
        signingIn: 'Signing in...',
        explore: 'Explore Features',
        guest: 'Preview catalog as guest',
        signInNav: 'Sign In',
        devices: 'Mobile · Tablet · Desktop · Smart TV',
        reelKicker: 'Live Catalog Panorama',
        reelTitle: 'Global & Arabic hits streaming beneath your screen.',
        reelHint: 'Hover to pause · Click any poster to enter',
        featKicker: 'Built Different',
        featTitle: 'Everything in one cinema hub.',
        f1Title: 'Multi-Server Cinema Engine',
        f1Desc: 'Direct HD playback for free public-domain movies with instant fallback to Archive Embed and official trailers.',
        f2Title: 'Google Cloud Sync',
        f2Desc: 'Sign in with Google once and keep your Watchlist, Liked titles, and playback progress synced across devices.',
        f3Title: 'Movies, Series & Anime',
        f3Desc: 'Always-fresh catalog spanning global live-action cinema, Arabic series, and anime via free open APIs.',
        f4Title: 'Arabic & English',
        f4Desc: 'Seamless instant switching between full RTL Arabic and LTR English with Cairo and Plus Jakarta Sans typography.',
        f5Title: '4 Cinema Accent Themes',
        f5Desc: 'Customize your theater with Crimson Red, Violet, Sky Blue, or Amber Gold.',
        ctaTitle: 'Ready to start watching?',
        ctaDesc: 'Sign in with Google in seconds and step into your personal cinema.',
        liveLabel: 'Direct HD Stream',
        syncLabel: 'Google Synced',
        stat1Val: '10K+',
        stat1Label: 'Movies & Series',
        stat2Val: 'HD / 4K',
        stat2Label: 'Cinema Playback',
        stat3Val: '4',
        stat3Label: 'Signature Themes',
        footerNote: 'WATAN TV Cinema Experience · Powered by free open APIs',
      };

  const heroPreview = showcaseItems[hoveredPreview] || showcaseItems[0];
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const marqueeItems = isAr
    ? ['أفلام عالمية واقعية', 'مسلسلات عربية كاملة', 'سينما بدقة HD و 4K', 'أنمي متجدد', 'مزامنة سحابية مع جوجل', '4 ثيمات سينمائية']
    : ['Global Live-Action', 'Arabic Series', 'Ultra-HD 1080p & 4K', 'Trending Anime', 'Google Cloud Sync', '4 Cinema Themes'];

  const renderHeroBgRow = (items: MediaItem[], directionClass: string, durationSec: number, rowKey: string) => (
    <div
      className={`${directionClass} gap-3.5 sm:gap-4`}
      style={{ '--reel-duration': `${durationSec}s` } as CSSProperties}
    >
      {[...items, ...items].map((item, idx) => (
        <div
          key={`${rowKey}-${item.id}-${idx}`}
          className="w-[120px] sm:w-[152px] lg:w-[172px] shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-[#111116] border border-white/10 shadow-[0_18px_40px_rgba(0,0,0,0.65)]"
        >
          <MediaImage
            src={item.posterUrl}
            alt=""
            fallbackSrc={FALLBACK_WALL[idx % FALLBACK_WALL.length]}
            className="w-full h-full object-cover"
          />
        </div>
      ))}
    </div>
  );

  const renderShowcaseRow = (items: MediaItem[], directionClass: string, durationSec: number, rowKey: string) => (
    <div
      className={`${directionClass} gap-4 sm:gap-5 px-2`}
      style={{ '--reel-duration': `${durationSec}s` } as CSSProperties}
    >
      {[...items, ...items].map((item, idx) => (
        <button
          key={`${rowKey}-${item.id}-${idx}`}
          type="button"
          onClick={onOpenSignIn}
          className="group relative w-[148px] sm:w-[186px] lg:w-[206px] shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-[#111116] border border-white/12 hover:border-accent shadow-[0_20px_48px_-14px_rgba(0,0,0,0.9)] transition-all duration-300 hover:-translate-y-2 hover:scale-[1.03] cursor-pointer text-start focus-visible:outline-2 focus-visible:outline-accent"
        >
          <MediaImage
            src={item.posterUrl}
            alt={item.title}
            fallbackSrc={FALLBACK_WALL[idx % FALLBACK_WALL.length]}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 scale-90 group-hover:scale-100">
            <span
              className="w-12 h-12 rounded-full bg-accent text-white flex items-center justify-center shadow-2xl"
              style={{ boxShadow: '0 0 28px var(--nf-accent-glow)' }}
            >
              <Play className="w-5 h-5 fill-current" />
            </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 p-3.5 translate-y-1 group-hover:translate-y-0 transition-transform duration-300">
            <p className="text-xs sm:text-sm font-bold text-white truncate leading-snug">
              {item.title}
            </p>
            <p className="mt-0.5 text-[11px] text-white/70 flex items-center gap-1.5 tabular-nums">
              <span>{item.year || '—'}</span>
              {item.rating ? (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-400">
                    <Star className="w-3 h-3 fill-current" />
                    {item.rating.toFixed(1)}
                  </span>
                </>
              ) : null}
            </p>
          </div>
        </button>
      ))}
    </div>
  );

  return (
    <div style={{ backgroundColor: '#070709' }} className="min-h-screen text-white overflow-x-hidden relative">
      {/* Subtle 35mm Cinema Film Grain */}
      <div aria-hidden="true" className="nf-film-grain" />

      {/* Top Floating Luxury Header */}
      <header className="fixed top-0 inset-x-0 z-40 px-4 sm:px-8 pt-4">
        <div className="max-w-6xl mx-auto h-14 sm:h-16 px-5 rounded-2xl bg-[#070709]/72 backdrop-blur-2xl border border-white/12 shadow-[0_12px_40px_rgba(0,0,0,0.55)] flex items-center justify-between gap-4">
          <span
            className="font-sans text-xl sm:text-2xl font-extrabold tracking-tight text-accent uppercase select-none"
            style={{ textShadow: '0 0 24px var(--nf-accent-glow)' }}
          >
            WATAN TV
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onChangeLang(isAr ? 'en' : 'ar')}
              className="px-3.5 py-1.5 text-xs font-semibold text-[#e5e5e5] bg-white/8 hover:bg-white/16 border border-white/12 rounded-lg transition-all cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'EN' : 'العربية'}
            </button>

            <button
              type="button"
              onClick={onOpenSignIn}
              className="nf-cta-luxe px-4 py-2 text-xs sm:text-sm font-semibold text-white rounded-lg cursor-pointer whitespace-nowrap"
            >
              {copy.signInNav}
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION WITH 3D CONTINUOUSLY MOVING CINEMA POSTER WALL */}
      <section
        onMouseMove={handleHeroMove}
        className="relative overflow-hidden pt-32 pb-20 sm:pt-40 sm:pb-24 px-5 min-h-[92vh] flex items-center"
      >
        {/* 3D Tilted Infinite Horizontal Moving Poster Wall */}
        <div
          aria-hidden="true"
          dir="ltr"
          className="pointer-events-none absolute inset-0 overflow-hidden nf-vertical-mask"
        >
          <div className="nf-hero-wall-tilt absolute inset-x-[-14%] top-[-8%] bottom-[-8%] flex flex-col justify-center gap-4 sm:gap-5 opacity-[0.38]">
            {renderHeroBgRow(heroRow1, 'nf-reel-left', 54, 'hero-r1')}
            {renderHeroBgRow(heroRow2, 'nf-reel-right', 66, 'hero-r2')}
            {renderHeroBgRow(heroRow3, 'nf-reel-left', 58, 'hero-r3')}
          </div>

          {/* Cinematic Obsidian Vignette & Gradient Veil for Razor-Sharp Legibility */}
          <div
            className="absolute inset-0"
            style={{
              background: isAr
                ? 'radial-gradient(ellipse 75% 75% at 72% 48%, rgba(7,7,9,0.72) 0%, rgba(7,7,9,0.52) 52%, rgba(7,7,9,0.88) 100%)'
                : 'radial-gradient(ellipse 75% 75% at 28% 48%, rgba(7,7,9,0.72) 0%, rgba(7,7,9,0.52) 52%, rgba(7,7,9,0.88) 100%)',
            }}
          />
          <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#070709] via-[#070709]/60 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#070709] via-[#070709]/75 to-transparent" />
        </div>

        {/* Interactive Pointer-Tracking Radial Spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            background: `radial-gradient(620px circle at ${spotlight.x}% ${spotlight.y}%, rgba(var(--nf-accent-rgb), 0.24), transparent 62%)`,
          }}
        />

        {/* Volumetric Breathing Cinema Aura */}
        <div
          aria-hidden="true"
          className="nf-glow-pulse pointer-events-none absolute inset-0"
          style={{
            background: isAr
              ? 'radial-gradient(ellipse at 75% 40%, rgba(var(--nf-accent-rgb), 0.26) 0%, transparent 62%)'
              : 'radial-gradient(ellipse at 25% 40%, rgba(var(--nf-accent-rgb), 0.26) 0%, transparent 62%)',
          }}
        />

        {/* Orbiting secondary ambient orb */}
        <div
          aria-hidden="true"
          className="nf-orb-orbit pointer-events-none absolute bottom-0 left-1/3 w-[520px] h-[360px] rounded-full blur-[120px] opacity-22"
          style={{ background: 'radial-gradient(circle, #6366f1 0%, transparent 70%)' }}
        />

        {/* 2-Column Split Hero */}
        <div className="relative z-10 w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Copy Column */}
          <div className={`lg:col-span-6 text-center ${isAr ? 'lg:text-right' : 'lg:text-left'}`}>
            <div className="nf-fade-up inline-flex items-center gap-2.5 text-[11px] font-bold tracking-[0.16em] text-accent mb-6">
              <span
                className="inline-block w-6 h-[2px] bg-accent rounded-full"
                style={{ boxShadow: '0 0 12px var(--nf-accent-glow)' }}
              />
              <span>{copy.kicker}</span>
            </div>

            <h1
              className="nf-fade-up nf-delay-1 text-4xl sm:text-6xl xl:text-[70px] font-extrabold text-white drop-shadow-[0_12px_32px_rgba(0,0,0,0.85)]"
              style={{ letterSpacing: '-0.04em', lineHeight: 1.06 }}
            >
              {copy.h1a}
              <br />
              {copy.h1b}
              <br />
              <span
                className="text-accent"
                style={{ textShadow: '0 0 38px var(--nf-accent-glow)' }}
              >
                {copy.h1c}
              </span>
            </h1>

            <p className="nf-fade-up nf-delay-2 mt-6 text-base sm:text-lg text-[#d4d4dc] max-w-lg mx-auto lg:mx-0 leading-relaxed drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)]">
              {copy.subtitle}
            </p>

            {/* Primary CTA Buttons */}
            <div className="nf-fade-up nf-delay-3 mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-3">
              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={signingIn}
                className="nf-cta-luxe inline-flex items-center justify-center gap-3 min-h-[54px] px-7 py-3 rounded-xl font-semibold text-sm sm:text-base text-white cursor-pointer disabled:opacity-70 whitespace-nowrap"
              >
                {signingIn ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <GoogleIcon className="w-5 h-5" />
                )}
                <span>{signingIn ? copy.signingIn : copy.googleBtn}</span>
                {!signingIn && <ArrowIcon className="w-4 h-4" />}
              </button>

              <a
                href="#features"
                className="inline-flex items-center gap-2 min-h-[54px] px-6 py-3 rounded-xl font-semibold text-sm sm:text-base text-white border border-white/18 backdrop-blur-xl transition hover:-translate-y-0.5 hover:border-white/38 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(12,12,16,0.62)' }}
              >
                {copy.explore}
              </a>
            </div>

            {authError && (
              <div className="mt-4 rounded-xl border border-red-500/35 bg-red-950/55 backdrop-blur-md px-4 py-3 text-xs sm:text-sm text-red-100 max-w-lg mx-auto lg:mx-0">
                <p className="leading-relaxed">{authError}</p>
                {typeof window !== 'undefined' && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-2 font-semibold text-white underline underline-offset-4 hover:text-red-200"
                  >
                    {isAr ? 'فتح الموقع في تبويب مستقل لتسجيل الدخول' : 'Open app in a new tab to sign in'}
                  </a>
                )}
              </div>
            )}

            <div className="nf-fade-up nf-delay-4 mt-6 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 sm:gap-5 text-xs">
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="text-[#e4e4e7] hover:text-white underline underline-offset-4 decoration-white/35 hover:decoration-white/80 transition-colors cursor-pointer"
              >
                {copy.guest}
              </button>
              <span aria-hidden="true" className="hidden sm:inline text-white/25">·</span>
              <span className="text-[#b4b4be]">{copy.devices}</span>
            </div>

            {/* Minimal Unboxed Luxury Metrics */}
            <div className="nf-fade-up nf-delay-4 mt-10 pt-6 border-t border-white/12 flex flex-wrap items-center justify-center lg:justify-start gap-8">
              <div>
                <p className="text-xl sm:text-2xl font-extrabold text-white tabular-nums tracking-tight">{copy.stat1Val}</p>
                <p className="text-[11px] text-[#a1a1aa] mt-0.5">{copy.stat1Label}</p>
              </div>
              <div className="w-px h-8 bg-white/12" aria-hidden="true" />
              <div>
                <p className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">{copy.stat2Val}</p>
                <p className="text-[11px] text-[#a1a1aa] mt-0.5">{copy.stat2Label}</p>
              </div>
              <div className="w-px h-8 bg-white/12" aria-hidden="true" />
              <div>
                <p className="text-xl sm:text-2xl font-extrabold text-accent tabular-nums tracking-tight">{copy.stat3Val}</p>
                <p className="text-[11px] text-[#a1a1aa] mt-0.5">{copy.stat3Label}</p>
              </div>
            </div>
          </div>

          {/* Animated 3D-Tilting Luxury Cinema Preview Column */}
          <div
            className="lg:col-span-6 nf-fade-up nf-delay-2 relative"
            onMouseEnter={() => setStagePaused(true)}
            onMouseLeave={() => {
              setStagePaused(false);
              setStageTilt({ x: 0, y: 0 });
            }}
          >
            {/* Soft aura behind preview frame */}
            <div
              aria-hidden="true"
              className="nf-glow-pulse absolute -inset-10 rounded-[44px] blur-3xl opacity-55 pointer-events-none"
              style={{
                background: 'radial-gradient(circle at 50% 45%, var(--nf-accent-glow), transparent 70%)',
              }}
            />

            <div
              onMouseMove={handleStageMove}
              style={{
                transform: `perspective(1200px) rotateX(${stageTilt.x}deg) rotateY(${stageTilt.y}deg)`,
                transition:
                  stageTilt.x === 0 && stageTilt.y === 0
                    ? 'transform 520ms cubic-bezier(0.16, 1, 0.3, 1)'
                    : 'transform 80ms ease-out',
              }}
              className="relative rounded-[26px] border border-white/18 bg-[#0b0b10]/94 shadow-[0_40px_100px_-14px_rgba(0,0,0,0.95)] overflow-hidden backdrop-blur-2xl"
            >
              {/* Mock app top chrome */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/45">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                </div>
                <span className="text-[11px] font-extrabold tracking-[0.2em] text-white/80 uppercase">
                  WATAN TV
                </span>
                <span className="w-10" />
              </div>

              {/* Inner Featured Stage */}
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#121216]">
                <MediaImage
                  key={heroPreview?.id || 'fallback-stage'}
                  src={heroPreview?.backdropUrl || heroPreview?.posterUrl || FALLBACK_WALL[0]}
                  alt={heroPreview?.title || 'WATAN TV'}
                  fallbackSrc={FALLBACK_WALL[0]}
                  eager
                  className="w-full h-full object-cover nf-ken-burns"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b10] via-[#0b0b10]/30 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 flex items-end justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-accent tracking-[0.14em] mb-1 uppercase">
                      {heroPreview?.kind === 'anime' ? 'ANIME' : heroPreview?.kind === 'series' ? 'SERIES' : 'MOVIE'}
                      {heroPreview?.year ? ` · ${heroPreview.year}` : ''}
                      {heroPreview?.rating ? ` · ★ ${heroPreview.rating.toFixed(1)}` : ''}
                    </p>
                    <p className="text-lg sm:text-xl font-extrabold text-white truncate">
                      {heroPreview?.title || 'WATAN TV Cinema'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    aria-label={copy.googleBtn}
                    className="nf-cta-luxe w-11 h-11 rounded-full text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-current" />
                  </button>
                </div>

                {/* Live stage auto-advance hairline */}
                <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10 overflow-hidden">
                  {!stagePaused && (
                    <div
                      key={`stage-prog-${hoveredPreview}`}
                      className="h-full w-full bg-accent nf-stage-progress"
                      style={{ boxShadow: '0 0 12px var(--nf-accent-glow)' }}
                    />
                  )}
                </div>
              </div>

              {/* Mini Poster Row inside preview */}
              <div className="p-4 grid grid-cols-4 gap-2.5 bg-[#0b0b10]">
                {showcaseItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setHoveredPreview(idx)}
                    onClick={() => setHoveredPreview(idx)}
                    className={`aspect-[2/3] rounded-xl overflow-hidden border transition-all duration-300 cursor-pointer ${
                      hoveredPreview === idx
                        ? 'border-accent scale-[1.04] shadow-[0_0_20px_-4px_var(--nf-accent-glow)]'
                        : 'border-white/10 opacity-65 hover:opacity-100'
                    }`}
                  >
                    <MediaImage
                      src={item.posterUrl}
                      alt={item.title}
                      fallbackSrc={FALLBACK_WALL[idx % FALLBACK_WALL.length]}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Subtle Floating Glass Chips */}
            <div
              className={`hidden sm:flex nf-float-slow absolute -top-5 items-center gap-2 px-3.5 py-2 rounded-xl bg-[#101016]/90 backdrop-blur-xl border border-white/15 shadow-2xl ${
                isAr ? '-left-4' : '-right-4'
              }`}
            >
              <Server className="w-4 h-4 text-accent" />
              <span className="text-xs font-semibold text-white whitespace-nowrap">{copy.liveLabel}</span>
            </div>

            <div
              className={`hidden sm:flex nf-float-reverse absolute -bottom-5 items-center gap-2 px-3.5 py-2 rounded-xl bg-[#101016]/90 backdrop-blur-xl border border-white/15 shadow-2xl ${
                isAr ? '-right-4' : '-left-4'
              }`}
            >
              <Cloud className="w-4 h-4 text-[#0ea5e9]" />
              <span className="text-xs font-semibold text-white whitespace-nowrap">{copy.syncLabel}</span>
            </div>
          </div>
        </div>
      </section>

      {/* VIBRANT INTERACTIVE DOUBLE-ROW MOVING MOVIE POSTERS GALLERY */}
      <section className="relative py-12 sm:py-16 overflow-hidden">
        {/* Ambient Accent Glow Underneath Moving Posters */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[380px] blur-[120px] opacity-25"
          style={{
            background: 'radial-gradient(ellipse 65% 60% at 50% 50%, var(--nf-accent-glow), transparent 75%)',
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto px-5 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-accent mb-2">
              <span
                className="inline-block w-6 h-[2px] rounded-full bg-accent"
                style={{ boxShadow: '0 0 10px var(--nf-accent-glow)' }}
              />
              <span>{copy.reelKicker}</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              {copy.reelTitle}
            </h2>
          </div>
          <p className="text-xs text-[#a1a1aa]">{copy.reelHint}</p>
        </div>

        {/* Seamless Edge-Masked Dual Moving Cinema Strips */}
        <div dir="ltr" className="nf-reel-shell nf-edge-mask relative z-10 space-y-5 sm:space-y-6">
          <div className="overflow-hidden py-2">
            {renderShowcaseRow(stripRow1, 'nf-reel-left', 48, 'strip-r1')}
          </div>
          <div className="overflow-hidden py-2">
            {renderShowcaseRow(stripRow2, 'nf-reel-right', 56, 'strip-r2')}
          </div>
        </div>
      </section>

      {/* Luxury Animated Typography Marquee Divider */}
      <div
        aria-hidden="true"
        className="relative border-y border-white/8 bg-[#0b0b0f]/75 py-4 mt-6 mb-20 overflow-hidden"
      >
        <div className="nf-marquee-track flex items-center gap-10 whitespace-nowrap" dir="ltr">
          {[...marqueeItems, ...marqueeItems, ...marqueeItems, ...marqueeItems].map((label, idx) => (
            <span
              key={`${label}-${idx}`}
              className="inline-flex items-center gap-10 text-xs sm:text-sm font-semibold text-[#a1a1aa] tracking-wide"
            >
              <span>{label}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-accent opacity-80" />
            </span>
          ))}
        </div>
      </div>

      {/* BENTO FEATURES SECTION */}
      <section id="features" className="relative max-w-6xl mx-auto px-5 pb-24">
        <div className={`mb-9 text-center ${isAr ? 'lg:text-right' : 'lg:text-left'}`}>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-accent mb-2">
            <span className="inline-block w-6 h-[2px] rounded-full bg-accent" style={{ boxShadow: '0 0 10px var(--nf-accent-glow)' }} />
            <span>{copy.featKicker}</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            {copy.featTitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Card 1: Dominant Wide Feature */}
          <div
            className="md:col-span-7 nf-bento-glass rounded-[24px] p-7 flex flex-col justify-between min-h-[220px]"
            style={{ background: 'linear-gradient(135deg, rgba(var(--nf-accent-rgb), 0.18) 0%, rgba(16,16,21,0.96) 65%)' }}
          >
            <div className="w-11 h-11 rounded-xl bg-white/8 border border-white/15 flex items-center justify-center text-accent shadow-lg">
              <Server className="w-5 h-5" />
            </div>
            <div className="mt-8">
              <h3 className="text-2xl font-extrabold text-white mb-2">{copy.f1Title}</h3>
              <p className="text-sm text-[#aaa8b1] max-w-lg leading-relaxed">{copy.f1Desc}</p>
            </div>
          </div>

          {/* Card 2: Google Sync */}
          <div className="md:col-span-5 nf-bento-glass rounded-[24px] p-7 flex flex-col justify-between min-h-[220px]">
            <div className="w-11 h-11 rounded-xl bg-white/8 border border-white/12 flex items-center justify-center text-white">
              <Cloud className="w-5 h-5" />
            </div>
            <div className="mt-8">
              <h3 className="text-xl font-extrabold text-white mb-2">{copy.f2Title}</h3>
              <p className="text-sm text-[#aaa8b1] leading-relaxed">{copy.f2Desc}</p>
            </div>
          </div>

          {/* Row of 3 Equal Bento Cards */}
          <div className="md:col-span-4 nf-bento-glass rounded-[24px] p-6 flex flex-col justify-between">
            <Film className="w-5 h-5 text-accent mb-5" />
            <div>
              <h3 className="text-lg font-bold text-white mb-1.5">{copy.f3Title}</h3>
              <p className="text-sm text-[#aaa8b1] leading-relaxed">{copy.f3Desc}</p>
            </div>
          </div>

          <div className="md:col-span-4 nf-bento-glass rounded-[24px] p-6 flex flex-col justify-between">
            <Globe className="w-5 h-5 text-[#0ea5e9] mb-5" />
            <div>
              <h3 className="text-lg font-bold text-white mb-1.5">{copy.f4Title}</h3>
              <p className="text-sm text-[#aaa8b1] leading-relaxed">{copy.f4Desc}</p>
            </div>
          </div>

          <div className="md:col-span-4 nf-bento-glass rounded-[24px] p-6 flex flex-col justify-between">
            <Palette className="w-5 h-5 text-[#f59e0b] mb-5" />
            <div>
              <h3 className="text-lg font-bold text-white mb-1.5">{copy.f5Title}</h3>
              <p className="text-sm text-[#aaa8b1] leading-relaxed">{copy.f5Desc}</p>
            </div>
          </div>
        </div>
      </section>

      {/* BOTTOM CTA */}
      <section className="max-w-6xl mx-auto px-5 pb-24">
        <div
          className="nf-bento-glass rounded-[28px] p-8 sm:p-14 text-center relative overflow-hidden"
          style={{
            background: 'radial-gradient(ellipse at top, rgba(var(--nf-accent-rgb), 0.24), #0e0e13 68%)',
          }}
        >
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-3">{copy.ctaTitle}</h2>
          <p className="text-sm sm:text-base text-[#aaa8b1] max-w-lg mx-auto mb-8">{copy.ctaDesc}</p>
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={signingIn}
            className="nf-cta-luxe inline-flex items-center gap-3 min-h-[54px] px-8 py-3 rounded-xl font-semibold text-sm sm:text-base text-white cursor-pointer"
          >
            {signingIn ? <Loader2 className="w-5 h-5 animate-spin" /> : <GoogleIcon className="w-5 h-5" />}
            <span>{signingIn ? copy.signingIn : copy.googleBtn}</span>
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/8 py-8 px-5 text-center text-xs text-[#8e8b95]">
        {copy.footerNote}
      </footer>
    </div>
  );
}
