import type {
  InteractionStatus,
  OrderStatus,
  PlanAccess,
  PlanResource,
  PlanResourceLabels,
  ProductType,
  SocialPlatform,
} from '@/types'

export const SUPPORT_EMAIL = 'contato@dmgo.com.br'
export const SLOGAN = 'Comentou, chegou na DM.'

export const PLAN_RESOURCE_LABELS: PlanResourceLabels = {
  automations: 'Automações de comentário',
  socialAccounts: 'Contas sociais conectadas',
  shortLinks: 'Links curtos rastreados',
  analytics: 'Relatórios e métricas avançadas',
  tiktokBeta: 'TikTok (beta)',
  store: 'Loja de serviços',
  broadcasts: 'Disparos em lote para contatos',
  exportData: 'Exportação completa de dados',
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
  free: 'Sem plano',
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
  'A exportação completa está disponível nos planos Pro e Agência.'

/** Verifica se o usuário tem um plano comercial ativo (ou é admin). */
export function hasActivePlan(access: PlanAccess | null | undefined): boolean {
  if (!access) return false
  return access.isAdmin || (access.isPaid && access.plan !== 'free')
}

export function quotaStateFromPercent(percent: number, quota: number): 'none' | 'ok' | 'warning' | 'critical' | 'exceeded' {
  if (!Number.isFinite(quota) || quota <= 0) return 'none'
  if (percent >= 100) return 'exceeded'
  if (percent >= 90) return 'critical'
  if (percent >= 70) return 'warning'
  return 'ok'
}

export function formatQuota(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(Number.isFinite(value) ? value : 0)
}
