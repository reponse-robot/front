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
        aria-label="Comentou"
        focusable="false"
      >
        <defs>
          <linearGradient id="comentou-mark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d91a70" />
            <stop offset="55%" stopColor="#7c3aed" />
            <stop offset="100%" stopColor="#f97316" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="11" fill="url(#comentou-mark)" />
        {/* Balão de comentário + raio de DM */}
        <path
          d="M9 12.5A3.5 3.5 0 0 1 12.5 9h11A3.5 3.5 0 0 1 27 12.5v7A3.5 3.5 0 0 1 23.5 23H18l-4.6 4v-4h-.9A3.5 3.5 0 0 1 9 19.5v-7Z"
          fill="#ffffff"
          fillOpacity="0.96"
        />
        <path
          d="M19.4 12.2 14 19.1h3.4L16.6 24l5.4-6.9h-3.4l.8-4.9Z"
          fill="#d91a70"
          className={animated ? 'animate-pulse-soft' : undefined}
        />
        <circle cx="11.5" cy="14.2" r="1.15" fill="#f97316" />
      </svg>
      {showWordmark ? (
        <span className="font-display text-lg font-semibold tracking-tight text-ink-900">
          Comentou<span className="text-brand-600">.</span>
        </span>
      ) : null}
    </span>
  )
}
