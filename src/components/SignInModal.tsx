import type { CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import type { AppLang, MediaItem } from '../types';
import { MediaImage } from './MediaImage';
import { WatanLogo } from './WatanLogo';

const FALLBACK_WALL = [
  '/src/assets/images/hero_cinema_backdrop_1798048377985.jpg',
  '/src/assets/images/scifi_cosmos_banner_1798048379745.jpg',
  '/src/assets/images/noir_cinema_banner_1798048380506.jpg',
  '/src/assets/images/classic_poster_fallback_1798048379758.jpg',
];

function ColoredGoogleIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

interface SignInModalProps {
  open: boolean;
  lang: AppLang;
  previewItems?: MediaItem[];
  signingIn: boolean;
  error: string | null;
  onClose: () => void;
  onGoogleSignIn: () => void;
  onGoogleRedirectSignIn?: () => void;
  onContinueAsGuest: () => void;
  onChangeLang?: (lang: AppLang) => void;
}

export function SignInModal({
  open,
  lang,
  previewItems = [],
  signingIn,
  error,
  onClose,
  onGoogleSignIn,
  onGoogleRedirectSignIn,
  onContinueAsGuest,
  onChangeLang,
}: SignInModalProps) {
  if (!open) return null;
  const isAr = lang === 'ar';
  const BackArrow = isAr ? ArrowRight : ArrowLeft;

  const posters =
    previewItems.length >= 6
      ? previewItems.slice(0, 18)
      : [...FALLBACK_WALL, ...FALLBACK_WALL, ...FALLBACK_WALL].map((url, idx) => ({
          id: `signin-fb-${idx}`,
          posterUrl: url,
        }));

  const row1 = posters.slice(0, Math.min(12, posters.length));
  const row2 = posters.slice(0, Math.min(12, posters.length)).reverse();

  return (
    <div
      className="fixed inset-0 z-50 bg-[#070709] text-white overflow-y-auto flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'تسجيل الدخول إلى WATAN TV' : 'Sign in to WATAN TV'}
    >
      {/* Subtle 35mm Cinema Film Grain */}
      <div aria-hidden="true" className="nf-film-grain" />

      {/* Background drifting tilted movie poster wall matching Image 2 */}
      <div
        aria-hidden="true"
        dir="ltr"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="nf-hero-wall-tilt absolute inset-x-[-14%] top-[-10%] bottom-[-10%] flex flex-col justify-center gap-4 opacity-[0.2]">
          <div
            className="nf-reel-left gap-4"
            style={{ '--reel-duration': '64s' } as CSSProperties}
          >
            {[...row1, ...row1].map((item, idx) => (
              <div
                key={`si1-${item.id}-${idx}`}
                className="w-[130px] sm:w-[165px] shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-[#111116] border border-white/10"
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
          <div
            className="nf-reel-right gap-4"
            style={{ '--reel-duration': '76s' } as CSSProperties}
          >
            {[...row2, ...row2].map((item, idx) => (
              <div
                key={`si2-${item.id}-${idx}`}
                className="w-[130px] sm:w-[165px] shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-[#111116] border border-white/10"
              >
                <MediaImage
                  src={item.posterUrl}
                  alt=""
                  fallbackSrc={FALLBACK_WALL[(idx + 1) % FALLBACK_WALL.length]}
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        </div>
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 68% at 50% 50%, rgba(7,7,9,0.58) 0%, rgba(7,7,9,0.88) 72%, rgba(7,7,9,0.97) 100%)',
          }}
        />
      </div>

      {/* Matching Top Floating Rounded Bar */}
      <header className="relative z-20 px-4 sm:px-8 pt-4">
        <div className="max-w-7xl mx-auto h-14 sm:h-[62px] px-4 sm:px-6 rounded-2xl bg-[#0b0b0e]/86 backdrop-blur-2xl border border-white/10 shadow-[0_14px_42px_rgba(0,0,0,0.65)] flex items-center justify-between gap-4">
          <button type="button" onClick={onClose} className="cursor-pointer shrink-0" aria-label="WATAN TV">
            <WatanLogo />
          </button>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-white/80">
            <button type="button" onClick={onClose} className="hover:text-white transition-colors cursor-pointer">
              {isAr ? 'الرئيسية' : 'Home'}
            </button>
            <button type="button" onClick={onClose} className="hover:text-white transition-colors cursor-pointer">
              {isAr ? 'المزايا' : 'Features'}
            </button>
            <span className="text-white font-semibold">
              {isAr ? 'الحساب' : 'Account'}
            </span>
          </nav>

          <div className="flex items-center gap-2">
            {onChangeLang && (
              <button
                type="button"
                onClick={() => onChangeLang(isAr ? 'en' : 'ar')}
                className="px-2.5 py-1.5 text-xs font-semibold text-white/75 hover:text-white bg-white/[0.04] hover:bg-white/10 border border-white/10 rounded-lg transition cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'EN' : 'AR'}
              </button>
            )}

            <button
              type="button"
              onClick={onGoogleSignIn}
              className="px-4 sm:px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-accent hover:bg-accent-hover rounded-xl shadow-[0_8px_24px_-6px_var(--nf-accent-glow)] transition cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'تسجيل الدخول' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Centered Exact-Replica Sign-In Card (Image 2) */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-12">
        <div className="nf-modal-in w-full max-w-[440px] rounded-[28px] border border-white/16 bg-[#0d0d10]/86 backdrop-blur-2xl p-8 sm:p-10 shadow-[0_36px_96px_rgba(0,0,0,0.88)]">
          {/* Kicker */}
          <div className="inline-flex items-center gap-2.5 text-[11px] font-bold tracking-[0.2em] text-white/65 uppercase mb-4">
            <span className="inline-block w-5 h-[1.5px] bg-accent" />
            <span>{isAr ? 'حسابك في WATAN TV' : 'YOUR WATAN TV'}</span>
          </div>

          {/* Title with accent period */}
          <h2 className="text-3xl sm:text-[40px] font-extrabold text-white tracking-tight leading-tight">
            {isAr ? 'مرحباً بعودتك' : 'Welcome back'}
            <span className="text-accent">.</span>
          </h2>

          <p className="mt-3 text-sm text-[#a1a1aa] leading-relaxed mb-7">
            {isAr
              ? 'استخدم نفس حساب جوجل عبر هاتفك والتابلت والتلفاز لمزامنة سجل المشاهدة وقوائمك ومفضلتك.'
              : 'Use the same Google account across your phone, tablet, and TV to sync your watch history, lists, and collections.'}
          </p>

          {/* Clean Outlined Google Button matching Image 2 */}
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={signingIn}
            className="w-full inline-flex items-center justify-center gap-3 min-h-[52px] px-6 py-3 rounded-xl font-semibold text-sm sm:text-[15px] text-white border border-white/30 hover:border-white/60 bg-transparent hover:bg-white/[0.06] transition cursor-pointer disabled:opacity-70"
          >
            {signingIn ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <ColoredGoogleIcon className="w-5 h-5 shrink-0" />
            )}
            <span>
              {signingIn
                ? isAr ? 'جاري تسجيل الدخول...' : 'Signing in...'
                : isAr ? 'المتابعة بحساب جوجل' : 'Continue with Google'}
            </span>
          </button>

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/35 bg-red-950/55 px-4 py-3 text-xs text-red-100 text-start space-y-2">
              <p className="leading-relaxed">{error}</p>
              <div className="flex flex-wrap items-center gap-3">
                {onGoogleRedirectSignIn && (
                  <button
                    type="button"
                    onClick={onGoogleRedirectSignIn}
                    className="font-semibold text-white underline underline-offset-4 hover:text-red-200 cursor-pointer"
                  >
                    {isAr ? 'الطريقة البديلة (للجوال والتابلت)' : 'Try redirect sign-in'}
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

          {/* Divider */}
          <div className="my-6 flex items-center gap-3 text-[11px] text-white/55">
            <span className="h-px flex-1 bg-white/12" />
            <span>{isAr ? 'مزامنة خاصة وآمنة' : 'Synced & Private'}</span>
            <span className="h-px flex-1 bg-white/12" />
          </div>

          {/* 3 Compact Stat Boxes matching Image 2 */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-white/10 bg-white/[0.025] py-3 px-2 text-center">
              <p className="text-sm font-extrabold text-white tabular-nums">25+</p>
              <p className="text-[11px] text-white/50 mt-0.5">{isAr ? 'سيرفر' : 'Servers'}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.025] py-3 px-2 text-center">
              <p className="text-sm font-extrabold text-white">4K HD</p>
              <p className="text-[11px] text-white/50 mt-0.5">{isAr ? 'جودة' : 'Quality'}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.025] py-3 px-2 text-center">
              <p className="text-sm font-extrabold text-white">{isAr ? 'سحابي' : 'Cloud'}</p>
              <p className="text-[11px] text-white/50 mt-0.5">{isAr ? 'السجل' : 'History'}</p>
            </div>
          </div>

          {/* Back to Home link */}
          <div className="mt-7 flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-white/60 hover:text-white transition-colors cursor-pointer"
            >
              <BackArrow className="w-3.5 h-3.5" />
              <span>{isAr ? 'العودة إلى الرئيسية' : 'Back to Home'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onContinueAsGuest();
              }}
              className="text-[11px] text-white/40 hover:text-white/75 underline underline-offset-4 transition-colors cursor-pointer"
            >
              {isAr ? 'أو متابعة التصفح كضيف' : 'or continue browsing as guest'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
