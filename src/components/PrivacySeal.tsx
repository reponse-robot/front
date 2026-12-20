import { Link } from 'react-router-dom'
import { Lock, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Selo de privacidade: aparece no login, nas configurações e no rodapé do painel.
 */
export function PrivacySeal({
  variant = 'compact',
  className,
}: {
  variant?: 'compact' | 'full'
  className?: string
}) {
  if (variant === 'full') {
    return (
      <div className={cn('rounded-card border border-brand-200 bg-brand-50/50 p-4', className)}>
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-100 text-brand-700">
            <ShieldCheck size={18} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-900">Privacidade Comentou</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
              Os tokens das contas sociais ficam criptografados (AES-256-GCM), nunca saem na API e os IPs dos
              cliques viram apenas hash. Conexão somente pelas APIs oficiais da Meta.
            </p>
            <Link to="/privacidade" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 underline">
              <Lock size={12} /> Ver página de privacidade
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <Link
      to="/privacidade"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-brand-200/80 bg-brand-50/60 px-2.5 py-1 text-[11px] font-medium text-brand-800 transition-colors hover:bg-brand-100',
        className,
      )}
      title="Tokens criptografados, conexão oficial com a Meta e IPs apenas em hash."
    >
      <ShieldCheck size={12} /> Dados protegidos por padrão
    </Link>
  )
}
