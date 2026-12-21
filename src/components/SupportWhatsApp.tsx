import type { ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SUPPORT_WHATSAPP_DISPLAY, supportWhatsAppUrl } from '@/lib/support'

export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={cn('h-5 w-5', className)}
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  )
}

/** Botão compacto verde do WhatsApp, usado nos CTAs de suporte. */
export function WhatsAppButton({
  message,
  children = 'Falar no WhatsApp',
  className,
  variant = 'solid',
}: {
  message?: string
  children?: ReactNode
  className?: string
  variant?: 'solid' | 'soft' | 'light'
}) {
  const styles =
    variant === 'solid'
      ? 'bg-[#25D366] text-white shadow-[0_10px_24px_-10px_rgba(37,211,102,0.8)] hover:bg-[#1ebe5a] focus-visible:ring-[#25D366]'
      : variant === 'soft'
        ? 'border border-emerald-200/80 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-200 dark:hover:bg-emerald-400/20'
        : 'bg-white/10 text-white ring-1 ring-inset ring-white/25 backdrop-blur hover:bg-white/20'

  return (
    <a
      href={supportWhatsAppUrl(message)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
        styles,
        className,
      )}
    >
      <WhatsAppIcon className="h-4 w-4" />
      <span>{children}</span>
    </a>
  )
}

/**
 * Card de suporte pelo WhatsApp. Usado na tela de login e nas configurações
 * do perfil do usuário — visual leve com destaque verde da marca WhatsApp.
 */
export function SupportWhatsAppCard({
  className,
  message = 'Olá! Preciso de ajuda com o DMGo.',
  compact = false,
}: {
  className?: string
  message?: string
  compact?: boolean
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50 via-white to-teal-50/70 p-4 shadow-[0_18px_40px_-30px_rgba(13,148,136,0.55)] dark:border-emerald-400/20 dark:from-emerald-400/10 dark:via-transparent dark:to-teal-400/5',
        compact ? 'sm:p-4' : 'sm:p-5',
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-12 h-28 w-28 rounded-full bg-[#25D366]/15 blur-2xl"
      />
      <div className="relative flex flex-col gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#25D366] to-[#128C7E] text-white shadow-[0_10px_22px_-10px_rgba(18,140,126,0.9)]">
            <WhatsAppIcon className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-900">
              {compact ? 'Precisa de ajuda? Fale com o suporte' : 'Suporte pelo WhatsApp'}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
              {compact
                ? `Atendimento humano direto no WhatsApp · ${SUPPORT_WHATSAPP_DISPLAY}`
                : 'Dúvidas sobre sua conta, pagamento, conexão ou automações? Chame a equipe DMGo no WhatsApp.'}
            </p>
            {!compact ? (
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/70 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200/70 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20">
                <WhatsAppIcon className="h-3.5 w-3.5" /> {SUPPORT_WHATSAPP_DISPLAY}
              </p>
            ) : null}
          </div>
        </div>
        <WhatsAppButton message={message} className={cn('w-full', compact ? 'min-h-9 py-1.5' : 'mt-4')}>
          {compact ? 'Chamar no WhatsApp' : 'Falar com o suporte'}
          <ArrowUpRight size={14} />
        </WhatsAppButton>
      </div>
    </div>
  )
}

/** Botão flutuante de WhatsApp para a landing page. */
export function WhatsAppFloatingButton({
  message = 'Olá! Vim pelo site do DMGo e gostaria de saber mais.',
  className,
}: {
  message?: string
  className?: string
}) {
  return (
    <a
      href={supportWhatsAppUrl(message)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Falar com o suporte do DMGo no WhatsApp: ${SUPPORT_WHATSAPP_DISPLAY}`}
      title={`Suporte no WhatsApp · ${SUPPORT_WHATSAPP_DISPLAY}`}
      className={cn(
        'group fixed bottom-24 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-[#25D366] p-3.5 text-white shadow-[0_18px_38px_-14px_rgba(37,211,102,0.9)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1ebe5a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 md:bottom-6 md:right-6',
        className,
      )}
    >
      <WhatsAppIcon className="h-6 w-6" />
      <span className="hidden max-w-0 overflow-hidden whitespace-nowrap text-sm font-semibold transition-all duration-300 group-hover:max-w-[11rem] group-hover:pr-2 md:inline">
        Fale com o suporte
      </span>
    </a>
  )
}
