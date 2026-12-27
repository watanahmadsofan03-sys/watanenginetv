import { useEffect, useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import type { ActiveView, UserProfile } from '../types';
import type { Translations } from '../lib/i18n';

interface HeaderProps {
  t: Translations;
  activeView: ActiveView;
  profile: UserProfile;
  userPhotoUrl?: string | null;
  onNavigate: (view: ActiveView) => void;
  onOpenSearch: () => void;
  onOpenProfile: () => void;
}

export function Header({
  t,
  activeView,
  profile,
  userPhotoUrl,
  onNavigate,
  onOpenSearch,
  onOpenProfile,
}: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'home', label: t.navHome },
    { id: 'movies', label: t.navMovies },
    { id: 'series', label: t.navSeries },
    { id: 'anime', label: t.navAnime },
    { id: 'genres', label: t.navGenres },
  ];

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollPct(Math.min(100, Math.max(0, (y / max) * 100)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSelect = (view: ActiveView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
        scrolled || mobileMenuOpen
          ? 'bg-[#070709]/88 backdrop-blur-2xl border-b border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.55)]'
          : 'bg-gradient-to-b from-[#070709]/92 via-[#070709]/45 to-transparent'
      }`}
    >
      <div className="max-w-[1440px] mx-auto h-[68px] px-4 sm:px-8 lg:px-12 flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="font-sans text-[22px] sm:text-2xl font-extrabold tracking-tight text-accent whitespace-nowrap shrink-0 cursor-pointer uppercase transition-transform duration-200 hover:scale-[1.03]"
          style={{ textShadow: '0 0 24px var(--nf-accent-glow)' }}
        >
          {t.brand}
        </button>

        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6 lg:gap-8">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive ? 'text-white' : 'text-[#b3b3bc] hover:text-white'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-1 h-[2px] rounded-full bg-accent transition-all duration-200 ${
                    isActive ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-50'
                  }`}
                  style={isActive ? { boxShadow: '0 0 12px var(--nf-accent-glow)' } : undefined}
                />
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-white/10 hover:bg-white/18 backdrop-blur-md border border-white/12 hover:border-white/25 rounded-lg transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{t.search}</span>
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label={t.switchProfile}
            title={profile.name}
            style={{ backgroundColor: userPhotoUrl ? 'transparent' : profile.color }}
            className="w-9 h-9 rounded-md overflow-hidden font-bold text-sm text-white flex items-center justify-center ring-1 ring-white/25 hover:ring-2 hover:ring-white/80 transition-all cursor-pointer shrink-0 shadow-md"
          >
            {userPhotoUrl ? (
              <img src={userPhotoUrl} alt={profile.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            ) : (
              profile.initial
            )}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? t.close : 'Menu'}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 text-white hover:bg-white/10 rounded-lg cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav className="md:hidden border-t border-white/10 bg-[#09090b]/96 backdrop-blur-lg px-4 py-3 flex flex-col gap-1">
          {[...navItems, { id: 'mylist' as ActiveView, label: t.navMyList }, { id: 'liked' as ActiveView, label: t.navLiked }, { id: 'history' as ActiveView, label: t.navHistory }].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`text-start px-3 py-2.5 text-sm font-medium rounded-lg cursor-pointer ${
                activeView === item.id ? 'bg-white/10 text-white' : 'text-[#b3b3bc] hover:bg-white/5 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}

      {/* Ultra-thin scroll progress laser bar */}
      <div aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[2px] bg-transparent pointer-events-none">
        <div
          className="h-full bg-accent transition-[width] duration-75"
          style={{
            width: `${scrolled ? scrollPct : 0}%`,
            boxShadow: '0 0 10px var(--nf-accent-glow)',
          }}
        />
      </div>
    </header>
  );
}
