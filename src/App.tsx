import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowUp, Loader2, RefreshCw } from 'lucide-react';
import type {
  AccentTheme,
  ActiveView,
  AppLang,
  CategoryShelf,
  ContinueWatchingItem,
  CustomMediaEntry,
  MediaItem,
  MovieCategoryKey,
  UserProfile,
} from './types';
import { getHomeFeed, getSurprisePick } from './lib/api';
import { getTranslations } from './lib/i18n';
import {
  auth,
  consumeGoogleRedirectResult,
  getGoogleAuthErrorMessage,
  hasPendingGoogleRedirect,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutAccount,
  waitForAuthUser,
} from './lib/firebase';
import {
  clearCloudHistory,
  customEntryToMediaItem,
  ensureUserSettings,
  loadCloudCollection,
  loadCloudHistory,
  loadCustomMedia,
  removeCloudHistoryItem,
  saveCloudHistory,
  toggleCloudSaved,
  updateUserPreferences,
} from './lib/cloudStore';
import {
  clearHistory,
  loadAccent,
  loadActiveProfileId,
  loadHistory,
  loadLang,
  loadLiked,
  loadMyList,
  loadProfiles,
  removeHistoryItem,
  saveAccent,
  saveActiveProfileId,
  saveLang,
  saveLiked,
  saveMyList,
  saveProfiles,
  saveWatchProgress,
} from './lib/storage';
import { WelcomePage } from './components/WelcomePage';
import { SignInModal } from './components/SignInModal';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { Top10Carousel } from './components/Top10Carousel';
import { MediaCarousel } from './components/MediaCarousel';
import { BrowseView } from './components/BrowseView';
import { SearchOverlay } from './components/SearchOverlay';
import { DetailModal } from './components/DetailModal';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { ProfileModal } from './components/ProfileModal';
import { PrivateServersModal } from './components/PrivateServersModal';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signInModalOpen, setSignInModalOpen] = useState(false);

  const [lang, setLang] = useState<AppLang>(() => loadLang());
  const [accent, setAccent] = useState<AccentTheme>(() => loadAccent());
  const [profiles, setProfiles] = useState<UserProfile[]>(() => loadProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string>(() => loadActiveProfileId());

  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [browseCategory, setBrowseCategory] = useState<MovieCategoryKey>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const [featured, setFeatured] = useState<MediaItem[]>([]);
  const [top10, setTop10] = useState<MediaItem[]>([]);
  const [shelves, setShelves] = useState<CategoryShelf[]>([]);
  const [customMedia, setCustomMedia] = useState<CustomMediaEntry[]>([]);
  const [serversOpen, setServersOpen] = useState(false);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);

  const [myList, setMyList] = useState<MediaItem[]>(() => loadMyList(loadActiveProfileId()));
  const [likedList, setLikedList] = useState<MediaItem[]>(() => loadLiked(loadActiveProfileId()));
  const [history, setHistory] = useState<ContinueWatchingItem[]>(() => loadHistory(loadActiveProfileId()));

  const [selectedDetail, setSelectedDetail] = useState<MediaItem | null>(null);
  const [playingItem, setPlayingItem] = useState<MediaItem | null>(null);

  const t = getTranslations(lang);
  const activeProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0];

  // Subscribe to Firebase Auth & capture any returning Google redirect sign-in
  useEffect(() => {
    let active = true;
    let redirectDone = !hasPendingGoogleRedirect();

    void consumeGoogleRedirectResult().then(({ credential, errorCode, droppedSession }) => {
      if (!active) return;
      redirectDone = true;
      if (credential?.user) {
        setAuthUser(credential.user);
        setAuthReady(true);
        setGuestMode(false);
        setSignInModalOpen(false);
        setAuthError(null);
        return;
      }
      if (errorCode) {
        setAuthError(getGoogleAuthErrorMessage(errorCode, lang));
      } else if (droppedSession) {
        setAuthError(getGoogleAuthErrorMessage('auth/redirect-dropped', lang));
      }
      if (auth.currentUser) {
        setAuthUser(auth.currentUser);
      }
      setAuthReady(true);
    });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      if (user) {
        setAuthUser(user);
        setAuthReady(true);
        setGuestMode(false);
        setSignInModalOpen(false);
        setAuthError(null);
        try {
          const prefs = await ensureUserSettings(user, { accent, lang });
          if (prefs?.accent) setAccent(prefs.accent);
          if (prefs?.lang) setLang(prefs.lang);
          const [cloudList, cloudLiked, cloudHist] = await Promise.all([
            loadCloudCollection(user.uid, 'mylist'),
            loadCloudCollection(user.uid, 'liked'),
            loadCloudHistory(user.uid),
          ]);
          setMyList(cloudList);
          setLikedList(cloudLiked);
          setHistory(cloudHist);
        } catch (err) {
          console.warn('Cloud sync notice:', err);
        }
      } else {
        setAuthUser(null);
        if (redirectDone) {
          setAuthReady(true);
        }
        setMyList(loadMyList(activeProfileId));
        setLikedList(loadLiked(activeProfileId));
        setHistory(loadHistory(activeProfileId));
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Apply Accent Theme & Language Direction
  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accent);
    saveAccent(accent);
  }, [accent]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    saveLang(lang);
  }, [lang]);

  // Local profile switching for guest mode
  useEffect(() => {
    if (authUser) return;
    setMyList(loadMyList(activeProfileId));
    setLikedList(loadLiked(activeProfileId));
    setHistory(loadHistory(activeProfileId));
    saveActiveProfileId(activeProfileId);
  }, [activeProfileId, authUser]);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 520);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Load real free API home feed (also powers the ambient Welcome preview wall!)
  const fetchHome = useCallback((signal?: AbortSignal) => {
    setHomeLoading(true);
    setHomeError(null);
    getHomeFeed(signal)
      .then((res) => {
        setFeatured(res.featured);
        setTop10(res.top10 || []);
        setShelves(res.shelves);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setHomeError((err as Error).message || 'Failed to load feed.');
        }
      })
      .finally(() => setHomeLoading(false));
  }, []);

  const refreshCustomMedia = useCallback(async () => {
    const items = await loadCustomMedia();
    setCustomMedia(items);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchHome(controller.signal);
    void refreshCustomMedia();
    return () => controller.abort();
  }, [fetchHome, refreshCustomMedia]);

  const handleGoogleSignIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithGoogle();
      if (cred?.user) {
        setAuthUser(cred.user);
        setAuthReady(true);
        setGuestMode(false);
        setSignInModalOpen(false);
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      // Handle race where popup reports closed while Google token exchange is still finishing
      const recoveredUser =
        auth.currentUser ||
        (code === 'auth/popup-closed-by-user' ? await waitForAuthUser(1400) : null);
      if (recoveredUser) {
        setAuthUser(recoveredUser);
        setAuthReady(true);
        setGuestMode(false);
        setSignInModalOpen(false);
        setAuthError(null);
        return;
      }
      const isExpectedCancel =
        code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
      if (!isExpectedCancel) {
        console.warn('Google Sign-In notice:', code || err);
      }
      setAuthError(getGoogleAuthErrorMessage(err, lang));
    } finally {
      setSigningIn(false);
    }
  }, [lang]);

  const handleGoogleRedirectSignIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      setAuthError(getGoogleAuthErrorMessage(err, lang));
      setSigningIn(false);
    }
  }, [lang]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutAccount();
      setGuestMode(false);
      setActiveView('home');
      window.scrollTo({ top: 0 });
    } catch (err) {
      console.error('Sign out error:', err);
    }
  }, []);

  const handleChangeAccent = useCallback(
    (next: AccentTheme) => {
      setAccent(next);
      if (authUser) {
        updateUserPreferences(authUser.uid, { accent: next }).catch(console.error);
      }
    },
    [authUser]
  );

  const handleChangeLang = useCallback(
    (next: AppLang) => {
      setLang(next);
      if (authUser) {
        updateUserPreferences(authUser.uid, { lang: next }).catch(console.error);
      }
    },
    [authUser]
  );

  const myListKeys = useMemo(() => new Set(myList.map((i) => `${i.kind}:${i.id}`)), [myList]);
  const likedKeys = useMemo(() => new Set(likedList.map((i) => `${i.kind}:${i.id}`)), [likedList]);

  const isInMyList = useCallback((item: MediaItem) => myListKeys.has(`${item.kind}:${item.id}`), [myListKeys]);
  const checkLiked = useCallback((item: MediaItem) => likedKeys.has(`${item.kind}:${item.id}`), [likedKeys]);

  const handleToggleMyList = useCallback(
    (item: MediaItem) => {
      setMyList((prev) => {
        const exists = prev.some((i) => i.id === item.id && i.kind === item.kind);
        const next = exists ? prev.filter((i) => !(i.id === item.id && i.kind === item.kind)) : [item, ...prev];
        if (authUser) {
          toggleCloudSaved(authUser.uid, 'mylist', item, !exists).catch(console.error);
        } else {
          saveMyList(activeProfileId, next);
        }
        return next;
      });
    },
    [authUser, activeProfileId]
  );

  const handleToggleLike = useCallback(
    (item: MediaItem) => {
      setLikedList((prev) => {
        const exists = prev.some((i) => i.id === item.id && i.kind === item.kind);
        const next = exists ? prev.filter((i) => !(i.id === item.id && i.kind === item.kind)) : [item, ...prev];
        if (authUser) {
          toggleCloudSaved(authUser.uid, 'liked', item, !exists).catch(console.error);
        } else {
          saveLiked(activeProfileId, next);
        }
        return next;
      });
    },
    [authUser, activeProfileId]
  );

  const handleProgress = useCallback(
    (item: MediaItem, currentTime: number, duration: number) => {
      if (authUser) {
        saveCloudHistory(authUser.uid, item, currentTime, duration).catch(console.error);
      }
      setHistory(saveWatchProgress(activeProfileId, item, currentTime, duration));
    },
    [authUser, activeProfileId]
  );

  const handleRemoveHistory = useCallback(
    (item: MediaItem) => {
      if (authUser) {
        removeCloudHistoryItem(authUser.uid, item).catch(console.error);
      }
      setHistory(removeHistoryItem(activeProfileId, item.id, item.kind));
    },
    [authUser, activeProfileId]
  );

  const handleClearHistory = useCallback(() => {
    if (authUser) {
      clearCloudHistory(authUser.uid).catch(console.error);
    }
    clearHistory(activeProfileId);
    setHistory([]);
  }, [authUser, activeProfileId]);

  const handleAddProfile = useCallback((name: string, color: string) => {
    const id = `p_${Date.now()}`;
    const newProfile: UserProfile = {
      id,
      name,
      color,
      initial: name.charAt(0).toUpperCase(),
    };
    setProfiles((prev) => {
      const next = [...prev, newProfile];
      saveProfiles(next);
      return next;
    });
    setActiveProfileId(id);
  }, []);

  const handlePlay = useCallback((item: MediaItem) => {
    if (item.source === 'custom' && item.privateServers?.length) {
      setSelectedDetail(null);
      setPlayingItem(item);
      return;
    }
    if (item.source === 'imdb' || item.kind === 'series' || (item.kind === 'anime' && !item.trailerId)) {
      setSelectedDetail(item);
      return;
    }
    setSelectedDetail(null);
    setPlayingItem(item);
  }, []);

  const handleSurprise = useCallback(async () => {
    try {
      const pick = await getSurprisePick();
      setSelectedDetail(pick);
    } catch {
      const pool = [...top10, ...featured];
      if (pool.length > 0) setSelectedDetail(pool[Math.floor(Math.random() * pool.length)]);
    }
  }, [top10, featured]);

  const progressMap = useMemo(
    () =>
      Object.fromEntries(
        history.map((c) => [`${c.item.kind}:${c.item.id}`, { currentTime: c.currentTime, duration: c.duration }])
      ),
    [history]
  );

  const playingInitialTime = playingItem
    ? progressMap[`${playingItem.kind}:${playingItem.id}`]?.currentTime || 0
    : 0;

  const openShelfCategory = (shelf: CategoryShelf) => {
    if (shelf.id === 'global_movies' || shelf.id === 'modern_arabic') {
      setSearchOpen(true);
      return;
    }
    if (shelf.kind === 'anime') setActiveView('anime');
    else if (shelf.kind === 'series') setActiveView('series');
    else {
      const valid: MovieCategoryKey[] = [
        'hd_movies',
        'arabic_movies',
        'arabic_series',
        'world_cinema',
        'scifi',
        'noir',
        'comedy',
        'horror',
        'animation',
        'documentary',
        'classic',
      ];
      setBrowseCategory(valid.includes(shelf.id as MovieCategoryKey) ? (shelf.id as MovieCategoryKey) : 'all');
      setActiveView('movies');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Initial auth loading gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#09090b] flex flex-col items-center justify-center gap-4">
        <span className="font-sans text-3xl font-extrabold tracking-tight text-accent uppercase">
          WATAN TV
        </span>
        <Loader2 className="w-6 h-6 animate-spin text-accent" />
      </div>
    );
  }

  // Luxury Welcome Landing Page (shown first before entering the streaming catalog!)
  if (!authUser && !guestMode) {
    const seen = new Set<string>();
    const previewPool: MediaItem[] = [];
    const candidates = [
      ...featured,
      ...top10,
      ...shelves.flatMap((shelf) => shelf.items.slice(0, 8)),
    ];
    for (const item of candidates) {
      if (!item.posterUrl || seen.has(item.id)) continue;
      seen.add(item.id);
      previewPool.push(item);
      if (previewPool.length >= 36) break;
    }
    return (
      <>
        <WelcomePage
          lang={lang}
          previewItems={previewPool}
          signingIn={signingIn}
          authError={authError}
          onDismissError={() => setAuthError(null)}
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
          onOpenSignIn={() => {
            setAuthError(null);
            setSignInModalOpen(true);
          }}
          onContinueAsGuest={() => {
            setGuestMode(true);
            window.scrollTo({ top: 0 });
          }}
          onChangeLang={handleChangeLang}
        />

        <SignInModal
          open={signInModalOpen}
          lang={lang}
          previewItems={previewPool}
          signingIn={signingIn}
          error={authError}
          onClose={() => setSignInModalOpen(false)}
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
          onContinueAsGuest={() => {
            setGuestMode(true);
            window.scrollTo({ top: 0 });
          }}
          onChangeLang={handleChangeLang}
        />
      </>
    );
  }

  // Authenticated / Guest Streaming Platform
  return (
    <div className="relative min-h-screen flex flex-col bg-[#070709] text-[#f5f5f7]">
      <div aria-hidden="true" className="nf-ambient-wash" />
      <div aria-hidden="true" className="nf-film-grain" />
      <Header
        t={t}
        activeView={activeView}
        profile={authUser ? { id: authUser.uid, name: authUser.displayName || 'User', color: '#e50914', initial: (authUser.displayName || 'U').charAt(0).toUpperCase() } : activeProfile}
        userPhotoUrl={authUser?.photoURL}
        onNavigate={(view) => {
          if (view === 'movies') setBrowseCategory('all');
          setActiveView(view);
        }}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'home' ? (
          <>
            <HeroBanner
              t={t}
              lang={lang}
              items={featured}
              isInMyList={isInMyList}
              isLiked={checkLiked}
              onPlay={handlePlay}
              onDetails={(item) => setSelectedDetail(item)}
              onToggleMyList={handleToggleMyList}
              onToggleLike={handleToggleLike}
              onSurprise={handleSurprise}
            />

            <div className="relative z-10 -mt-8 pb-16">
              {history.length > 0 && (
                <MediaCarousel
                  title={t.continueWatching}
                  lang={lang}
                  seeAllLabel={t.seeAll}
                  stoppedLabel={t.stoppedAt}
                  items={history.map((h) => h.item)}
                  progressMap={progressMap}
                  isInMyList={isInMyList}
                  isLiked={checkLiked}
                  onPlay={handlePlay}
                  onDetails={(item) => setSelectedDetail(item)}
                  onToggleMyList={handleToggleMyList}
                  onToggleLike={handleToggleLike}
                  onRemoveContinue={handleRemoveHistory}
                  onSeeAll={() => setActiveView('history')}
                />
              )}

              {customMedia.length > 0 && (
                <MediaCarousel
                  title={lang === 'ar' ? 'مكتبة WATAN TV الخاصة' : 'WATAN TV Exclusives'}
                  lang={lang}
                  seeAllLabel={t.seeAll}
                  items={customMedia.map(customEntryToMediaItem)}
                  isInMyList={isInMyList}
                  isLiked={checkLiked}
                  onPlay={handlePlay}
                  onDetails={(item) => setSelectedDetail(item)}
                  onToggleMyList={handleToggleMyList}
                  onToggleLike={handleToggleLike}
                  onSeeAll={() => setServersOpen(true)}
                />
              )}

              {top10.length > 0 && (
                <Top10Carousel
                  title={t.top10}
                  lang={lang}
                  items={top10}
                  onPlay={handlePlay}
                  onDetails={(item) => setSelectedDetail(item)}
                />
              )}

              {homeLoading && shelves.length === 0 && (
                <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 flex flex-col gap-10">
                  {Array.from({ length: 3 }).map((_, rowIdx) => (
                    <div key={rowIdx}>
                      <div className="h-7 w-48 bg-white/10 rounded animate-pulse mb-4" />
                      <div className="flex gap-4 overflow-hidden">
                        {Array.from({ length: 6 }).map((__, colIdx) => (
                          <div key={colIdx} className="w-[164px] sm:w-[190px] shrink-0 aspect-[2/3] rounded-xl bg-[#141414] animate-pulse" />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!homeLoading && homeError && shelves.length === 0 && (
                <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-20 text-center">
                  <p className="text-[#f87171] mb-4">{homeError}</p>
                  <button
                    type="button"
                    onClick={() => fetchHome()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-accent text-white rounded-lg cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>{t.retry}</span>
                  </button>
                </div>
              )}

              {shelves.map((shelf) => (
                <MediaCarousel
                  key={shelf.id}
                  title={lang === 'ar' ? shelf.titleAr : shelf.titleEn}
                  lang={lang}
                  seeAllLabel={t.seeAll}
                  items={shelf.items}
                  isInMyList={isInMyList}
                  isLiked={checkLiked}
                  onPlay={handlePlay}
                  onDetails={(item) => setSelectedDetail(item)}
                  onToggleMyList={handleToggleMyList}
                  onToggleLike={handleToggleLike}
                  onSeeAll={() => openShelfCategory(shelf)}
                />
              ))}
            </div>
          </>
        ) : (
          <BrowseView
            view={activeView}
            t={t}
            lang={lang}
            initialCategory={browseCategory}
            myList={myList}
            likedList={likedList}
            history={history}
            isInMyList={isInMyList}
            checkLiked={checkLiked}
            onPlay={handlePlay}
            onDetails={(item) => setSelectedDetail(item)}
            onToggleMyList={handleToggleMyList}
            onToggleLike={handleToggleLike}
            onRemoveHistory={handleRemoveHistory}
            onClearHistory={handleClearHistory}
          />
        )}
      </main>

      <footer className="border-t border-white/8 bg-[#09090b]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9ca3af]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <span className="font-sans text-base font-extrabold text-accent">{t.brand}</span>
            <span aria-hidden="true" className="opacity-30">·</span>
            <span>{t.footerText}</span>
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setActiveView('movies')} className="hover:text-white cursor-pointer">{t.navMovies}</button>
            <button type="button" onClick={() => setActiveView('series')} className="hover:text-white cursor-pointer">{t.navSeries}</button>
            <button type="button" onClick={() => setActiveView('anime')} className="hover:text-white cursor-pointer">{t.navAnime}</button>
            <button type="button" onClick={() => setActiveView('mylist')} className="hover:text-white cursor-pointer">{t.navMyList}</button>
          </div>
        </div>
      </footer>

      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={t.backToTop}
          className={`fixed bottom-6 z-30 w-11 h-11 rounded-full bg-accent hover:bg-accent-hover text-white shadow-xl flex items-center justify-center cursor-pointer ${
            lang === 'ar' ? 'left-6' : 'right-6'
          }`}
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      <SearchOverlay
        open={searchOpen}
        t={t}
        lang={lang}
        onClose={() => setSearchOpen(false)}
        isInMyList={isInMyList}
        isLiked={checkLiked}
        onPlay={handlePlay}
        onDetails={(item) => setSelectedDetail(item)}
        onToggleMyList={handleToggleMyList}
        onToggleLike={handleToggleLike}
      />

      <ProfileModal
        open={profileOpen}
        t={t}
        lang={lang}
        accent={accent}
        authUser={authUser}
        profiles={profiles}
        activeProfile={activeProfile}
        onClose={() => setProfileOpen(false)}
        onSelectProfile={setActiveProfileId}
        onAddProfile={handleAddProfile}
        onChangeAccent={handleChangeAccent}
        onChangeLang={handleChangeLang}
        onNavigate={setActiveView}
        onSignIn={() => setSignInModalOpen(true)}
        onSignOut={handleSignOut}
        onOpenServers={() => setServersOpen(true)}
      />

      <PrivateServersModal
        open={serversOpen}
        lang={lang}
        authUser={authUser}
        entries={customMedia}
        onClose={() => setServersOpen(false)}
        onRefresh={refreshCustomMedia}
        onPlayEntry={(entry) => handlePlay(customEntryToMediaItem(entry))}
      />

      <SignInModal
        open={signInModalOpen}
        lang={lang}
        previewItems={[...featured, ...top10]}
        signingIn={signingIn}
        error={authError}
        onClose={() => setSignInModalOpen(false)}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleRedirectSignIn={handleGoogleRedirectSignIn}
        onContinueAsGuest={() => setSignInModalOpen(false)}
        onChangeLang={handleChangeLang}
      />

      <DetailModal
        item={selectedDetail}
        t={t}
        lang={lang}
        isSaved={selectedDetail ? isInMyList(selectedDetail) : false}
        isLiked={selectedDetail ? checkLiked(selectedDetail) : false}
        isInMyList={isInMyList}
        checkLiked={checkLiked}
        onClose={() => setSelectedDetail(null)}
        onPlay={handlePlay}
        onSelectItem={(m) => setSelectedDetail(m)}
        onToggleMyList={handleToggleMyList}
        onToggleLike={handleToggleLike}
      />

      <VideoPlayerModal
        movie={playingItem}
        t={t}
        initialTime={playingInitialTime}
        isSaved={playingItem ? isInMyList(playingItem) : false}
        onClose={() => setPlayingItem(null)}
        onToggleMyList={handleToggleMyList}
        onProgress={handleProgress}
      />
    </div>
  );
}
