import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cloud,
  Film,
  Globe,
  Languages,
  Loader2,
  Palette,
  Play,
  Plus,
  Server,
  Star,
  X,
} from 'lucide-react';
import type { AppLang, MediaItem } from '../types';
import { MediaImage } from './MediaImage';
import { WatanLogo } from './WatanLogo';

const FALLBACK_WALL = [
  '/src/assets/images/hero_cinema_backdrop_1798048377985.jpg',
  '/src/assets/images/scifi_cosmos_banner_1798048379745.jpg',
  '/src/assets/images/noir_cinema_banner_1798048380506.jpg',
  '/src/assets/images/classic_poster_fallback_1798048379758.jpg',
];

interface WelcomePageProps {
  lang: AppLang;
  previewItems: MediaItem[];
  signingIn: boolean;
  authError: string | null;
  onDismissError?: () => void;
  onGoogleSignIn: () => void;
  onGoogleRedirectSignIn?: () => void;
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
    rating: 7.8,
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
  onDismissError,
  onGoogleSignIn,
  onGoogleRedirectSignIn,
  onOpenSignIn,
  onContinueAsGuest,
  onChangeLang,
}: WelcomePageProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [stagePaused, setStagePaused] = useState(false);
  const isAr = lang === 'ar';

  const showcaseItems = useMemo(
    () => (previewItems.length > 0 ? previewItems.slice(0, 4) : buildFallbackItems()),
    [previewItems]
  );

  // Split preview items into continuously scrolling cinema walls
  const { heroRow1, heroRow2, heroRow3, stripRow1, stripRow2 } = useMemo(() => {
    const pool = ensureMinimum(previewItems, 18);
    const sliceCycle = (start: number, count: number) => {
      const list: MediaItem[] = [];
      for (let i = 0; i < count; i++) {
        list.push(pool[(start + i) % pool.length]);
      }
      return list;
    };
    return {
      heroRow1: sliceCycle(0, 12),
      heroRow2: sliceCycle(6, 12),
      heroRow3: sliceCycle(12, 12),
      stripRow1: sliceCycle(0, Math.min(16, Math.max(12, previewItems.length))),
      stripRow2: sliceCycle(Math.floor(pool.length / 2), Math.min(16, Math.max(12, previewItems.length))),
    };
  }, [previewItems]);

  useEffect(() => {
    if (stagePaused || showcaseItems.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % showcaseItems.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [stagePaused, showcaseItems.length]);

  const copy = isAr
    ? {
        navHome: 'الرئيسية',
        navFeatures: 'المزايا',
        navAccount: 'الحساب',
        signInNav: 'تسجيل الدخول',
        kicker: 'أفلام · مسلسلات · أنمي',
        h1a: 'أفلامك.',
        h1b: 'مسلسلاتك.',
        h1c: 'شاشتك الخاصة.',
        subtitle:
          'شاهد الأفلام ومواسم المسلسلات الكاملة والأنمي في مشغل سينمائي واحد مع ترجمة عربية وإنجليزية ومزامنة سحابية فورية.',
        googleBtn: 'المتابعة بحساب جوجل',
        signingIn: 'جاري تسجيل الدخول...',
        explore: 'استكشف المزايا',
        guest: 'تصفح المكتبة كضيف',
        devices: 'هاتف · تابلت · حاسوب · تلفاز ذكي',
        playerTag: 'WATAN PLAYER',
        qualityTag: '4K HD',
        playNow: 'شاهد الآن',
        myList: 'قائمتي',
        chipServers: '25+ سيرفر مباشر',
        chipSubtitles: 'ترجمة AR / EN',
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
        footerNote: 'منصة WATAN TV السينمائية · بث مفتوح ومجاني بالكامل',
      }
    : {
        navHome: 'Home',
        navFeatures: 'Features',
        navAccount: 'Account',
        signInNav: 'Sign In',
        kicker: 'MOVIES · SERIES · ANIME',
        h1a: 'Your movies.',
        h1b: 'Your shows.',
        h1c: 'Your screen.',
        subtitle:
          'Stream movies, full series seasons, and anime in one unified cinema player with Arabic & English subtitles and cloud sync.',
        googleBtn: 'Continue with Google',
        signingIn: 'Signing in...',
        explore: 'Explore Features',
        guest: 'Browse as guest',
        devices: 'Mobile · Tablet · Desktop · Smart TV',
        playerTag: 'WATAN PLAYER',
        qualityTag: '4K HD',
        playNow: 'Play Now',
        myList: 'My List',
        chipServers: '25+ Servers Live',
        chipSubtitles: 'AR / EN Subtitles',
        reelKicker: 'Live Catalog Panorama',
        reelTitle: 'Global & Arabic hits moving beneath your screen.',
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
        footerNote: 'WATAN TV Cinema Experience · Powered by free open APIs',
      };

  const heroPreview = showcaseItems[activeIdx] || showcaseItems[0];
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const renderHeroBgRow = (items: MediaItem[], directionClass: string, durationSec: number, rowKey: string) => (
    <div
      className={`${directionClass} gap-3.5 sm:gap-4`}
      style={{ '--reel-duration': `${durationSec}s` } as CSSProperties}
    >
      {[...items, ...items].map((item, idx) => (
        <div
          key={`${rowKey}-${item.id}-${idx}`}
          className="w-[120px] sm:w-[152px] lg:w-[172px] shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-[#111116] border border-white/10 shadow-[0_18px_40px_rgba(0,0,0,0.75)]"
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
          className="group relative w-[148px] sm:w-[186px] lg:w-[206px] shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-[#111116] border border-white/12 hover:border-accent shadow-[0_20px_48px_-14px_rgba(0,0,0,0.9)] transition-all duration-300 hover:-translate-y-2 hover:scale-[1.03] cursor-pointer text-start"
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
          <div className="absolute inset-x-0 bottom-0 p-3.5">
            <p className="text-xs sm:text-sm font-bold text-white truncate">{item.title}</p>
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
    <div id="top" style={{ backgroundColor: '#070709' }} className="min-h-screen text-white overflow-x-hidden relative">
      {/* Subtle 35mm Cinema Film Grain */}
      <div aria-hidden="true" className="nf-film-grain" />

      {/* Top Floating Rounded Bar (exact replica of reference) */}
      <header className="fixed top-0 inset-x-0 z-40 px-4 sm:px-8 pt-4">
        <div className="max-w-7xl mx-auto h-14 sm:h-[62px] px-4 sm:px-6 rounded-2xl bg-[#0b0b0e]/86 backdrop-blur-2xl border border-white/10 shadow-[0_14px_42px_rgba(0,0,0,0.65)] flex items-center justify-between gap-4">
          <a href="#top" className="shrink-0" aria-label="WATAN TV">
            <WatanLogo />
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-white/80">
            <a href="#top" className="hover:text-white transition-colors">
              {copy.navHome}
            </a>
            <a href="#features" className="hover:text-white transition-colors">
              {copy.navFeatures}
            </a>
            <button
              type="button"
              onClick={onOpenSignIn}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {copy.navAccount}
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeLang(isAr ? 'en' : 'ar')}
              className="px-2.5 py-1.5 text-xs font-semibold text-white/75 hover:text-white bg-white/[0.04] hover:bg-white/10 border border-white/10 rounded-lg transition cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'EN' : 'AR'}
            </button>

            <button
              type="button"
              onClick={onOpenSignIn}
              className="px-4 sm:px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-accent hover:bg-accent-hover rounded-xl shadow-[0_8px_24px_-6px_var(--nf-accent-glow)] transition cursor-pointer whitespace-nowrap"
            >
              {copy.signInNav}
            </button>
          </div>
        </div>
      </header>

      {/* Fixed visible auth notice banner so errors from any button/scroll position or returning redirect are never missed */}
      {authError && (
        <div
          role="alert"
          className="fixed top-[84px] inset-x-4 z-50 max-w-xl mx-auto rounded-2xl border border-red-500/45 bg-[#1b090c]/95 backdrop-blur-2xl px-4 py-3.5 text-xs sm:text-sm text-red-50 shadow-[0_24px_60px_rgba(0,0,0,0.85)] space-y-2.5"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="leading-relaxed font-medium">{authError}</p>
            {onDismissError && (
              <button
                type="button"
                onClick={onDismissError}
                aria-label={isAr ? 'إغلاق' : 'Dismiss'}
                className="shrink-0 w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={signingIn}
              className="px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white font-semibold cursor-pointer disabled:opacity-60"
            >
              {isAr ? 'إعادة المحاولة' : 'Try again'}
            </button>
            {onGoogleRedirectSignIn && (
              <button
                type="button"
                onClick={onGoogleRedirectSignIn}
                disabled={signingIn}
                className="font-semibold text-white underline underline-offset-4 hover:text-red-200 cursor-pointer disabled:opacity-60"
              >
                {isAr ? 'الطريقة البديلة (للجوال والتابلت)' : 'Try redirect sign-in'}
              </button>
            )}
            <button
              type="button"
              onClick={onContinueAsGuest}
              className="font-semibold text-white/80 underline underline-offset-4 hover:text-white cursor-pointer"
            >
              {isAr ? 'الدخول كضيف مؤقتاً' : 'Continue as guest'}
            </button>
          </div>
        </div>
      )}

      {/* HERO SECTION (exact replica of Image 1 with continuously moving poster wall underneath) */}
      <section className="relative overflow-hidden pt-32 pb-20 sm:pt-36 sm:pb-24 px-5 min-h-[88vh] flex items-center">
        {/* Background continuously scrolling tilted movie poster wall */}
        <div
          aria-hidden="true"
          dir="ltr"
          className="pointer-events-none absolute inset-0 overflow-hidden nf-vertical-mask"
        >
          <div className="nf-hero-wall-tilt absolute inset-x-[-14%] top-[-8%] bottom-[-8%] flex flex-col justify-center gap-4 opacity-[0.26]">
            {renderHeroBgRow(heroRow1, 'nf-reel-left', 58, 'hero-r1')}
            {renderHeroBgRow(heroRow2, 'nf-reel-right', 70, 'hero-r2')}
            {renderHeroBgRow(heroRow3, 'nf-reel-left', 62, 'hero-r3')}
          </div>

          {/* Deep crimson atmospheric wash behind the headline side + obsidian edges */}
          <div
            className="absolute inset-0"
            style={{
              background: isAr
                ? 'radial-gradient(ellipse 68% 72% at 78% 48%, rgba(var(--nf-accent-rgb), 0.22) 0%, rgba(7,7,9,0.72) 56%, rgba(7,7,9,0.96) 100%)'
                : 'radial-gradient(ellipse 68% 72% at 22% 48%, rgba(var(--nf-accent-rgb), 0.22) 0%, rgba(7,7,9,0.72) 56%, rgba(7,7,9,0.96) 100%)',
            }}
          />
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#070709] to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#070709] via-[#070709]/80 to-transparent" />
        </div>

        {/* 2-Column Split Hero */}
        <div className="relative z-10 w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Copy Column */}
          <div className={`lg:col-span-6 text-center ${isAr ? 'lg:text-right' : 'lg:text-left'}`}>
            <div className="nf-fade-up inline-flex items-center gap-2.5 text-[11px] font-bold tracking-[0.2em] text-accent uppercase mb-5">
              <span className="inline-block w-6 h-[1.5px] bg-accent" />
              <span>{copy.kicker}</span>
            </div>

            <h1
              className="nf-fade-up nf-delay-1 text-[44px] sm:text-6xl xl:text-[72px] font-extrabold text-white"
              style={{ letterSpacing: '-0.035em', lineHeight: 1.03 }}
            >
              {copy.h1a}
              <br />
              {copy.h1b}
              <br />
              <span className="text-accent">{copy.h1c}</span>
            </h1>

            <p className="nf-fade-up nf-delay-2 mt-6 text-base sm:text-[17px] text-[#a5a5b0] max-w-[490px] mx-auto lg:mx-0 leading-relaxed">
              {copy.subtitle}
            </p>

            {/* Primary CTA Buttons matching Image 1 */}
            <div className="nf-fade-up nf-delay-3 mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-3">
              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={signingIn}
                className="nf-cta-luxe inline-flex items-center justify-center gap-2.5 min-h-[52px] px-7 py-3 rounded-xl font-semibold text-sm sm:text-[15px] text-white cursor-pointer disabled:opacity-70 whitespace-nowrap"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : null}
                <span>{signingIn ? copy.signingIn : copy.googleBtn}</span>
                {!signingIn && <ArrowIcon className="w-4 h-4" />}
              </button>

              <a
                href="#features"
                className="inline-flex items-center justify-center min-h-[52px] px-7 py-3 rounded-xl font-semibold text-sm sm:text-[15px] text-white border border-white/15 bg-white/[0.035] hover:bg-white/[0.08] hover:border-white/30 backdrop-blur-md transition whitespace-nowrap"
              >
                {copy.explore}
              </a>
            </div>

            {authError && (
              <div className="mt-4 rounded-xl border border-red-500/35 bg-red-950/55 backdrop-blur-md px-4 py-3 text-xs sm:text-sm text-red-100 max-w-lg mx-auto lg:mx-0 space-y-2">
                <p className="leading-relaxed">{authError}</p>
                <div className="flex flex-wrap items-center gap-3">
                  {onGoogleRedirectSignIn && (
                    <button
                      type="button"
                      onClick={onGoogleRedirectSignIn}
                      className="font-semibold text-white underline underline-offset-4 hover:text-red-200 cursor-pointer"
                    >
                      {isAr ? 'تسجيل الدخول بالطريقة البديلة (للجوال والتابلت)' : 'Try redirect sign-in (mobile/tablet)'}
                    </button>
                  )}
                  {typeof window !== 'undefined' && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-white/85 underline underline-offset-4 hover:text-white"
                    >
                      {isAr ? 'فتح في تبويب مستقل' : 'Open in new tab'}
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="nf-fade-up nf-delay-4 mt-7 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2 text-xs text-[#7c7c88]">
              <span>{copy.devices}</span>
              <span aria-hidden="true" className="text-white/20">·</span>
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="text-[#a5a5b0] hover:text-white underline underline-offset-4 decoration-white/25 transition cursor-pointer"
              >
                {copy.guest}
              </button>
            </div>
          </div>

          {/* Right Column: macOS Showcase Browser Window (exact replica of Image 1) */}
          <div
            className="lg:col-span-6 nf-fade-up nf-delay-2 relative"
            onMouseEnter={() => setStagePaused(true)}
            onMouseLeave={() => setStagePaused(false)}
          >
            {/* 3D Glossy Floating Crimson Spheres peeking around the browser frame */}
            <div
              aria-hidden="true"
              className={`nf-float-slow pointer-events-none hidden sm:block absolute -top-8 w-16 h-16 rounded-full ${
                isAr ? '-left-6' : '-right-6'
              }`}
              style={{
                background: 'radial-gradient(circle at 30% 28%, rgba(255,110,120,0.92), var(--nf-accent) 48%, #280407 95%)',
                boxShadow: '0 18px 42px rgba(var(--nf-accent-rgb), 0.35)',
              }}
            />
            <div
              aria-hidden="true"
              className={`nf-float-reverse pointer-events-none hidden sm:block absolute -bottom-7 w-14 h-14 rounded-full ${
                isAr ? 'right-1/4' : 'left-1/4'
              }`}
              style={{
                background: 'radial-gradient(circle at 30% 28%, rgba(255,100,110,0.85), var(--nf-accent) 52%, #1e0306 95%)',
                boxShadow: '0 16px 36px rgba(var(--nf-accent-rgb), 0.3)',
              }}
            />

            {/* Main Window Frame */}
            <div className="relative rounded-2xl border border-white/22 bg-[#0b0b0f] shadow-[0_36px_96px_-12px_rgba(0,0,0,0.94)] overflow-hidden">
              {/* macOS Window Top Chrome */}
              <div
                dir="ltr"
                className="h-10 px-4 border-b border-white/10 bg-[#0d0d11] flex items-center justify-between"
              >
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                </div>
                <span className="text-[11px] font-medium text-white/60 tracking-wide">
                  watan-tv.vercel.app
                </span>
                <span className="text-[10px] font-extrabold tracking-[0.14em] text-accent uppercase">
                  WATAN TV
                </span>
              </div>

              {/* Inner Featured Stage */}
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#121216]">
                <MediaImage
                  key={heroPreview?.id || 'fallback-stage'}
                  src={heroPreview?.backdropUrl || heroPreview?.posterUrl || FALLBACK_WALL[0]}
                  alt={heroPreview?.title || 'WATAN TV'}
                  fallbackSrc={FALLBACK_WALL[0]}
                  eager
                  className="w-full h-full object-cover transition-transform duration-700"
                />
                {/* Cinematic dark vignette */}
                <div
                  className="absolute inset-0"
                  style={{
                    background: isAr
                      ? 'linear-gradient(90deg, rgba(11,11,15,0.18) 0%, rgba(11,11,15,0.55) 55%, rgba(11,11,15,0.94) 100%), linear-gradient(0deg, rgba(11,11,15,0.95) 0%, transparent 55%)'
                      : 'linear-gradient(270deg, rgba(11,11,15,0.18) 0%, rgba(11,11,15,0.55) 55%, rgba(11,11,15,0.94) 100%), linear-gradient(0deg, rgba(11,11,15,0.95) 0%, transparent 55%)',
                  }}
                />

                {/* Overlay Movie Info matching Image 1 */}
                <div className={`absolute bottom-4 sm:bottom-6 inset-x-4 sm:inset-x-6 flex flex-col ${isAr ? 'items-start' : 'items-start'}`}>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-accent text-white text-[10px] font-extrabold tracking-wider uppercase">
                      {copy.playerTag}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md text-white text-[10px] font-bold tracking-wide">
                      {copy.qualityTag}
                    </span>
                    {heroPreview?.rating ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-bold tabular-nums">
                        <Star className="w-2.5 h-2.5 text-amber-400 fill-current" />
                        {heroPreview.rating.toFixed(1)}
                      </span>
                    ) : null}
                  </div>

                  <p className="text-xl sm:text-[26px] font-extrabold text-white tracking-tight truncate max-w-full drop-shadow-lg">
                    {heroPreview?.title || 'WATAN TV Cinema'}
                  </p>

                  <div className="mt-3 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white text-[#0b0b0f] text-xs font-bold hover:bg-white/90 transition cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{copy.playNow}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenSignIn}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs font-semibold backdrop-blur-md transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{copy.myList}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 4 Horizontal Landscape Thumbnails Tray inside window */}
              <div className="p-2.5 sm:p-3 grid grid-cols-4 gap-2 sm:gap-2.5 bg-[#09090d]">
                {showcaseItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => setActiveIdx(idx)}
                    className={`aspect-[16/10] rounded-lg overflow-hidden border transition-all duration-300 cursor-pointer ${
                      activeIdx === idx
                        ? 'border-white/85 opacity-100 scale-[1.02]'
                        : 'border-white/10 opacity-45 hover:opacity-85'
                    }`}
                  >
                    <MediaImage
                      src={item.backdropUrl || item.posterUrl}
                      alt={item.title}
                      fallbackSrc={FALLBACK_WALL[idx % FALLBACK_WALL.length]}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Overlapping Dark Glass Chips matching Image 1 */}
            <div
              className={`hidden sm:flex nf-float-slow absolute top-16 items-center gap-2 px-3.5 py-2 rounded-full bg-[#16161b]/92 backdrop-blur-xl border border-white/15 shadow-2xl ${
                isAr ? '-right-7' : '-left-7'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              <span className="text-xs font-semibold text-white whitespace-nowrap">{copy.chipServers}</span>
            </div>

            <div
              className={`hidden sm:flex nf-float-reverse absolute bottom-16 items-center gap-2 px-3.5 py-2 rounded-full bg-[#16161b]/92 backdrop-blur-xl border border-white/15 shadow-2xl ${
                isAr ? '-left-6' : '-right-6'
              }`}
            >
              <Languages className="w-3.5 h-3.5 text-white/85" />
              <span className="text-xs font-semibold text-white whitespace-nowrap">{copy.chipSubtitles}</span>
            </div>
          </div>
        </div>
      </section>

      {/* VIBRANT INTERACTIVE DOUBLE-ROW MOVING MOVIE POSTERS GALLERY */}
      <section className="relative py-12 sm:py-16 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[380px] blur-[120px] opacity-22"
          style={{
            background: 'radial-gradient(ellipse 65% 60% at 50% 50%, var(--nf-accent-glow), transparent 75%)',
          }}
        />

        <div className="relative z-10 max-w-7xl mx-auto px-5 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-accent mb-2 uppercase">
              <span className="inline-block w-6 h-[1.5px] bg-accent" />
              <span>{copy.reelKicker}</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              {copy.reelTitle}
            </h2>
          </div>
          <p className="text-xs text-[#a1a1aa]">{copy.reelHint}</p>
        </div>

        <div dir="ltr" className="nf-reel-shell nf-edge-mask relative z-10 space-y-5 sm:space-y-6">
          <div className="overflow-hidden py-2">
            {renderShowcaseRow(stripRow1, 'nf-reel-left', 48, 'strip-r1')}
          </div>
          <div className="overflow-hidden py-2">
            {renderShowcaseRow(stripRow2, 'nf-reel-right', 56, 'strip-r2')}
          </div>
        </div>
      </section>

      {/* BENTO FEATURES SECTION */}
      <section id="features" className="relative max-w-7xl mx-auto px-5 py-20">
        <div className={`mb-9 text-center ${isAr ? 'lg:text-right' : 'lg:text-left'}`}>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-accent mb-2 uppercase">
            <span className="inline-block w-6 h-[1.5px] bg-accent" />
            <span>{copy.featKicker}</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            {copy.featTitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div
            className="md:col-span-7 nf-bento-glass rounded-[24px] p-7 flex flex-col justify-between min-h-[220px]"
            style={{ background: 'linear-gradient(135deg, rgba(var(--nf-accent-rgb), 0.16) 0%, rgba(16,16,21,0.96) 65%)' }}
          >
            <div className="w-11 h-11 rounded-xl bg-white/8 border border-white/15 flex items-center justify-center text-accent shadow-lg">
              <Server className="w-5 h-5" />
            </div>
            <div className="mt-8">
              <h3 className="text-2xl font-extrabold text-white mb-2">{copy.f1Title}</h3>
              <p className="text-sm text-[#aaa8b1] max-w-lg leading-relaxed">{copy.f1Desc}</p>
            </div>
          </div>

          <div className="md:col-span-5 nf-bento-glass rounded-[24px] p-7 flex flex-col justify-between min-h-[220px]">
            <div className="w-11 h-11 rounded-xl bg-white/8 border border-white/12 flex items-center justify-center text-white">
              <Cloud className="w-5 h-5" />
            </div>
            <div className="mt-8">
              <h3 className="text-xl font-extrabold text-white mb-2">{copy.f2Title}</h3>
              <p className="text-sm text-[#aaa8b1] leading-relaxed">{copy.f2Desc}</p>
            </div>
          </div>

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
      <section className="max-w-7xl mx-auto px-5 pb-24">
        <div
          className="nf-bento-glass rounded-[28px] p-8 sm:p-14 text-center relative overflow-hidden"
          style={{
            background: 'radial-gradient(ellipse at top, rgba(var(--nf-accent-rgb), 0.22), #0e0e13 68%)',
          }}
        >
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-3">{copy.ctaTitle}</h2>
          <p className="text-sm sm:text-base text-[#aaa8b1] max-w-lg mx-auto mb-8">{copy.ctaDesc}</p>
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={signingIn}
            className="nf-cta-luxe inline-flex items-center gap-2.5 min-h-[52px] px-8 py-3 rounded-xl font-semibold text-sm sm:text-base text-white cursor-pointer"
          >
            {signingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{signingIn ? copy.signingIn : copy.googleBtn}</span>
            {!signingIn && <ArrowIcon className="w-4 h-4" />}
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
