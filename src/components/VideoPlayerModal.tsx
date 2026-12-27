import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Server,
  Settings,
  SkipForward,
  Volume2,
  VolumeX,
  X,
  ListVideo,
} from 'lucide-react';
import Hls from 'hls.js';
import type { MediaItem, MovieDetail } from '../types';
import type { Translations } from '../lib/i18n';
import { getMovieDetail, getNasaFilmDetail } from '../lib/api';
import { formatSeconds } from '../lib/storage';

interface VideoPlayerModalProps {
  movie: MediaItem | null;
  t: Translations;
  initialTime?: number;
  isSaved: boolean;
  onClose: () => void;
  onToggleMyList: (item: MediaItem) => void;
  onProgress: (item: MediaItem, currentTime: number, duration: number) => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export function VideoPlayerModal({
  movie,
  t,
  initialTime = 0,
  isSaved,
  onClose,
  onToggleMyList,
  onProgress,
}: VideoPlayerModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimer = useRef<number | null>(null);
  const appliedInitial = useRef(false);

  const [detail, setDetail] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedSourceIdx, setSelectedSourceIdx] = useState(0);
  const [selectedEpisodeIdx, setSelectedEpisodeIdx] = useState(0);
  const [episodesOpen, setEpisodesOpen] = useState(false);
  const [serverMode, setServerMode] = useState<'direct' | 'embed'>('direct');

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const [resumedBanner, setResumedBanner] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hlsLevels, setHlsLevels] = useState<Array<{ idx: number; label: string }>>([]);
  const [activeHlsLevel, setActiveHlsLevel] = useState<number>(-1);

  const scheduleHide = useCallback(() => {
    setShowControls(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused && !settingsOpen) {
        setShowControls(false);
      }
    }, 3000);
  }, [settingsOpen]);

  useEffect(() => {
    if (!movie) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [movie]);

  useEffect(() => {
    if (!movie) return;
    const controller = new AbortController();
    appliedInitial.current = false;
    setLoading(true);
    setLoadError(null);
    setPlaybackError(false);
    setResumedBanner(false);
    setSelectedSourceIdx(0);
    setSelectedEpisodeIdx(0);
    setEpisodesOpen(false);
    setServerMode('direct');
    setCurrentTime(0);
    setDuration(0);
    setBufferedEnd(0);
    setIsPlaying(false);
    setDetail(null);

    if (movie.source === 'custom' && movie.privateServers && movie.privateServers.length > 0) {
      const firstSrv = movie.privateServers[0];
      setServerMode(firstSrv.type === 'embed' ? 'embed' : 'direct');
      setLoading(false);
      return;
    }

    if (movie.kind === 'anime' && movie.trailerId) {
      setLoading(false);
      return;
    }

    const fetchDetail = movie.source === 'nasa' ? getNasaFilmDetail(movie.id, controller.signal) : getMovieDetail(movie.id, controller.signal);
    fetchDetail
      .then((res) => {
        setDetail(res);
        if (res.videoSources.length === 0) setServerMode('embed');
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setLoadError((err as Error).message || 'Failed to load stream.');
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [movie]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    if (!movie || movie.kind !== 'movie' || serverMode !== 'direct') return;
    const id = window.setInterval(() => {
      const v = videoRef.current;
      if (v && !v.paused && v.duration > 0) onProgress(movie, v.currentTime, v.duration);
    }, 5000);
    return () => window.clearInterval(id);
  }, [movie, serverMode, onProgress]);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
    scheduleHide();
  }, [scheduleHide]);

  const seekBy = useCallback(
    (delta: number) => {
      const v = videoRef.current;
      if (!v || !Number.isFinite(v.duration)) return;
      v.currentTime = Math.min(v.duration, Math.max(0, v.currentTime + delta));
      scheduleHide();
    },
    [scheduleHide]
  );

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    scheduleHide();
  }, [scheduleHide]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
    } catch {
      // ignore
    }
  }, []);

  const togglePiP = useCallback(async () => {
    const v = videoRef.current;
    if (!v || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await v.requestPictureInPicture();
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!movie) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else onClose();
      } else if (movie.kind === 'movie' && serverMode === 'direct') {
        if (e.key === ' ' || e.key.toLowerCase() === 'k') {
          e.preventDefault();
          togglePlay();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          seekBy(10);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          seekBy(-10);
        } else if (e.key.toLowerCase() === 'f') {
          e.preventDefault();
          toggleFullscreen();
        } else if (e.key.toLowerCase() === 'm') {
          e.preventDefault();
          toggleMute();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [movie, serverMode, settingsOpen, onClose, togglePlay, seekBy, toggleFullscreen, toggleMute]);

  const isCustom = Boolean(movie?.source === 'custom' && movie.privateServers?.length);
  const privateServers = isCustom && movie ? movie.privateServers || [] : [];
  const activePrivateServer = isCustom ? privateServers[selectedSourceIdx] || privateServers[0] : null;
  const isAnimeTrailer = Boolean(movie && !isCustom && movie.kind === 'anime' && movie.trailerId);
  const sources = detail?.videoSources || [];
  const episodes = detail?.episodes || [];
  const hasEpisodes = !isCustom && episodes.length >= 2;
  const activeSource = isCustom
    ? activePrivateServer && (activePrivateServer.type === 'direct' || activePrivateServer.type === 'hls')
      ? {
          url: activePrivateServer.url,
          label: `${activePrivateServer.name} · ${activePrivateServer.quality}`,
          format: activePrivateServer.type === 'hls' || /\.m3u8(\?|$)/i.test(activePrivateServer.url) ? 'HLS' : 'MP4',
        }
      : undefined
    : hasEpisodes
      ? episodes[selectedEpisodeIdx] || episodes[0]
      : sources[selectedSourceIdx];
  const isHlsSource = Boolean(
    activeSource?.url &&
      (activeSource.format === 'HLS' || /\.m3u8(\?|$)/i.test(activeSource.url))
  );
  const activeSourceUrl = activeSource?.url || '';

  // Attach hls.js for .m3u8 adaptive 4K/HD streams (with native HLS fallback for Safari/iOS)
  useEffect(() => {
    const video = videoRef.current;
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    setHlsLevels([]);
    setActiveHlsLevel(-1);

    if (
      !movie ||
      loading ||
      isAnimeTrailer ||
      loadError ||
      serverMode !== 'direct' ||
      playbackError ||
      !video ||
      !activeSourceUrl ||
      !isHlsSource
    ) {
      return;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        capLevelToPlayerSize: false,
      });
      hlsRef.current = hls;
      hls.loadSource(activeSourceUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        const levels = data.levels
          .map((lvl, idx) => ({
            idx,
            label: lvl.height ? (lvl.height >= 2160 ? '4K 2160p' : `${lvl.height}p`) : `L${idx + 1}`,
          }))
          .reverse();
        setHlsLevels(levels);
        setActiveHlsLevel(-1);
        video.play().catch(() => {});
      });

      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            hls.destroy();
            hlsRef.current = null;
            setPlaybackError(true);
          }
        }
      });

      return () => {
        hls.destroy();
        if (hlsRef.current === hls) hlsRef.current = null;
      };
    }

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = activeSourceUrl;
      video.play().catch(() => {});
    } else {
      setPlaybackError(true);
    }
  }, [movie, loading, isAnimeTrailer, loadError, serverMode, playbackError, activeSourceUrl, isHlsSource]);

  if (!movie) return null;

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? (bufferedEnd / duration) * 100 : 0;
  const embedUrl = isCustom
    ? activePrivateServer?.type === 'embed'
      ? activePrivateServer.url
      : ''
    : detail?.embedUrl || movie.embedUrl || `https://archive.org/embed/${encodeURIComponent(movie.id)}`;

  const handleNextEpisode = () => {
    if (!hasEpisodes || selectedEpisodeIdx >= episodes.length - 1) return;
    setSelectedEpisodeIdx((idx) => idx + 1);
    setCurrentTime(0);
    setPlaybackError(false);
    scheduleHide();
  };

  const handleClose = () => {
    const v = videoRef.current;
    if (movie.kind === 'movie' && v && v.duration > 0 && v.currentTime > 3) {
      onProgress(movie, v.currentTime, v.duration);
    }
    onClose();
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-black flex flex-col select-none"
      onMouseMove={scheduleHide}
      role="dialog"
      aria-modal="true"
    >
      {/* Top Bar with Server Switcher */}
      <div
        className={`absolute top-0 inset-x-0 z-30 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-8 py-4 bg-gradient-to-b from-black/92 via-black/55 to-transparent transition-opacity duration-200 ${
          showControls || !isPlaying || serverMode === 'embed' || isAnimeTrailer
            ? 'opacity-100'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleClose}
            aria-label={t.close}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              {detail?.title || movie.title}
            </h2>
            <p className="text-xs text-[#d4d4d8] truncate tabular-nums">
              {isAnimeTrailer
                ? t.trailerServer
                : [detail?.year || movie.year, detail?.runtime || movie.runtime, activeSource?.label]
                    .filter(Boolean)
                    .join(' · ')}
            </p>
          </div>
        </div>

        {/* Server Switcher, Episodes & My List */}
        <div className="flex items-center gap-2 shrink-0">
          {!isAnimeTrailer && hasEpisodes && (
            <button
              type="button"
              onClick={() => setEpisodesOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap transition-colors ${
                episodesOpen ? 'bg-accent text-white' : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <ListVideo className="w-4 h-4" />
              <span>{t.episodes} ({episodes.length})</span>
            </button>
          )}

          {isCustom && privateServers.length > 0 && (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-black/70 border border-white/12 max-w-[60vw] overflow-x-auto no-scrollbar">
              <Server className="w-3.5 h-3.5 text-accent mx-1 shrink-0" />
              {privateServers.map((srv, idx) => {
                const active = idx === selectedSourceIdx;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => {
                      setSelectedSourceIdx(idx);
                      setServerMode(srv.type === 'embed' ? 'embed' : 'direct');
                      setPlaybackError(false);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      active ? 'bg-accent text-white' : 'text-[#d4d4d8] hover:text-white'
                    }`}
                  >
                    {srv.name} · {srv.quality}
                  </button>
                );
              })}
            </div>
          )}

          {!isCustom && !isAnimeTrailer && (sources.length > 0 || hasEpisodes) && (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-black/70 border border-white/12">
              <Server className="w-3.5 h-3.5 text-[#9ca3af] mx-1 hidden sm:block" />
              <button
                type="button"
                onClick={() => {
                  setServerMode('direct');
                  setPlaybackError(false);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                  serverMode === 'direct' && !playbackError
                    ? 'bg-accent text-white'
                    : 'text-[#d4d4d8] hover:text-white'
                }`}
              >
                {t.directServer}
              </button>
              <button
                type="button"
                onClick={() => setServerMode('embed')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                  serverMode === 'embed' || playbackError
                    ? 'bg-accent text-white'
                    : 'text-[#d4d4d8] hover:text-white'
                }`}
              >
                {t.embedServer}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onToggleMyList(movie)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-white/10 hover:bg-white/20 rounded-lg cursor-pointer whitespace-nowrap"
          >
            {isSaved ? <Check className="w-4 h-4 text-accent" /> : <Plus className="w-4 h-4" />}
            <span>{isSaved ? t.inMyList : t.myList}</span>
          </button>
        </div>
      </div>

      {/* Resumed Toast */}
      {resumedBanner && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg bg-black/85 border border-white/15 text-xs font-semibold text-white shadow-xl">
          {t.resumedToast} ({formatSeconds(initialTime)})
        </div>
      )}

      {/* Viewport */}
      <div className="relative flex-1 flex items-center justify-center bg-black overflow-hidden">
        {loading && (
          <div className="flex flex-col items-center gap-3 text-[#d4d4d8]">
            <Loader2 className="w-9 h-9 animate-spin text-accent" />
            <p className="text-sm">{t.loading}</p>
          </div>
        )}

        {!loading && isAnimeTrailer && movie.trailerId && (
          <iframe
            src={`https://www.youtube.com/embed/${encodeURIComponent(movie.trailerId)}?autoplay=1&rel=0`}
            title={movie.title}
            className="w-full h-full pt-[72px] border-0 bg-black"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        )}

        {!loading && !isAnimeTrailer && loadError && (
          <div className="max-w-md text-center px-6 flex flex-col items-center gap-4">
            <p className="text-[#f87171]">{loadError}</p>
            <button
              type="button"
              onClick={() => setServerMode('embed')}
              className="px-5 py-2.5 text-sm font-semibold bg-accent hover:bg-accent-hover text-white rounded-lg cursor-pointer"
            >
              {t.embedServer}
            </button>
          </div>
        )}

        {!loading && !isAnimeTrailer && (serverMode === 'embed' || playbackError) && (
          <div className="w-full h-full pt-[72px] flex flex-col">
            <iframe
              src={embedUrl}
              title={movie.title}
              className="w-full flex-1 border-0 bg-black"
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
            />
            {detail?.archivePageUrl && (
              <div className="px-5 py-2.5 bg-[#141414] border-t border-white/10 flex items-center justify-between text-xs text-[#9ca3af]">
                <span>{t.embedServer}</span>
                <a
                  href={detail.archivePageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-white hover:text-accent transition-colors"
                >
                  <span>{t.openSource}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>
        )}

        {!loading && !isAnimeTrailer && !loadError && serverMode === 'direct' && !playbackError && activeSource && (
          <>
            <video
              ref={videoRef}
              key={activeSource.url}
              src={isHlsSource ? undefined : activeSource.url}
              poster={detail?.posterUrl || movie.posterUrl}
              autoPlay
              playsInline
              className="w-full h-full object-contain bg-black cursor-pointer"
              onClick={togglePlay}
              onDoubleClick={toggleFullscreen}
              onPlay={() => setIsPlaying(true)}
              onPause={() => {
                setIsPlaying(false);
                setShowControls(true);
              }}
              onWaiting={() => setIsBuffering(true)}
              onCanPlay={() => setIsBuffering(false)}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                setDuration(v.duration || 0);
                v.playbackRate = playbackRate;
                v.volume = volume;
                v.muted = muted;
                if (!appliedInitial.current && initialTime > 3 && initialTime < v.duration - 10) {
                  v.currentTime = initialTime;
                  appliedInitial.current = true;
                  setResumedBanner(true);
                  window.setTimeout(() => setResumedBanner(false), 3600);
                }
              }}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                setCurrentTime(v.currentTime);
                if (v.buffered.length > 0) setBufferedEnd(v.buffered.end(v.buffered.length - 1));
              }}
              onEnded={() => {
                if (hasEpisodes && selectedEpisodeIdx < episodes.length - 1) {
                  handleNextEpisode();
                }
              }}
              onError={() => {
                if (hasEpisodes && selectedEpisodeIdx < episodes.length - 1) {
                  setPlaybackError(true);
                } else if (selectedSourceIdx < sources.length - 1) {
                  setSelectedSourceIdx((idx) => idx + 1);
                } else {
                  setPlaybackError(true);
                }
              }}
            />

            {/* Floating Episodes Drawer for Arabic Series / Multi-Episode Collections */}
            {episodesOpen && hasEpisodes && (
              <div className="absolute top-20 bottom-24 right-4 z-40 w-72 sm:w-80 rounded-2xl bg-[#121215]/96 backdrop-blur-xl border border-white/15 shadow-2xl flex flex-col overflow-hidden">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                  <span className="text-sm font-bold text-white">{t.episodes}</span>
                  <button
                    type="button"
                    onClick={() => setEpisodesOpen(false)}
                    className="text-white/70 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-white/8">
                  {episodes.map((ep, idx) => {
                    const active = idx === selectedEpisodeIdx;
                    return (
                      <button
                        key={ep.url}
                        type="button"
                        onClick={() => {
                          setSelectedEpisodeIdx(idx);
                          setCurrentTime(0);
                          setPlaybackError(false);
                          setEpisodesOpen(false);
                        }}
                        className={`w-full text-start px-4 py-3 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active ? 'bg-accent/20 text-white' : 'text-[#d4d4d8] hover:bg-white/8'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">
                            {idx + 1}. {ep.label}
                          </p>
                          {ep.sizeMB && <p className="text-[11px] text-[#9ca3af] font-mono">{ep.sizeMB}MB</p>}
                        </div>
                        {active && <Play className="w-3.5 h-3.5 text-accent fill-current shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {isBuffering && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <Loader2 className="w-11 h-11 animate-spin text-white" />
              </div>
            )}

            {!isPlaying && !isBuffering && (
              <button
                type="button"
                onClick={togglePlay}
                aria-label="Play"
                className="absolute inset-0 flex items-center justify-center bg-black/20 cursor-pointer"
              >
                <span className="w-20 h-20 rounded-full bg-accent hover:bg-accent-hover text-white flex items-center justify-center shadow-2xl transition-transform hover:scale-105">
                  <Play className="w-9 h-9 fill-current" />
                </span>
              </button>
            )}

            {/* Controls */}
            <div
              className={`absolute bottom-0 inset-x-0 z-30 px-4 sm:px-8 pb-5 pt-16 bg-gradient-to-t from-black/92 via-black/55 to-transparent transition-opacity duration-200 ${
                showControls || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
              dir="ltr"
            >
              <div className="relative flex items-center h-6 mb-2">
                <div className="absolute inset-x-0 h-1 rounded-full bg-white/25 overflow-hidden pointer-events-none">
                  <div className="absolute inset-y-0 left-0 bg-white/35" style={{ width: `${bufferedPct}%` }} />
                  <div className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${progressPct}%` }} />
                </div>
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.5}
                  value={currentTime}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setCurrentTime(val);
                    if (videoRef.current) videoRef.current.currentTime = val;
                  }}
                  aria-label="Seek"
                  className="cinema-slider relative w-full h-6 z-10"
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 sm:gap-3">
                  <button type="button" onClick={togglePlay} className="w-10 h-10 rounded-full hover:bg-white/15 flex items-center justify-center text-white cursor-pointer">
                    {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                  </button>
                  <button type="button" onClick={() => seekBy(-10)} className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center text-white cursor-pointer">
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => seekBy(10)} className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center text-white cursor-pointer">
                    <RotateCw className="w-4 h-4" />
                  </button>
                  {hasEpisodes && selectedEpisodeIdx < episodes.length - 1 && (
                    <button
                      type="button"
                      onClick={handleNextEpisode}
                      title="Next Episode"
                      className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                  )}
                  <div className="hidden sm:flex items-center gap-2">
                    <button type="button" onClick={toggleMute} className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center text-white cursor-pointer">
                      {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={muted ? 0 : volume}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setVolume(val);
                        setMuted(val === 0);
                        if (videoRef.current) {
                          videoRef.current.volume = val;
                          videoRef.current.muted = val === 0;
                        }
                      }}
                      className="cinema-slider w-20 bg-white/25 rounded-full h-1"
                    />
                  </div>
                  <span className="font-mono text-xs text-[#e5e5e5] tabular-nums ml-1">
                    {formatSeconds(currentTime)} / {formatSeconds(duration)}
                  </span>
                </div>

                <div className="relative flex items-center gap-1 sm:gap-2">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setSettingsOpen((v) => !v)}
                      className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                    {settingsOpen && (
                      <div className="absolute bottom-12 right-0 w-56 rounded-xl bg-[#141414]/96 backdrop-blur-md border border-white/15 p-3 shadow-2xl">
                        <p className="text-xs font-medium text-[#9ca3af] mb-2">Speed</p>
                        <div className="flex flex-wrap gap-1 mb-3">
                          {SPEEDS.map((sp) => (
                            <button
                              key={sp}
                              type="button"
                              onClick={() => {
                                setPlaybackRate(sp);
                                if (videoRef.current) videoRef.current.playbackRate = sp;
                              }}
                              className={`px-2.5 py-1 text-xs rounded-md font-mono cursor-pointer ${
                                playbackRate === sp ? 'bg-accent text-white' : 'bg-white/8 text-[#e5e5e5] hover:bg-white/16'
                              }`}
                            >
                              {sp}x
                            </button>
                          ))}
                        </div>
                        {isHlsSource && hlsLevels.length > 0 && (
                          <>
                            <p className="text-xs font-medium text-[#9ca3af] mb-2 border-t border-white/10 pt-2">
                              HLS Quality
                            </p>
                            <div className="flex flex-col gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  if (hlsRef.current) hlsRef.current.currentLevel = -1;
                                  setActiveHlsLevel(-1);
                                  setSettingsOpen(false);
                                }}
                                className={`flex items-center justify-between px-2.5 py-1.5 text-xs rounded-md cursor-pointer ${
                                  activeHlsLevel === -1 ? 'bg-white/15 text-white font-semibold' : 'text-[#d4d4d8] hover:bg-white/8'
                                }`}
                              >
                                <span>Auto (Adaptive)</span>
                              </button>
                              {hlsLevels.map((lvl) => (
                                <button
                                  key={lvl.idx}
                                  type="button"
                                  onClick={() => {
                                    if (hlsRef.current) hlsRef.current.currentLevel = lvl.idx;
                                    setActiveHlsLevel(lvl.idx);
                                    setSettingsOpen(false);
                                  }}
                                  className={`flex items-center justify-between px-2.5 py-1.5 text-xs rounded-md cursor-pointer ${
                                    activeHlsLevel === lvl.idx ? 'bg-white/15 text-white font-semibold' : 'text-[#d4d4d8] hover:bg-white/8'
                                  }`}
                                >
                                  <span>{lvl.label}</span>
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                        {!isHlsSource && sources.length > 1 && (
                          <>
                            <p className="text-xs font-medium text-[#9ca3af] mb-2 border-t border-white/10 pt-2">Quality</p>
                            <div className="flex flex-col gap-1">
                              {sources.map((src, idx) => (
                                <button
                                  key={src.url}
                                  type="button"
                                  onClick={() => {
                                    const saved = videoRef.current?.currentTime || 0;
                                    setSelectedSourceIdx(idx);
                                    setSettingsOpen(false);
                                    if (saved > 3) {
                                      setTimeout(() => {
                                        if (videoRef.current) videoRef.current.currentTime = saved;
                                      }, 300);
                                    }
                                  }}
                                  className={`flex items-center justify-between px-2.5 py-1.5 text-xs rounded-md cursor-pointer ${
                                    selectedSourceIdx === idx ? 'bg-white/15 text-white font-semibold' : 'text-[#d4d4d8] hover:bg-white/8'
                                  }`}
                                >
                                  <span>{src.label}</span>
                                  {src.sizeMB && <span className="text-[#9ca3af] font-mono">{src.sizeMB}MB</span>}
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
                    <button type="button" onClick={togglePiP} className="hidden sm:flex w-9 h-9 rounded-full hover:bg-white/15 items-center justify-center text-white cursor-pointer">
                      <PictureInPicture2 className="w-4 h-4" />
                    </button>
                  )}

                  <button type="button" onClick={toggleFullscreen} className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center text-white cursor-pointer">
                    {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
