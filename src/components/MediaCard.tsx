import { Check, Heart, Info, Play, Plus, X } from 'lucide-react';
import type { AppLang, MediaItem } from '../types';
import { formatSeconds } from '../lib/storage';
import { MediaImage } from './MediaImage';

interface MediaCardProps {
  item: MediaItem;
  lang: AppLang;
  isSaved: boolean;
  isLiked?: boolean;
  stoppedLabel?: string;
  progress?: { currentTime: number; duration: number };
  onPlay: (item: MediaItem) => void;
  onDetails: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleLike?: (item: MediaItem) => void;
  onRemoveContinue?: () => void;
  layout?: 'carousel' | 'grid';
}

export function MediaCard({
  item,
  lang,
  isSaved,
  isLiked = false,
  stoppedLabel = 'Stopped at',
  progress,
  onPlay,
  onDetails,
  onToggleMyList,
  onToggleLike,
  onRemoveContinue,
  layout = 'carousel',
}: MediaCardProps) {
  const pct =
    progress && progress.duration > 0
      ? Math.min(100, Math.max(2, (progress.currentTime / progress.duration) * 100))
      : 0;

  const metaParts: string[] = [];
  if (item.year && item.year !== '—') metaParts.push(item.year);
  if (item.genres[0]) metaParts.push(item.genres[0]);
  if (item.rating) metaParts.push(`★ ${item.rating.toFixed(1)}`);

  return (
    <article
      className={`group flex flex-col shrink-0 ${
        layout === 'carousel' ? 'w-[164px] sm:w-[190px] lg:w-[208px]' : 'w-full'
      }`}
    >
      <div className="nf-card-luxe relative aspect-[2/3] w-full rounded-xl bg-[#121216] border border-white/10 group-hover:-translate-y-1.5">
        <button
          type="button"
          onClick={() => (item.kind === 'movie' && item.source !== 'imdb' ? onPlay(item) : onDetails(item))}
          className="block w-full h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 ring-accent"
          aria-label={item.title}
        >
          <MediaImage
            src={item.posterUrl}
            alt={item.title}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-108"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/22 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-250 flex items-center justify-center">
            <span
              className="w-13 h-13 rounded-full bg-accent text-white flex items-center justify-center transform scale-75 group-hover:scale-100 transition-transform duration-250 border border-white/25"
              style={{ boxShadow: '0 10px 28px var(--nf-accent-glow)' }}
            >
              {(item.kind === 'movie' && item.source !== 'imdb') || (item.kind === 'anime' && item.trailerId) ? (
                <Play className="w-5 h-5 fill-current" />
              ) : (
                <Info className="w-5 h-5" />
              )}
            </span>
          </div>
        </button>

        {/* Quick My List & Like actions */}
        <div
          className={`absolute top-2.5 flex flex-col gap-1.5 ${
            lang === 'ar' ? 'left-2.5' : 'right-2.5'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMyList(item);
            }}
            aria-label="My List"
            className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-opacity duration-150 cursor-pointer ${
              isSaved
                ? 'bg-accent text-white opacity-100'
                : 'bg-black/65 text-white border border-white/15 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-black/85'
            }`}
          >
            {isSaved ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          </button>

          {onToggleLike && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike(item);
              }}
              aria-label="Like"
              className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-opacity duration-150 cursor-pointer ${
                isLiked
                  ? 'bg-black/80 text-accent border border-white/20 opacity-100'
                  : 'bg-black/65 text-white border border-white/15 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-black/85'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        {onRemoveContinue && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemoveContinue();
            }}
            aria-label="Remove"
            className={`absolute top-2.5 w-8 h-8 rounded-full flex items-center justify-center bg-black/65 text-white border border-white/15 opacity-0 group-hover:opacity-100 hover:bg-black/85 transition-opacity cursor-pointer ${
              lang === 'ar' ? 'right-2.5' : 'left-2.5'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {progress && pct > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
            <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>

      <div className="pt-2.5 flex flex-col gap-0.5 min-w-0">
        <button
          type="button"
          onClick={() => onDetails(item)}
          className="text-start text-[14px] sm:text-[15px] font-semibold text-[#f5f5f7] hover:text-white line-clamp-1 transition-colors cursor-pointer"
          title={item.title}
        >
          {item.title}
        </button>

        <div className="flex items-center gap-1.5 text-xs text-[#9ca3af] tabular-nums truncate">
          {progress && progress.currentTime > 0 ? (
            <span>
              {stoppedLabel} {formatSeconds(progress.currentTime)}
            </span>
          ) : (
            metaParts.map((part, idx) => (
              <span key={`${part}-${idx}`} className="inline-flex items-center gap-1.5 shrink-0">
                {idx > 0 && <span aria-hidden="true" className="opacity-40">·</span>}
                <span>{part}</span>
              </span>
            ))
          )}
        </div>
      </div>
    </article>
  );
}
