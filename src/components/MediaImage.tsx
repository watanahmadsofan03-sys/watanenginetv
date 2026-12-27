import { useState } from 'react';
import { Film } from 'lucide-react';

const FALLBACK_POSTER = '/src/assets/images/classic_poster_fallback_1798048379758.jpg';

interface MediaImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackSrc?: string;
  eager?: boolean;
}

export function MediaImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackSrc = FALLBACK_POSTER,
  eager = false,
}: MediaImageProps) {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'empty'>(src ? 'primary' : 'fallback');

  if (stage === 'empty') {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center gap-3 p-4 text-center bg-gradient-to-br from-[#1C1C23] via-[#141419] to-[#0B0B0E] text-[#A1A1AA]"
        role="img"
        aria-label={alt}
      >
        <Film className="w-8 h-8 opacity-45" strokeWidth={1.5} />
        <span className="text-xs font-medium line-clamp-2 leading-relaxed">{alt}</span>
      </div>
    );
  }

  const currentSrc = stage === 'primary' ? src : fallbackSrc;

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        if (stage === 'primary' && fallbackSrc && fallbackSrc !== src) {
          setStage('fallback');
        } else {
          setStage('empty');
        }
      }}
    />
  );
}
