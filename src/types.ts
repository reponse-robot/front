export type UserType = 'user' | 'admin'
/** @deprecated use UserType */
export type Role = UserType

export type UserStatus = 'active' | 'inactive' | 'blocked'

export interface User {
  id: string
  name: string
  email: string
  type: UserType
  /** Espelho legado de sessões antigas. */
  role?: UserType
  plan: string
  emailVerified?: boolean
  status?: UserStatus
  weeklyEmailEnabled?: boolean
  manualAccess?: boolean
  createdAt?: string
  updatedAt?: string
}

export interface AuthSession {
  token: string
  user: User
  /** Presente na ativação por e-mail: indica se o e-mail com a senha foi entregue. */
  passwordEmailDelivered?: boolean
}

export type PlanResource =
  | 'automations'
  | 'socialAccounts'
  | 'shortLinks'
  | 'analytics'
  | 'tiktokBeta'
  | 'store'
  | 'broadcasts'
  | 'exportData'

export type PlanResources = Record<PlanResource, boolean>
export type PlanResourceLabels = Record<PlanResource, string>

export interface Plan {
  id: string
  code: string
  name: string
  tagline: string
  priceMonthly: number
  features: string[]
  resources: PlanResources
  monthlyQuota: number
  maxSocialAccounts: number
  highlight: boolean
  active: boolean
  position: number
  createdAt?: string
  updatedAt?: string
}

export type QuotaState = 'none' | 'ok' | 'warning' | 'critical' | 'exceeded'

export interface PlanAccess {
  plan: string
  billingPlan: string
  planName: string | null
  isPaid: boolean
  isAdmin: boolean
  /** Plano Gift (cortesia) concedido pelo admin (com validade em `expiresAt`). */
  isGift: boolean
  /** Plano pago vencido/ausente ou Gift expirado: sem acesso até renovar. */
  expired: boolean
  /** Vencimento do Gift ou da assinatura (ISO), quando houver. */
  expiresAt: string | null
  resources: PlanResources
  canExport: boolean
  source: 'default' | 'admin' | 'webhook' | 'unknown'
  subscriptionStatus: string | null
  currentPeriodEnd: string | null
  monthlyQuota: number
  monthlyActionsUsed: number
  monthlyActionsRemaining: number
  monthlyUsagePercent: number
  quotaState: QuotaState
  maxSocialAccounts: number
}

export type BroadcastStatus = 'DRAFT' | 'SENDING' | 'PAUSED' | 'COMPLETED' | 'CANCELED'

export interface BroadcastCampaign {
  id: string
  userId: string
  socialAccountId: string
  name: string
  messageText: string
  status: BroadcastStatus
  batchSize: number
  intervalMinutes: number
  generation: number
  totalRecipients: number
  pendingCount: number
  sentCount: number
  failedCount: number
  skippedCount: number
  nextBatchAt: string | null
  startedAt: string | null
  lastBatchAt: string | null
  completedAt: string | null
  lastError: string | null
  createdAt: string
  updatedAt: string
}

export interface BroadcastAudience {
  socialAccountId: string
  total: number
  eligible: number
  limit: number
  source: 'interactions'
  batchSize: number
  intervalMinutes: number
}

export interface BroadcastInput {
  name: string
  socialAccountId: string
  messageText: string
}

export interface BroadcastUpdateInput {
  name?: string
  messageText?: string
}

export type ProductType = 'course' | 'orientation' | 'mentorship' | 'consulting'

export interface Product {
  id: string
  type: ProductType
  slug: string
  title: string
  summary: string
  description: string | null
  price: number
  compareAtPrice: number | null
  durationLabel: string | null
  formatLabel: string | null
  includes: string[]
  accessUrl: string | null
  featured: boolean
  active: boolean
  createdAt: string
  updatedAt?: string
}

export type OrderStatus = 'pending' | 'paid' | 'canceled' | 'refunded'

export interface Order {
  id: string
  userId: string
  productId: string
  productTitle: string
  productType: ProductType
  amount: number
  status: OrderStatus
  paymentMethod: string | null
  paymentRef: string | null
  paidAt: string | null
  createdAt: string
  userName?: string | null
  userEmail?: string | null
}

export interface AdminUser extends User {
  status: UserStatus
  emailVerified?: boolean
  /** Gift ativo/concedido pelo admin. */
  isGift?: boolean
  /** Gift com data de validade já vencida. */
  giftExpired?: boolean
  accessExpiresAt?: string | null
  accessExpiredAt?: string | null
  createdAt: string
  updatedAt?: string
}

export interface CredentialsEmailStatus {
  sent: boolean
  delivered: boolean
}

/** Campos extras devolvidos pelo admin ao gerar senha e/ou enviar credenciais. */
export interface AdminCredentialsExtras {
  generatedPassword?: string | null
  credentialsEmail?: CredentialsEmailStatus
  /** Criação de usuário: e-mail de ativação enviado (conta nasce pendente). */
  verificationSent?: boolean
  /** Só em desenvolvimento quando o e-mail de ativação não foi entregue. */
  verificationUrl?: string | null
}

