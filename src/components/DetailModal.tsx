import { useEffect, useState } from 'react';
import { Check, ExternalLink, Heart, Loader2, Play, Plus, Tv, X } from 'lucide-react';
import type { AnimeDetail, AppLang, CatalogDetail, MediaItem, MovieDetail, SeriesDetail, YouTubeOfficialItem } from '../types';
import type { Translations } from '../lib/i18n';
import { getAnimeDetail, getCatalogDetail, getMovieDetail, getNasaFilmDetail, getOfficialYouTubeVideos, getSeriesDetail } from '../lib/api';
import { formatDownloads } from '../lib/storage';
import { MediaImage } from './MediaImage';
import { MediaCard } from './MediaCard';

interface DetailModalProps {
  item: MediaItem | null;
  t: Translations;
  lang: AppLang;
  isSaved: boolean;
  isLiked: boolean;
  isInMyList: (item: MediaItem) => boolean;
  checkLiked: (item: MediaItem) => boolean;
  onClose: () => void;
  onPlay: (item: MediaItem) => void;
  onSelectItem: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleLike: (item: MediaItem) => void;
}

export function DetailModal({
  item,
  t,
  lang,
  isSaved,
  isLiked,
  isInMyList,
  checkLiked,
  onClose,
  onPlay,
  onSelectItem,
  onToggleMyList,
  onToggleLike,
}: DetailModalProps) {
  const [movieDetail, setMovieDetail] = useState<MovieDetail | null>(null);
  const [catalogDetail, setCatalogDetail] = useState<CatalogDetail | null>(null);
  const [seriesDetail, setSeriesDetail] = useState<SeriesDetail | null>(null);
  const [animeDetail, setAnimeDetail] = useState<AnimeDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [showTrailer, setShowTrailer] = useState(false);
  const [activeYt, setActiveYt] = useState<YouTubeOfficialItem | null>(null);
  const [extraYtVideos, setExtraYtVideos] = useState<YouTubeOfficialItem[]>([]);

  useEffect(() => {
    if (!item) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [item, onClose]);

  useEffect(() => {
    if (!item) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setMovieDetail(null);
    setCatalogDetail(null);
    setSeriesDetail(null);
    setAnimeDetail(null);
    setShowTrailer(false);
    setActiveYt(null);
    setExtraYtVideos([]);
    setSelectedSeason(1);

    if (item.source === 'custom') {
      setLoading(false);
      return;
    }

    const request =
      item.source === 'imdb'
        ? getCatalogDetail(item, controller.signal).then((d) => setCatalogDetail(d))
        : item.source === 'nasa'
          ? getNasaFilmDetail(item.id, controller.signal).then((d) => setMovieDetail(d))
          : item.kind === 'movie'
            ? getMovieDetail(item.id, controller.signal).then((d) => setMovieDetail(d))
            : item.kind === 'anime'
              ? getAnimeDetail(item.id, controller.signal).then((d) => setAnimeDetail(d))
              : getSeriesDetail(item.id, controller.signal).then((d) => {
                  setSeriesDetail(d);
                  setSelectedSeason(d.episodes[0]?.season || 1);
                });

    if (item.source !== 'imdb') {
      getOfficialYouTubeVideos(item.title, item.year, controller.signal)
        .then((res) => setExtraYtVideos(res.items || []))
        .catch(() => {});
    }

    request
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError((err as Error).message || 'Failed to load details.');
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [item]);

  if (!item) return null;

  const isCatalog = item.source === 'imdb';
  const title = catalogDetail?.title || movieDetail?.title || seriesDetail?.title || animeDetail?.title || item.title;
  const description =
    catalogDetail?.description || movieDetail?.description || seriesDetail?.description || animeDetail?.description || item.description;
  const year = catalogDetail?.year || movieDetail?.year || seriesDetail?.year || animeDetail?.year || item.year;
  const runtime = movieDetail?.runtime || seriesDetail?.runtime || animeDetail?.runtime || item.runtime;
  const rating = seriesDetail?.rating ?? animeDetail?.rating ?? item.rating;
  const genres = catalogDetail?.genres || movieDetail?.genres || seriesDetail?.genres || animeDetail?.genres || item.genres;
  const youtubeVideos = catalogDetail?.youtubeVideos?.length ? catalogDetail.youtubeVideos : extraYtVideos;
  const trailerId = catalogDetail?.trailerId || animeDetail?.trailerId || item.trailerId || youtubeVideos[0]?.videoId;
  const playingVideoId = activeYt?.videoId || (showTrailer ? trailerId : undefined);
  const views = formatDownloads(item.downloads, lang);

  const seasons = seriesDetail
    ? Array.from(new Set(seriesDetail.episodes.map((e) => e.season))).sort((a, b) => a - b)
    : [];
  const filteredEpisodes = seriesDetail
    ? seriesDetail.episodes.filter((e) => e.season === selectedSeason)
    : [];

  const castList = seriesDetail?.cast || animeDetail?.cast || [];
  const recommendations = animeDetail?.recommendations || [];

  const metaParts: string[] = [];
  if (year && year !== '—') metaParts.push(year);
  if (runtime) metaParts.push(runtime);
  if (animeDetail?.episodesCount) metaParts.push(`${animeDetail.episodesCount} ep`);
  if (rating) metaParts.push(`★ ${rating.toFixed(1)}`);
  if (views) metaParts.push(views);
  if (seriesDetail?.status || animeDetail?.status) metaParts.push(String(seriesDetail?.status || animeDetail?.status));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/84 backdrop-blur-md overflow-y-auto flex items-start justify-center p-3 sm:p-8"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="nf-modal-in relative w-full max-w-4xl bg-[#0f0f13] border border-white/14 rounded-2xl overflow-hidden shadow-[0_36px_100px_-16px_rgba(0,0,0,0.95),0_0_50px_-12px_var(--nf-accent-glow)] my-4 sm:my-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className={`absolute top-4 z-20 w-10 h-10 rounded-full bg-black/70 hover:bg-black border border-white/15 text-white flex items-center justify-center cursor-pointer ${
            lang === 'ar' ? 'left-4' : 'right-4'
          }`}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Backdrop or Standard YouTube Embed Player (full YouTube branding & controls preserved) */}
        <div className="relative aspect-[16/9] max-h-[420px] w-full bg-[#0b0b0d] overflow-hidden">
          {playingVideoId ? (
            <iframe
              src={`https://www.youtube.com/embed/${encodeURIComponent(playingVideoId)}?autoplay=1&rel=0`}
              title={activeYt?.title || `${title} — YouTube`}
              className="w-full h-full border-0"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
          ) : (
            <>
              <MediaImage
                src={item.backdropUrl || item.posterUrl}
                alt={title}
                fallbackSrc="/src/assets/images/hero_cinema_backdrop_1798048377985.jpg"
                className="w-full h-full object-cover object-center opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/50 to-transparent" />

              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 flex flex-col items-start">
                <h2 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight mb-2.5">
                  {title}
                </h2>

                {metaParts.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#e5e5e5] tabular-nums mb-5">
                    {metaParts.map((part, idx) => (
                      <span key={`${part}-${idx}`} className="inline-flex items-center gap-2.5">
                        {idx > 0 && <span aria-hidden="true" className="text-white/35">·</span>}
                        <span>{part}</span>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  {((item.kind === 'movie' && !isCatalog) || item.source === 'custom') && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onPlay(item);
                      }}
                      className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>
                        {item.source === 'custom' && item.privateServers?.length
                          ? `${t.playNow} · ${item.privateServers.length} ${lang === 'ar' ? 'سيرفر' : 'Servers'}`
                          : t.playNow}
                      </span>
                    </button>
                  )}

                  {isCatalog && catalogDetail?.freeStreamId && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onPlay({
                          ...item,
                          id: catalogDetail.freeStreamId!,
                          source: 'archive',
                          title: catalogDetail.freeStreamTitle || item.title,
                        });
                      }}
                      className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>{lang === 'ar' ? 'مشاهدة النسخة الكاملة مجاناً' : 'Watch Free Full Movie'}</span>
                    </button>
                  )}

                  {trailerId && (
                    <button
                      type="button"
                      onClick={() => setShowTrailer(true)}
                      className={`inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-white rounded-lg transition-colors cursor-pointer ${
                        isCatalog && catalogDetail?.freeStreamId
                          ? 'bg-white/15 hover:bg-white/25 border border-white/15'
                          : 'bg-accent hover:bg-accent-hover'
                      }`}
                    >
                      <Tv className="w-4 h-4" />
                      <span>{isCatalog ? (lang === 'ar' ? 'تشغيل الإعلان الرسمي HD' : 'Watch Official Trailer HD') : t.watchTrailer}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleMyList(item)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-white/14 hover:bg-white/22 border border-white/15 rounded-lg transition-colors cursor-pointer"
                  >
                    {isSaved ? <Check className="w-4 h-4 text-accent" /> : <Plus className="w-4 h-4" />}
                    <span>{isSaved ? t.inMyList : t.myList}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleLike(item)}
                    aria-label={t.navLiked}
                    className="inline-flex items-center justify-center w-10 h-10 text-white bg-white/12 hover:bg-white/22 border border-white/15 rounded-lg transition-colors cursor-pointer"
                  >
                    <Heart className={`w-4 h-4 ${isLiked ? 'fill-current text-accent' : ''}`} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Clear YouTube Attribution bar whenever YouTube player is active */}
        {playingVideoId && (
          <div className="px-6 py-2.5 bg-[#0b0b0d] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#ff0000] text-white shrink-0">
                YouTube
              </span>
              <span className="text-xs font-medium text-[#d4d4d8] truncate">
                {activeYt ? `${activeYt.channelTitle} · ${activeYt.title}` : title}
              </span>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <a
                href={`https://www.youtube.com/watch?v=${encodeURIComponent(playingVideoId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-[#9ca3af] hover:text-white transition-colors"
              >
                <span>{lang === 'ar' ? 'فتح على YouTube' : 'Open on YouTube'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => {
                  setShowTrailer(false);
                  setActiveYt(null);
                }}
                className="text-xs font-semibold text-accent hover:underline cursor-pointer"
              >
                {t.hideTrailer}
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="p-5 sm:p-8 flex flex-col gap-7">
          {loading && (
            <div className="flex items-center gap-2 text-sm text-[#9ca3af]">
              <Loader2 className="w-4 h-4 animate-spin text-accent" />
              <span>{t.loading}</span>
            </div>
          )}

          {error && <p className="text-sm text-[#f87171]">{error}</p>}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-8">
              <h3 className="text-base font-bold text-white mb-2">{t.story}</h3>
              <p className="text-sm sm:text-[15px] text-[#d4d4d8] leading-[1.8]">{description}</p>
            </div>

            <div className={`md:col-span-4 flex flex-col gap-3 text-sm border-t md:border-t-0 pt-4 md:pt-0 border-white/10 ${lang === 'ar' ? 'md:border-r md:pr-6' : 'md:border-l md:pl-6'}`}>
              {genres.length > 0 && (
                <div>
                  <span className="text-[#9ca3af] block text-xs mb-0.5">{t.genres}</span>
                  <span className="text-white">{genres.join(', ')}</span>
                </div>
              )}
              {(movieDetail?.director || seriesDetail?.network || animeDetail?.studio || catalogDetail?.stars || item.creator) && (
                <div>
                  <span className="text-[#9ca3af] block text-xs mb-0.5">
                    {isCatalog ? (lang === 'ar' ? 'النجوم' : 'Starring') : item.kind === 'movie' ? t.director : item.kind === 'anime' ? t.studio : t.network}
                  </span>
                  <span className="text-white">
                    {movieDetail?.director || seriesDetail?.network || animeDetail?.studio || catalogDetail?.stars || item.creator}
                  </span>
                </div>
              )}
              {isCatalog && (
                <div className="pt-1 flex flex-col gap-1.5">
                  <span className="text-[#9ca3af] block text-xs">
                    {lang === 'ar' ? 'منصات العرض الرسمية' : 'Where to Watch'}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(catalogDetail?.watchLinks || []).map((wl) => (
                      <a
                        key={wl.label}
                        href={wl.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-white/10 hover:bg-white/20 rounded-md transition-colors"
                      >
                        <span>{wl.label}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                    {catalogDetail?.wikiUrl && (
                      <a
                        href={catalogDetail.wikiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-white/10 hover:bg-white/20 rounded-md transition-colors"
                      >
                        <span>Wikipedia</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}
              {!isCatalog && (movieDetail?.archivePageUrl || seriesDetail?.officialSite || animeDetail?.officialSite) && (
                <a
                  href={movieDetail?.archivePageUrl || seriesDetail?.officialSite || animeDetail?.officialSite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#9ca3af] hover:text-accent transition-colors mt-1"
                >
                  <span>{item.kind === 'movie' ? t.openSource : t.officialSite}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          {/* Official Verified YouTube Videos & Trailers (Standard Player + Clear Attribution) */}
          {youtubeVideos.length > 0 && (
            <section className="border-t border-white/10 pt-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white">
                    {lang === 'ar' ? 'على YouTube (قنوات رسمية وإعلانات)' : 'On YouTube (Official Channels & Trailers)'}
                  </h3>
                </div>
                <a
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                    `${title} ${year && year !== '—' ? year : ''} official`.trim()
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-[#9ca3af] hover:text-white transition-colors"
                >
                  <span>{lang === 'ar' ? 'المزيد على YouTube' : 'More on YouTube'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {youtubeVideos.map((vid) => {
                  const isActive = playingVideoId === vid.videoId;
                  return (
                    <button
                      key={vid.videoId}
                      type="button"
                      onClick={() => {
                        setActiveYt(vid);
                        setShowTrailer(true);
                      }}
                      className={`group text-start rounded-xl overflow-hidden bg-[#1a1a1f] border transition-colors cursor-pointer ${
                        isActive ? 'border-accent' : 'border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="relative aspect-video bg-black overflow-hidden">
                        <img
                          src={vid.thumbnailUrl}
                          alt={vid.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-black/30 group-hover:bg-black/15 flex items-center justify-center transition-colors">
                          <span className="w-10 h-10 rounded-full bg-[#ff0000]/90 text-white flex items-center justify-center shadow-lg">
                            <Play className="w-4 h-4 fill-current" />
                          </span>
                        </div>
                        {vid.durationText && (
                          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 text-[10px] font-semibold bg-black/80 text-white rounded tabular-nums">
                            {vid.durationText}
                          </span>
                        )}
                      </div>
                      <div className="p-3">
                        <p className="text-xs font-semibold text-white line-clamp-2 leading-snug mb-1">
                          {vid.title}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#9ca3af] truncate">
                          <span className="text-[#f87171] font-semibold shrink-0">YouTube</span>
                          <span>·</span>
                          <span className="truncate">{vid.channelTitle}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Cast / Characters */}
          {castList.length > 0 && (
            <section className="border-t border-white/10 pt-6">
              <h3 className="text-lg font-bold text-white mb-4">{t.cast}</h3>
              <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
                {castList.map((member) => (
                  <div key={`${member.id}-${member.character}`} className="w-24 shrink-0 text-center">
                    <div className="w-20 h-20 mx-auto rounded-full overflow-hidden bg-[#1e1e24] border border-white/10 mb-2">
                      <MediaImage src={member.imageUrl} alt={member.name} className="w-full h-full object-cover" />
                    </div>
                    <p className="text-xs font-medium text-white line-clamp-1">{member.name}</p>
                    <p className="text-[11px] text-[#9ca3af] line-clamp-1 mt-0.5">{member.character}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TV Series Episodes */}
          {seriesDetail && filteredEpisodes.length > 0 && (
            <section className="border-t border-white/10 pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="text-lg font-bold text-white">{t.episodes}</h3>
                {seasons.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {seasons.slice(0, 10).map((season) => (
                      <button
                        key={season}
                        type="button"
                        onClick={() => setSelectedSeason(season)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer tabular-nums transition-colors ${
                          selectedSeason === season
                            ? 'bg-accent text-white'
                            : 'bg-white/8 text-[#d4d4d8] hover:bg-white/16'
                        }`}
                      >
                        {t.season} {season}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col divide-y divide-white/8">
                {filteredEpisodes.slice(0, 16).map((ep) => (
                  <div key={ep.id} className="py-3.5 flex flex-col sm:flex-row gap-4 items-start">
                    <div className="w-full sm:w-36 aspect-video rounded-lg overflow-hidden bg-[#1e1e24] shrink-0">
                      <MediaImage src={ep.imageUrl || item.backdropUrl} alt={ep.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-3 mb-1">
                        <h4 className="text-sm sm:text-base font-semibold text-white truncate">
                          {ep.number}. {ep.name}
                        </h4>
                        <span className="text-xs text-[#9ca3af] tabular-nums shrink-0">
                          {ep.runtime ? `${ep.runtime}m` : ''}
                          {ep.rating ? ` · ★ ${ep.rating.toFixed(1)}` : ''}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#9ca3af] leading-relaxed line-clamp-2">{ep.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Anime Recommendations ("More Like This") */}
          {recommendations.length > 0 && (
            <section className="border-t border-white/10 pt-6">
              <h3 className="text-lg font-bold text-white mb-4">{t.recommendations}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                {recommendations.slice(0, 5).map((rec) => (
                  <MediaCard
                    key={`rec-${rec.kind}-${rec.id}`}
                    item={rec}
                    lang={lang}
                    layout="grid"
                    isSaved={isInMyList(rec)}
                    isLiked={checkLiked(rec)}
                    onPlay={onSelectItem}
                    onDetails={onSelectItem}
                    onToggleMyList={onToggleMyList}
                    onToggleLike={onToggleLike}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
