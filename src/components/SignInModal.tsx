import { Loader2, ShieldCheck, X } from 'lucide-react';
import type { AppLang } from '../types';

interface SignInModalProps {
  open: boolean;
  lang: AppLang;
  signingIn: boolean;
  error: string | null;
  onClose: () => void;
  onGoogleSignIn: () => void;
  onContinueAsGuest: () => void;
}

export function SignInModal({
  open,
  lang,
  signingIn,
  error,
  onClose,
  onGoogleSignIn,
  onContinueAsGuest,
}: SignInModalProps) {
  if (!open) return null;
  const isAr = lang === 'ar';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-md rounded-3xl border border-white/12 bg-[#121215] p-8 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'radial-gradient(ellipse at top, rgba(236,48,59,0.16), #121215 62%)',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? 'إغلاق' : 'Close'}
          className={`absolute top-5 w-9 h-9 rounded-full bg-white/8 hover:bg-white/16 text-white flex items-center justify-center cursor-pointer ${
            isAr ? 'left-5' : 'right-5'
          }`}
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center mt-2">
          <span className="font-sans text-2xl font-extrabold tracking-tight text-accent uppercase">
            WATAN TV
          </span>
          <h2 className="text-2xl font-extrabold text-white mt-5 mb-2">
            {isAr ? 'مرحباً بعودتك' : 'Welcome back'}
          </h2>
          <p className="text-sm text-[#aaa8b1] leading-relaxed mb-7">
            {isAr
              ? 'سجّل دخولك بحساب جوجل لحفظ قائمتك والمفضلة وسجل المشاهدة ومزامنتها عبر جميع أجهزتك.'
              : 'Sign in with Google to sync your My List, Liked titles, and watch history across every device.'}
          </p>

          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={signingIn}
            className="nf-btn-sheen w-full inline-flex items-center justify-center gap-3 min-h-[52px] px-6 py-3 rounded-xl font-semibold text-sm sm:text-base text-white border border-[#f34950]/40 transition hover:-translate-y-0.5 cursor-pointer disabled:opacity-70"
            style={{
              background: 'linear-gradient(115deg, #ee3540, #cd1828)',
              boxShadow: '0 10px 28px rgba(219, 36, 52, 0.28)',
            }}
          >
            {signingIn ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#fff" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#fff" fillOpacity=".9" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#fff" fillOpacity=".85" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                <path fill="#fff" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            <span>
              {signingIn
                ? isAr ? 'جاري تسجيل الدخول...' : 'Signing in...'
                : isAr ? 'المتابعة بحساب جوجل' : 'Continue with Google'}
            </span>
          </button>

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/35 bg-red-950/55 px-4 py-3 text-xs text-red-100 text-start">
              <p className="leading-relaxed">{error}</p>
              {typeof window !== 'undefined' && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-2 font-semibold text-white underline underline-offset-4 hover:text-red-200"
                >
                  {isAr ? 'فتح الموقع في تبويب مستقل' : 'Open in a new tab'}
                </a>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onContinueAsGuest();
            }}
            className="mt-4 w-full py-2.5 text-sm font-medium text-[#d4d4d8] hover:text-white transition-colors cursor-pointer"
          >
            {isAr ? 'متابعة التصفح كضيف' : 'Continue as guest'}
          </button>

          <div className="mt-6 pt-5 border-t border-white/10 flex items-center justify-center gap-2 text-xs text-[#8e8b95]">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {isAr ? 'تسجيل دخول آمن ومشفر عبر Firebase Auth' : 'Secured with Firebase Google Authentication'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
