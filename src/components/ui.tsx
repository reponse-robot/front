import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { AlertTriangle, Eye, EyeOff, RefreshCw, X } from 'lucide-react'
import { cn, initials } from '@/lib/utils'

const buttonStyles = {
  base: 'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2',
  variant: {
    primary: 'bg-brand-600 text-white hover:bg-brand-700',
    secondary: 'border border-ink-300 bg-surface text-ink-800 hover:bg-canvas',
    ghost: 'text-ink-600 hover:bg-ink-300/25 hover:text-ink-900',
    danger: 'bg-[#dc2626] text-white hover:bg-[#b91c1c]',
    link: 'text-brand-700 underline-offset-4 hover:underline',
  },
  size: {
    sm: 'h-8 px-3 text-xs',
    md: 'h-10 px-4 text-sm',
    lg: 'h-11 px-5 text-sm',
    icon: 'h-9 w-9',
  },
} as const

export type ButtonVariant = keyof typeof buttonStyles.variant
export type ButtonSize = keyof typeof buttonStyles.size

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  ...props
}: ComponentProps<'button'> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      className={cn(buttonStyles.base, buttonStyles.variant[variant], buttonStyles.size[size], className)}
      {...props}
    />
  )
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-10 w-full rounded-lg border border-ink-300 bg-surface px-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-canvas',
        className,
      )}
      {...props}
    />
  )
}

export function PasswordInput({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        className={cn(
          'h-10 w-full rounded-lg border border-ink-300 bg-surface px-3 pr-11 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-canvas',
          className,
        )}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-ink-300/25 hover:text-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
        aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
        title={visible ? 'Ocultar senha' : 'Mostrar senha'}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  )
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-lg border border-ink-300 bg-surface px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20',
        className,
      )}
      {...props}
    />
  )
}

export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'h-10 w-full rounded-lg border border-ink-300 bg-surface px-3 text-sm text-ink-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
  className,
}: {
  label: string
  hint?: string
  error?: string
  children: ReactNode
  htmlFor?: string
  className?: string
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink-800">
        {label}
      </label>
      {children}
      {error ? (
        <p
          id={htmlFor ? `${htmlFor}-error` : undefined}
          role="alert"
          className="text-xs text-[#dc2626]"
        >
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-ink-500">{hint}</p>
      ) : null}
    </div>
  )
}

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('rounded-card border border-ink-300/70 bg-surface shadow-card', className)} {...props} />
}

export function Badge({
  tone = 'neutral',
  className,
  ...props
}: ComponentProps<'span'> & {
  tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'accent'
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-ink-300/30 text-ink-600',
    brand: 'bg-brand-100 text-brand-700',
    accent: 'bg-accent-100 text-accent-800',
    success: 'bg-emerald-100 text-emerald-700',
    warning: 'bg-amber-100 text-amber-800',
    danger: 'bg-red-100 text-red-700',
    info: 'bg-blue-100 text-blue-700',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
        tones[tone],
        className,
      )}
      {...props}
    />
  )
}