export type CaktoEventStatus = 'RECEIVED' | 'PROCESSED' | 'FAILED' | 'IGNORED'
export type CaktoMappingKind = 'product' | 'offer'

export interface CaktoEvent {
  caktoEventId: string
  providerEventKey: string
  event: string
  orderId: string | null
  orderStatus: string | null
  email: string | null
  productId: string | null
  productName: string | null
  offerId: string | null
  amount: number | null
  planCode: string | null
  status: CaktoEventStatus
  attempts: number
  lastError: string | null
  /** Presente apenas no detalhe (payload sanitizado pela allowlist). */
  payload?: Record<string, unknown> | null
  receivedAt: string
  processedAt: string | null
  createdAt?: string
  updatedAt?: string
}

export interface CaktoEventsResponse {
  items: CaktoEvent[]
  total: number
  limit: number
  offset: number
  hasMore: boolean
  retentionDays: number
}

export interface CaktoMapping {
  id: string
  externalId: string
  kind: CaktoMappingKind
  planCode: string
  label: string
  active: boolean
  createdAt?: string
  updatedAt?: string
}

export interface CaktoPaidPlanOption {
  code: string
  name: string
  priceMonthly: number
}

export interface CaktoMappingsResponse {
  mappings: CaktoMapping[]
  plans: CaktoPaidPlanOption[]
}

export interface CaktoStatus {
  provider: 'cakto'
  configured: boolean
  secretCount: number
  webhookPath: string
  webhookUrl: string | null
  allowBodySecret: boolean
  toleranceSeconds: number
  retentionDays: number
  counts: Record<CaktoEventStatus, number>
}

export type SocialPlatform = 'INSTAGRAM' | 'FACEBOOK' | 'TIKTOK'
export type AccountHealthStatus = 'connected' | 'needs_reconnect' | 'error'

