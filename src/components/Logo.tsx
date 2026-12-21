import { cn } from '@/lib/utils'

export function Logo({
  className,
  showWordmark = true,
  animated = false,
}: {
  className?: string
  showWordmark?: boolean
  animated?: boolean
}) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg
        viewBox="0 0 36 36"
        className="h-9 w-9 shrink-0"
        role="img"
        aria-label="DMGo"
        focusable="false"
      >
        <defs>
          <linearGradient id="dmgo-mark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0d9488" />
            <stop offset="58%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="11" fill="url(#dmgo-mark)" />
        {/* Balão de comentário + avião de papel (DM) */}
        <path
          d="M8.5 12.6A3.6 3.6 0 0 1 12.1 9h11.8a3.6 3.6 0 0 1 3.6 3.6v6.6a3.6 3.6 0 0 1-3.6 3.6h-5L13.5 27v-4.2h-1.4a3.6 3.6 0 0 1-3.6-3.6v-6.6Z"
          fill="#ffffff"
          fillOpacity="0.97"
        />
        <path
          d="M13.6 12.4 26.2 17l-12.6 5.2 1.9-4.1 5.6-1.1-5.6-1.1-1.9-3.5Z"
          fill="#0f766e"
          className={animated ? 'animate-pulse-soft' : undefined}
        />
        <circle cx="11.2" cy="24.4" r="1.2" fill="#fbbf24" />
      </svg>
      {showWordmark ? (
        <span className="font-display text-lg font-bold tracking-tight text-ink-900">
          <span>DM</span>
          <span className="brand-gradient-text">Go</span>
          <span className="text-orange-500">.</span>
        </span>
      ) : null}
    </span>
  )
}
