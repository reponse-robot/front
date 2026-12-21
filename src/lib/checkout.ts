import { SUPPORT_EMAIL } from '@/lib/catalog'

/**
 * Links de checkout da Cakto por plano.
 * As URLs oficiais atuais ficam embutidas como padrão para funcionar tanto em
 * desenvolvimento local quanto no build de produção; ainda podem ser
 * sobrescritas em `FRONT/.env` / `FRONT/.env.production`:
 *   VITE_CHECKOUT_CRIADOR=https://pay.cakto.com.br/...
 *   VITE_CHECKOUT_PRO=https://pay.cakto.com.br/...
 *   VITE_CHECKOUT_AGENCIA=https://pay.cakto.com.br/...
 */
const DEFAULT_CHECKOUT_URLS: Record<string, string> = {
  criador: 'https://pay.cakto.com.br/vfad4pv_1515405',
  pro: 'https://pay.cakto.com.br/yovsxai_1515432',
  agencia: 'https://pay.cakto.com.br/xf3pcdd_1515453',
}

const CHECKOUT_ENV: Record<string, string | undefined> = {
  criador: import.meta.env.VITE_CHECKOUT_CRIADOR as string | undefined,
  pro: import.meta.env.VITE_CHECKOUT_PRO as string | undefined,
  agencia: import.meta.env.VITE_CHECKOUT_AGENCIA as string | undefined,
}

export function planCheckoutUrl(planCode: string): string | null {
  const raw = (CHECKOUT_ENV[planCode]?.trim() || DEFAULT_CHECKOUT_URLS[planCode] || '').trim()
  if (!raw || !/^https?:\/\//i.test(raw)) return null
  return raw
}

export function planCheckoutMailto(plan: {
  name: string
  priceMonthly?: number
  monthlyQuota?: number
}): string {
  const details: string[] = []
  if (typeof plan.priceMonthly === 'number' && plan.priceMonthly > 0) {
    details.push(
      `R$ ${plan.priceMonthly.toFixed(2).replace('.', ',')}/mês`,
    )
  }
  if (typeof plan.monthlyQuota === 'number' && plan.monthlyQuota > 0) {
    details.push(
      `${new Intl.NumberFormat('pt-BR').format(plan.monthlyQuota)} execuções/mês`,
    )
  }
  const subject = `Quero assinar o plano ${plan.name}`
  const body = `Olá! Quero assinar o plano ${plan.name}${
    details.length > 0 ? ` (${details.join(' · ')})` : ''
  } do DMGo. Pode me enviar o link de pagamento?`
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/**
 * Destino do CTA de um plano.
 * - Com checkout Cakto configurado: vai direto para o pagamento.
 * - Sem checkout e visitante: leva ao cadastro com o plano desejado.
 * - Sem checkout e usuário logado: abre e-mail para o suporte liberar o pagamento.
 */
export function planCtaHref(
  plan: { code: string; name: string; priceMonthly?: number; monthlyQuota?: number },
  options: { loggedIn?: boolean } = {},
): string {
  const checkout = planCheckoutUrl(plan.code)
  if (checkout) return checkout
  if (options.loggedIn) return planCheckoutMailto(plan)
  return `/cadastro?plano=${encodeURIComponent(plan.code)}`
}
