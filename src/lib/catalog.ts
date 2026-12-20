import type {
  InteractionStatus,
  OrderStatus,
  PlanAccess,
  PlanResource,
  PlanResourceLabels,
  ProductType,
  SocialPlatform,
} from '@/types'

export const SUPPORT_EMAIL = 'contato@comentou.app.br'
export const SLOGAN = 'Comentou, chegou na DM.'

export const PLAN_RESOURCE_LABELS: PlanResourceLabels = {
  automations: 'Automações de comentário',
  socialAccounts: 'Contas sociais conectadas',
  shortLinks: 'Links curtos rastreados',
  analytics: 'Analytics avançado',
  tiktokBeta: 'TikTok (beta)',
  store: 'Loja de serviços',
  exportData: 'Exportação de dados',
}

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  course: 'Curso',
  orientation: 'Orientação',
  mentorship: 'Acompanhamento',
  consulting: 'Consultoria',
}

export const PRODUCT_TYPE_PLURALS: Record<ProductType, string> = {
  course: 'Cursos',
  orientation: 'Orientações',
  mentorship: 'Acompanhamentos',
  consulting: 'Consultorias',
}

export function productTypeLabel(type: ProductType | undefined): string {
  return type ? PRODUCT_TYPE_LABELS[type] : 'Serviço'
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Aguardando confirmação',
  paid: 'Liberado',
  canceled: 'Cancelado',
  refunded: 'Reembolsado',
}

export const ORDER_STATUS_TONES: Record<OrderStatus, 'warning' | 'success' | 'neutral' | 'danger'> = {
  pending: 'warning',
  paid: 'success',
  canceled: 'neutral',
  refunded: 'danger',
}

export const INTERACTION_STATUS_LABELS: Record<InteractionStatus, string> = {
  SENT: 'Enviada',
  SKIPPED_COOLDOWN: 'Ignorada (cooldown)',
  SKIPPED_QUOTA: 'Ignorada (cota)',
  FAILED: 'Falhou',
}

export const INTERACTION_STATUS_TONES: Record<InteractionStatus, 'success' | 'warning' | 'neutral' | 'danger'> = {
  SENT: 'success',
  SKIPPED_COOLDOWN: 'warning',
  SKIPPED_QUOTA: 'warning',
  FAILED: 'danger',
}

export const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  INSTAGRAM: 'Instagram',
  FACEBOOK: 'Facebook',
  TIKTOK: 'TikTok',
}

const PLAN_LABELS: Record<string, string> = {
  free: 'Free',
  criador: 'Criador',
  pro: 'Pro',
  agencia: 'Agência',
}

export function normalizePlan(plan: string | null | undefined): string {
  const code = String(plan ?? '').trim().toLowerCase()
  if (!code) return 'free'
  if (code === 'plus' || code === 'basic') return 'criador'
  return code
}

export function planLabel(plan: string | null | undefined): string {
  const code = normalizePlan(plan)
  return PLAN_LABELS[code] ?? code.charAt(0).toUpperCase() + code.slice(1)
}

export function isPaidPlan(plan: string | null | undefined): boolean {
  return normalizePlan(plan) !== 'free'
}

/**
 * Checagem fail-closed: sem acesso carregado ou com recurso ausente, bloqueia.
 * A fonte é sempre `access.resources` (nunca o nome do plano).
 */
export function canAccessResource(
  access: PlanAccess | null | undefined,
  resource: PlanResource,
): boolean {
  return access?.resources[resource] === true
}

export const EXPORT_UPGRADE_HINT =
  'A exportação completa está disponível nos planos Criador, Pro e Agência.'

export function formatQuota(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(Number.isFinite(value) ? value : 0)
}
