interface WatanLogoProps {
  compact?: boolean;
  className?: string;
}

export function WatanLogo({ compact = false, className = '' }: WatanLogoProps) {
  return (
    <span
      dir="ltr"
      className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}
    >
      {/* Iconic dark-crimson glass monogram badge */}
      <span
        className={`relative flex items-center justify-center rounded-xl border border-white/15 shrink-0 ${
          compact ? 'w-8 h-8' : 'w-9 h-9'
        }`}
        style={{
          background: 'linear-gradient(145deg, rgba(var(--nf-accent-rgb), 0.28) 0%, #140b0e 58%, #09080a 100%)',
          boxShadow: '0 6px 20px -6px var(--nf-accent-glow), inset 0 1px 0 rgba(255,255,255,0.16)',
        }}
      >
        <svg
          viewBox="0 0 28 28"
          className={compact ? 'w-4 h-4' : 'w-[18px] h-[18px]'}
          aria-hidden="true"
        >
          <path
            d="M3.2 6.2H7.6L10.3 17.8L13.1 8.4H15L17.8 17.8L20.5 6.2H24.8L19.8 22.6H16L14 15.2L12 22.6H8.2L3.2 6.2Z"
            fill="var(--nf-accent)"
          />
          <path
            d="M14 11.4L16.3 15.1H11.7L14 11.4Z"
            fill="#ffffff"
            fillOpacity="0.92"
          />
        </svg>
      </span>

      {/* Two-tone crisp wordmark matching reference: WATAN (white) + TV (accent) */}
      <span
        className={`font-sans font-extrabold tracking-[-0.03em] uppercase leading-none ${
          compact ? 'text-lg' : 'text-[20px] sm:text-[22px]'
        }`}
      >
        <span className="text-white">WATAN</span>
        <span
          className="text-accent ml-1"
          style={{ textShadow: '0 0 22px var(--nf-accent-glow)' }}
        >
          TV
        </span>
      </span>
    </span>
  );
}