export interface SocialAccount {
  id: string
  platform: SocialPlatform
  externalId: string
  username: string
  isActive: boolean
  healthStatus: AccountHealthStatus
  lastCheckedAt: string | null
  lastError: string | null
  lastWebhookAt: string | null
  tokenExpiresAt: string | null
  hasRefreshToken: boolean
  metadata: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface SocialPostOption {
  id: string
  caption: string | null
  mediaType: string | null
  permalink: string | null
  thumbnailUrl: string | null
  timestamp: string | null
}

export interface SocialAccountPostsResult {
  platform: SocialPlatform
  posts: SocialPostOption[]
}

export type SocialPostMatchedBy = 'id' | 'permalink' | 'shortcode' | 'url'

export interface ResolvedSocialPost {
  postId: string
  matchedBy: SocialPostMatchedBy
  permalink?: string | null
  caption?: string | null
  mediaType?: string | null
  timestamp?: string | null
}

export interface SocialAccountWebhookResult {
  account: SocialAccount
  ok: boolean
  detail?: string
}

export interface SocialAccountInput {
  platform: SocialPlatform
  externalId: string
  username: string
  accessToken?: string
  refreshToken?: string | null
  tokenExpiresAt?: string | null
  metadata?: Record<string, unknown>
  isActive?: boolean
}

export type OAuthPlatform = 'INSTAGRAM' | 'FACEBOOK'

/** Disponibilidade do OAuth oficial da Meta no ambiente da API (sem segredos). */
export interface OAuthStatus {
  enabled: boolean
  hasConfigId: boolean
  missing?: string[]
}

/** Candidato a conta social descoberto no OAuth (nunca inclui token). */
export interface OAuthCandidate {
  /** Chave estável (`platform:externalId`) usada no complete. */
  id: string
  platform: OAuthPlatform
  externalId: string
  username: string
  name: string
  pageId: string | null
  metadata: Record<string, unknown>
  alreadyConnected: boolean
  existingAccountId: string | null
  /** false quando a conta já está conectada em outro usuário do DMGo. */
  available: boolean
}

export interface OAuthSession {
  id: string
  provider: 'meta'
  expiresAt: string
  candidates: OAuthCandidate[]
  /** Limite de contas do plano (null = admin sem limite). */
  limit: number | null
  currentCount: number
  /** Vagas livres para contas novas (null = sem limite). */
  availableSlots: number | null
}

export interface OAuthCompleteResult {
  connected: SocialAccount[]
  updated: SocialAccount[]
}

export type TriggerType = 'COMMENT_KEYWORD' | 'COMMENT_ANY' | 'NEW_FOLLOWER'
export type ActionChannel = 'PUBLIC_REPLY' | 'DIRECT_MESSAGE' | 'BOTH'

export interface AutomationRule {
  id: string
  userId: string
  socialAccountId: string
  name: string
  postExternalId: string | null
  triggerType: TriggerType
  keywords: string[]
  actionChannel: ActionChannel
  publicTemplates: string[]
  dmTemplates: string[]
  shortLinkId: string | null
  cooldownMinutes: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface AutomationInput {
  name: string
  socialAccountId: string
  postExternalId?: string | null
  triggerType: TriggerType
  keywords: string[]
  actionChannel: ActionChannel
  publicTemplates: string[]
  dmTemplates: string[]
  shortLinkId?: string | null
  cooldownMinutes: number
  isActive?: boolean
}

export interface ShortLink {
  id: string
  userId: string
  slug: string
  title: string
  targetUrl: string
  totalClicks: number
  clicks7d?: number
  lastClickAt: string | null
  shortUrl: string
  createdAt: string
  updatedAt: string
}

export interface LinkClick {
  id: string
  linkId: string
  userId: string
  slug: string
  ipHash: string | null
  userAgent: string | null
  referer: string | null
  clickedAt: string
}

export interface LinkClicksResponse {
  link: ShortLink
  totalClicks: number
  uniqueVisitors: number
  clicks: LinkClick[]
}

export type InteractionStatus = 'SENT' | 'SKIPPED_COOLDOWN' | 'SKIPPED_QUOTA' | 'FAILED'

export interface InteractionLog {
  id: string
  userId: string
  automationId: string
  automationName?: string
  socialAccountId: string
  accountLabel?: string | null
  platform: SocialPlatform
  externalEventId: string
  externalUserId: string
  externalPostId: string | null
  externalCommentId: string | null
  commentText: string | null
  replySent: string | null
  dmSent: string | null
  status: InteractionStatus
  error: string | null
  rawContext: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
}

export interface ActivityResponse {
  items: InteractionLog[]
  total: number
  limit: number
  offset: number
}

export interface DashboardSummary {
  plan: {
    plan: string
    billingPlan: string
    planName: string | null
    isPaid: boolean
    isAdmin: boolean
    isGift: boolean
    expired: boolean
    expiresAt?: string | null
    source: string
    subscriptionStatus: string | null
    currentPeriodEnd: string | null
    maxSocialAccounts: number
    resources: PlanResources
    canExport: boolean
  }
  quota: {
    periodKey: string
    monthlyQuota: number
    used: number
    remaining: number
    percent: number
  }
  counts: {
    socialAccounts: number
    activeSocialAccounts: number
    automations: number
    activeAutomations: number
    shortLinks: number
  }
  interactions: {
    today: number
    week: number
    month: number
    skippedMonth: number
    failedMonth: number
    total: number
  }
  clicks: {
    week: number
    month: number
    total: number
  }
  generatedAt: string
}

export interface DashboardAnalytics {
  period: { days: number; from: string; to: string }
  daily: Array<{ date: string; sent: number; skipped: number; failed: number; clicks: number }>
  byAutomation: Array<{ automationId: string; name: string; sent: number; total: number }>
  byPlatform: Array<{ platform: SocialPlatform; sent: number; total: number }>
  byLink: Array<{ linkId: string; title: string; slug: string; clicks: number }>
  statusTotals: Record<string, number>
}

export interface WeeklySummary {
  weekInteractions: number
  weekClicks: number
  quotaUsed: number
  quotaTotal: number
  quotaPercent: number
  topAutomation: { name: string; count: number } | null
}

export interface QueueStats {
  pending: number
  processing: number
  failed: number
  workerRunning: boolean
}

export interface QueueRunResult {
  recovered: number
  cycles: Array<{ claimed: number; processed: number; failed: number }>
}

export interface ExportBundle {
  generatedAt: string
  user: {
    id: string
    name: string
    email: string
    type: string
    role: string
    plan: string
    createdAt: string
  }
  socialAccounts: Array<Record<string, unknown>>
  automationRules: Array<Record<string, unknown>>
  shortLinks: Array<Record<string, unknown>>
  linkClicks: Array<Record<string, unknown>>
  interactionLogs: Array<Record<string, unknown>>
  usagePeriods: Array<Record<string, unknown>>
  orders: Array<Record<string, unknown>>
  subscription: Record<string, unknown> | null
}

export interface ExportCapabilities {
  plan: string
  billingPlan: string
  planName: string | null
  isPaid: boolean
  isAdmin: boolean
  expired: boolean
  canExport: boolean
  resources: PlanResources
  formats: string[]
  requiredPlans: string[]
  subscriptionStatus: string | null
  currentPeriodEnd: string | null
}

export interface PrivacySummary {
  user?: { name: string; email: string; plan: string; createdAt: string }
  counts?: {
    socialAccounts: number
    automations: number
    shortLinks: number
    linkClicks: number
    interactions: number
    logs: number
  }
  stored?: string[]
  notStored?: string[]
  plan?: string
  planName?: string
  totals?: Record<string, number>
  [key: string]: unknown
}