export function Avatar({ name, size = 36, className }: { name: string; size?: number; className?: string }) {
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-brand-600 font-semibold text-white', className)}
      style={{ width: size, height: size, fontSize: size * 0.34 }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}

export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-55',
        checked ? 'bg-brand-600' : 'bg-ink-300',
      )}
    >
      <span
        className={cn(
          'inline-block h-5 w-5 transform rounded-full bg-surface shadow transition-transform',
          checked ? 'translate-x-5' : 'translate-x-0.5',
        )}
      />
    </button>
  )
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 'max-w-lg',
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  width?: string
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  // O `onClose` costuma ser uma arrow inline recriada a cada render do pai;
  // guardá-lo em ref evita que o efeito abaixo rode de novo a cada tecla
  // digitada e roube o foco de volta para o primeiro campo.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusableSelector =
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const frame = window.requestAnimationFrame(() => {
      const container = dialogRef.current
      if (!container) return
      const preferred = container.querySelector<HTMLElement>(
        'input:not([disabled]), textarea:not([disabled]), select:not([disabled])',
      )
      const first = container.querySelector<HTMLElement>(focusableSelector)
      ;(preferred ?? first ?? container).focus()
    })

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const container = dialogRef.current
      if (!container) return
      const items = Array.from(container.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (element) => element.offsetParent !== null,
      )
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) {
        event.preventDefault()
        container.focus()
        return
      }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === container)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus()
    }
    // Só a abertura/fechamento monta e desmonta o diálogo; `onClose` vem da ref.
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button aria-label="Fechar" className="absolute inset-0 bg-ink-900/40" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn('relative w-full animate-fade-up rounded-t-2xl bg-surface shadow-float sm:rounded-2xl outline-none', width)}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-300/70 p-5">
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            {description ? <p className="mt-1 text-sm text-ink-500">{description}</p> : null}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </Button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto p-5">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-ink-300/70 p-4">{footer}</div> : null}
      </div>
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
}: {
  icon?: ReactNode
  title: string
  description: string
  action?: ReactNode
  secondaryAction?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-ink-300 bg-surface/60 px-6 py-14 text-center">
      {icon ? (
        <div className="relative mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <span className="pointer-events-none absolute inset-0 rounded-2xl border border-accent-300/40" aria-hidden="true" />
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-ink-500">{description}</p>
      {action || secondaryAction ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-ink-300/40', className)} />
}

/** Estado de erro de carregamento com ação de retry (evita confundir falha com lista vazia). */
export function LoadError({
  title = 'Não foi possível carregar',
  description = 'Verifique sua conexão e tente novamente.',
  onRetry,
  retrying = false,
}: {
  title?: string
  description?: string
  onRetry: () => void
  retrying?: boolean
}) {
  return (
    <EmptyState
      icon={<AlertTriangle size={24} />}
      title={title}
      description={description}
      action={
        <Button variant="secondary" size="sm" onClick={onRetry} disabled={retrying}>
          <RefreshCw size={14} className={retrying ? 'animate-spin' : undefined} /> Tentar novamente
        </Button>
      }
    />
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description ? <p className="mt-1 text-sm text-ink-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'neutral',
  icon,
  highlight = false,
}: {
  label: string
  value: string
  hint?: ReactNode
  tone?: 'neutral' | 'success' | 'danger' | 'warning' | 'brand'
  icon?: ReactNode
  /** Destaque de hierarquia (números principais). */
  highlight?: boolean
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-ink-300/25 text-ink-600',
    success: 'bg-emerald-100 text-emerald-700',
    danger: 'bg-red-100 text-red-700',
    warning: 'bg-amber-100 text-amber-800',
    brand: 'bg-brand-100 text-brand-700',
  }

  return (
    <Card className={cn('p-4', highlight && 'border-brand-300/70 bg-brand-50/30 p-5')}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-500">{label}</p>
        {icon ? <span className={cn('grid h-8 w-8 place-items-center rounded-lg', tones[tone])}>{icon}</span> : null}
      </div>
      <p className={cn('mt-2 font-semibold tabular-nums', highlight ? 'text-3xl' : 'text-2xl')}>{value}</p>
      {hint ? <div className="mt-1 text-xs text-ink-500">{hint}</div> : null}
    </Card>
  )
}

export function Progress({
  value,
  tone = 'brand',
  className,
  markers = false,
}: {
  value: number
  tone?: 'brand' | 'warning' | 'danger' | 'accent'
  className?: string
  /** Marcos visuais em 80% e 100%. */
  markers?: boolean
}) {
  const colors = {
    brand: 'bg-brand-600',
    accent: 'bg-accent-400',
    warning: 'bg-amber-500',
    danger: 'bg-red-500',
  }
  return (
    <div
      className={cn('relative h-1.5 w-full overflow-hidden rounded-full bg-ink-300/40', className)}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn('h-full rounded-full transition-all duration-300 ease-out', colors[tone])}
        style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
      />
      {markers ? (
        <>
          <span className="pointer-events-none absolute inset-y-0 left-[80%] w-px bg-ink-900/30" aria-hidden="true" />
          <span className="pointer-events-none absolute inset-y-0 left-full w-px -translate-x-px bg-ink-900/30" aria-hidden="true" />
        </>
      ) : null}
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div className={cn('inline-flex rounded-lg border border-ink-300/70 bg-surface p-0.5', className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
            value === option.value ? 'bg-brand-600 text-white' : 'text-ink-600 hover:bg-canvas',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn('inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent', className)}
      aria-hidden="true"
    />
  )
}
