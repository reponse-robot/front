import type {
  ActivityResponse,
  AdminCredentialsExtras,
  AdminUser,
  AuthSession,
  CaktoEvent,
  CaktoEventsResponse,
  CaktoMapping,
  CaktoMappingsResponse,
  CaktoStatus,
  AutomationInput,
  AutomationRule,
  BroadcastAudience,
  BroadcastCampaign,
  BroadcastInput,
  BroadcastUpdateInput,
  DashboardAnalytics,
  DashboardSummary,
  ExportBundle,
  ExportCapabilities,
  LinkClicksResponse,
  OAuthCompleteResult,
  OAuthSession,
  OAuthStatus,
  Order,
  OrderStatus,
  Plan,
  PlanAccess,
  PlanResourceLabels,
  PrivacySummary,
  Product,
  ProductType,
  QueueRunResult,
  QueueStats,
  ShortLink,
  ResolvedSocialPost,
  SocialAccount,
  SocialAccountInput,
  SocialAccountPostsResult,
  SocialAccountWebhookResult,
  User,
  WeeklySummary,
} from '@/types'

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''
const API_PREFIX = `${BASE_URL}/api/v1`

export class ApiError extends Error {
  status: number
  code?: string
  details: Record<string, unknown>

  constructor(message: string, status: number, payload?: Envelope<unknown>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = typeof payload?.code === 'string' ? payload.code : undefined
    this.details = payload && typeof payload === 'object' ? { ...payload } : {}
  }
}

function readToken(): string | null {
  try {
    const raw =
      localStorage.getItem('dmgo.auth') ??
      localStorage.getItem('comentou.auth') ??
      localStorage.getItem('kalisto.auth') ??
      localStorage.getItem('orbesaldo.auth')
    if (!raw) return null
    const parsed = JSON.parse(raw) as { state?: { token?: string | null } }
    return parsed.state?.token ?? null
  } catch {
    return null
  }
}

interface Envelope<T> {
  success: boolean
  data?: T
  message?: string
  code?: string
  email?: string
  [key: string]: unknown
}

// Nunca expor mensagens técnicas do navegador/servidor para o usuário final.
const TECHNICAL = /\b(fetch|network|econn|enotfound|etimedout|timeout|mongo|mongoose|undefined|null|typeerror|stack|socket|xhr|abort)\b/i

function friendlyMessage(path: string, status: number, message?: string): string {
  if (status === 401 && path === '/auth/login') return 'E-mail ou senha incorretos.'
  if (status >= 500) return 'Tivemos um problema momentâneo. Tente de novo em instantes.'
  if (status === 401) return 'Sua sessão expirou. Entre novamente.'
  if (message && message.trim() && !TECHNICAL.test(message)) return message.trim()

  if (status === 0) return 'Falha na conexão. Verifique sua internet e tente novamente.'
  if (status === 400) return 'Confira os dados informados e tente novamente.'
  if (status === 403) return 'Você não tem permissão para esta ação.'
  if (status === 404) return 'Não encontramos o que você procura.'
  if (status === 409) return 'Esse registro já existe.'
  if (status === 429) return 'Muitas tentativas. Aguarde um instante e tente novamente.'
  return 'Não foi possível concluir a solicitação.'
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = readToken()

  let response: Response
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      // Necessário para o cookie HttpOnly de nonce do OAuth da Meta
      // (POST /social-accounts/oauth/start cross-origin com VITE_API_URL).
      credentials: 'include',
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers ?? {}),
      },
    })
  } catch {
    throw new ApiError(friendlyMessage(path, 0), 0)
  }

  const payload = (await response.json().catch(() => null)) as Envelope<T> | null

  if (!response.ok || !payload?.success) {
    // Token expirado/bloqueado no meio da navegação: o App escuta este evento,
    // limpa o cache do React Query e redireciona para /login.
    if (
      response.status === 401 &&
      token &&
      path !== '/auth/login' &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(new Event('dmgo:unauthorized'))
    }
    throw new ApiError(friendlyMessage(path, response.status, payload?.message), response.status, payload ?? undefined)
  }

  return payload.data as T
}

function query(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const encoded = search.toString()
  return encoded ? `?${encoded}` : ''
}

export interface ActivityFilters {
  status?: string
  automationId?: string
  socialAccountId?: string
  platform?: string
  limit?: number
  offset?: number
}

export const api = {
  auth: {
    login: (input: { email: string; password: string }) =>
      request<AuthSession>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
    verifyEmail: (token: string) =>
      request<AuthSession>('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }),
    resendVerification: (email: string) =>
      request<{ message: string; verificationUrl: string | null }>('/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    forgotPassword: (email: string) =>
      request<{ message: string; resetUrl: string | null }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    resetPassword: (input: { token: string; password: string }) =>
      request<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
  },

  users: {
    me: () => request<User>('/users/me'),
    updateMe: (input: { name: string }) =>
      request<User>('/users/me', { method: 'PUT', body: JSON.stringify(input) }),
    updatePassword: (input: { currentPassword: string; newPassword: string }) =>
      request<{ message: string }>('/users/me/password', {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    deleteMe: () => request<{ message: string }>('/users/me', { method: 'DELETE' }),
    updatePreferences: (input: { weeklyEmailEnabled?: boolean }) =>
      request<User>('/users/me/preferences', { method: 'PUT', body: JSON.stringify(input) }),
    privacy: () => request<PrivacySummary>('/users/me/privacy'),
    myData: () => request<ExportBundle>('/users/me/data'),
    list: () => request<AdminUser[]>('/users'),
    create: (input: {
      name: string
      email: string
      type: 'user' | 'admin'
      plan: string
      /** Se true, concede o plano como Gift (cortesia) pelo número de dias. */
      gift?: boolean
      /** Plano pago espelhado quando `plan` é o pseudo-plano `gift`. */
      giftPlan?: string
      /** Dias de validade do Gift (padrão do servidor: 90). */
      giftDays?: number
    }) =>
      request<AdminUser & AdminCredentialsExtras>('/users', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    update: (
      id: string,
      input: {
        name?: string
        email?: string
        password?: string
        type?: 'user' | 'admin'
        plan?: string
        /** Gift/cortesia: plano liberado manualmente (com validade em dias). */
        gift?: boolean
        giftPlan?: string
        /** Dias de validade do Gift (omitido = mantém a data atual). */
        giftDays?: number
        status?: 'active' | 'inactive' | 'blocked'
        sendCredentials?: boolean
        generatePassword?: boolean
      },
    ) =>
      request<AdminUser & AdminCredentialsExtras>(`/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    setStatus: (id: string, status: 'active' | 'inactive' | 'blocked') =>
      request<AdminUser>(`/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    setPassword: (
      id: string,
      input: { newPassword?: string; generate?: boolean; sendEmail?: boolean },
    ) =>
      request<{ message: string } & AdminCredentialsExtras>(`/users/${id}/password`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    setPlan: (id: string, plan: string, options?: { gift?: boolean; giftPlan?: string; giftDays?: number }) =>
      request<AdminUser>(`/users/${id}/plan`, {
        method: 'PATCH',
        body: JSON.stringify({
          plan,
          ...(options?.gift !== undefined ? { gift: options.gift } : {}),
          ...(options?.giftPlan !== undefined ? { giftPlan: options.giftPlan } : {}),
          ...(options?.giftDays !== undefined ? { giftDays: options.giftDays } : {}),
        }),
      }),
    setType: (id: string, type: 'user' | 'admin') =>
      request<AdminUser>(`/users/${id}/type`, {
        method: 'PATCH',
        body: JSON.stringify({ type }),
      }),
  },

  socialAccounts: {
    list: () => request<SocialAccount[]>('/social-accounts'),
    create: (input: SocialAccountInput) =>
      request<SocialAccount>('/social-accounts', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: Partial<SocialAccountInput>) =>
      request<SocialAccount>(`/social-accounts/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    healthCheck: (id: string) =>
      request<{ account: SocialAccount; ok: boolean; detail: string }>(
        `/social-accounts/${id}/health-check`,
        { method: 'POST' },
      ),
    subscribeWebhook: (id: string) =>
      request<SocialAccountWebhookResult>(
        `/social-accounts/${encodeURIComponent(id)}/subscribe-webhook`,
        { method: 'POST' },
      ),
    posts: (id: string, limit = 25) =>
      request<SocialAccountPostsResult>(
        `/social-accounts/${encodeURIComponent(id)}/posts?limit=${encodeURIComponent(String(limit))}`,
      ),
    resolvePost: (id: string, url: string) =>
      request<ResolvedSocialPost>(
        `/social-accounts/${encodeURIComponent(id)}/resolve-post`,
        { method: 'POST', body: JSON.stringify({ url }) },
      ),
    remove: (id: string) =>
      request<{ id: string; removed: boolean }>(`/social-accounts/${id}`, { method: 'DELETE' }),
    oauthStatus: () => request<OAuthStatus>('/social-accounts/oauth/status'),
    oauthStart: () =>
      request<{ url: string }>('/social-accounts/oauth/start', { method: 'POST' }),
    oauthSession: (id: string) =>
      request<OAuthSession>(`/social-accounts/oauth/session/${encodeURIComponent(id)}`),
    oauthComplete: (id: string, keys: string[]) =>
      request<OAuthCompleteResult>(`/social-accounts/oauth/session/${encodeURIComponent(id)}/complete`, {
        method: 'POST',
        body: JSON.stringify({ keys }),
      }),
    oauthCancel: (id: string) =>
      request<{ id: string; canceled: boolean }>(`/social-accounts/oauth/session/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  automations: {
    list: () => request<AutomationRule[]>('/automations'),
    create: (input: AutomationInput) =>
      request<AutomationRule>('/automations', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: Partial<AutomationInput>) =>
      request<AutomationRule>(`/automations/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    toggle: (id: string, isActive: boolean) =>
      request<AutomationRule>(`/automations/${id}/toggle`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    duplicate: (id: string) =>
      request<AutomationRule>(`/automations/${id}/duplicate`, { method: 'POST' }),
    remove: (id: string) =>
      request<{ id: string; removed: boolean }>(`/automations/${id}`, { method: 'DELETE' }),
  },

  broadcasts: {
    list: () => request<BroadcastCampaign[]>('/broadcasts'),
    audience: (socialAccountId: string) =>
      request<BroadcastAudience>(`/broadcasts/audience${query({ socialAccountId })}`),
    create: (input: BroadcastInput) =>
      request<BroadcastCampaign>('/broadcasts', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: BroadcastUpdateInput) =>
      request<BroadcastCampaign>(`/broadcasts/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    start: (id: string) =>
      request<BroadcastCampaign>(`/broadcasts/${encodeURIComponent(id)}/start`, { method: 'POST' }),
    pause: (id: string) =>
      request<BroadcastCampaign>(`/broadcasts/${encodeURIComponent(id)}/pause`, { method: 'POST' }),
    cancel: (id: string) =>
      request<BroadcastCampaign>(`/broadcasts/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
    remove: (id: string) =>
      request<{ id: string; removed: boolean }>(`/broadcasts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  links: {
    list: () => request<ShortLink[]>('/links'),
    create: (input: { targetUrl: string; title?: string; slug?: string }) =>
      request<ShortLink>('/links', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: { targetUrl?: string; title?: string; slug?: string }) =>
      request<ShortLink>(`/links/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<{ id: string; removed: boolean }>(`/links/${id}`, { method: 'DELETE' }),
    clicks: (id: string) => request<LinkClicksResponse>(`/links/${id}/clicks`),
  },

  activity: {
    list: (filters: ActivityFilters = {}) =>
      request<ActivityResponse>(`/activity${query({ ...filters })}`),
  },

  dashboard: {
    summary: () => request<DashboardSummary>('/dashboard/summary'),
    analytics: (days = 30) => request<DashboardAnalytics>(`/dashboard/analytics${query({ days })}`),
  },

  queue: {
    stats: () => request<QueueStats>('/queue/stats'),
    run: (batches = 1) =>
      request<QueueRunResult>('/queue/run', { method: 'POST', body: JSON.stringify({ batches }) }),
  },

  notifications: {
    weeklySummary: () => request<WeeklySummary>('/notifications/weekly-summary'),
    sendWeeklySummary: () =>
      request<{ delivered: boolean; skipped: boolean; summary: WeeklySummary }>(
        '/notifications/weekly-summary',
        { method: 'POST' },
      ),
  },

  catalog: {
    plans: (includeInactive = false) =>
      request<Plan[]>(`/catalog/plans${includeInactive ? '?all=1' : ''}`),
    createPlan: (input: Partial<Plan> & { name: string }) =>
      request<Plan>('/catalog/plans', { method: 'POST', body: JSON.stringify(input) }),
    updatePlan: (id: string, input: Partial<Plan>) =>
      request<Plan>(`/catalog/plans/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    removePlan: (id: string) =>
      request<{ id: string; removed?: boolean; archived?: boolean; users?: number }>(
        `/catalog/plans/${id}`,
        { method: 'DELETE' },
      ),
    products: (type?: string) => request<Product[]>(`/catalog/products${query({ type })}`),
    product: (slug: string) => request<Product>(`/catalog/products/${slug}`),
    createProduct: (input: Partial<Product> & { title: string; type: ProductType; price: number }) =>
      request<Product>('/catalog/products', { method: 'POST', body: JSON.stringify(input) }),
    updateProduct: (id: string, input: Partial<Product>) =>
      request<Product>(`/catalog/products/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    removeProduct: (id: string) =>
      request<{ id: string; removed?: boolean; archived?: boolean }>(`/catalog/products/${id}`, {
        method: 'DELETE',
      }),
  },

  orders: {
    mine: () => request<Order[]>('/orders'),
    create: (productId: string) =>
      request<Order>('/orders', { method: 'POST', body: JSON.stringify({ productId }) }),
    cancel: (id: string) => request<Order>(`/orders/${id}/cancel`, { method: 'PATCH' }),
    all: (status?: string) => request<Order[]>(`/orders/admin/all${query({ status })}`),
    setStatus: (id: string, status: OrderStatus) =>
      request<Order>(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  },

  plan: {
    resources: () => request<PlanResourceLabels>('/plan/resources'),
    access: () => request<PlanAccess>('/plan/access'),
    expire: () =>
      request<{
        checked: number
        downgraded: number
        skippedAdmin: number
        skippedManual: number
        giftsExpired?: number
        automationsDeactivated?: number
        notified?: number
      }>(
        '/plan/expire',
        { method: 'POST' },
      ),
  },

  exports: {
    capabilities: () => request<ExportCapabilities>('/export/capabilities'),
    all: () => request<ExportBundle>('/export/all'),
  },

  cakto: {
    status: () => request<CaktoStatus>('/payments/cakto/status'),
    processPending: (limit = 100) =>
      request<{ found: number; processed: number }>('/payments/cakto/process', {
        method: 'POST',
        body: JSON.stringify({ limit }),
      }),
    events: (
      filters: { status?: string; event?: string; q?: string; limit?: number; offset?: number } = {},
    ) =>
      request<CaktoEventsResponse>(
        `/payments/cakto/events${query({
          status: filters.status,
          event: filters.event,
          q: filters.q,
          limit: filters.limit,
          offset: filters.offset,
        })}`,
      ),
    event: (id: string) =>
      request<{ event: CaktoEvent }>(`/payments/cakto/events/${encodeURIComponent(id)}`),
    retryEvent: (id: string) =>
      request<{ retried: boolean; event: CaktoEvent | null }>(
        `/payments/cakto/events/${encodeURIComponent(id)}/retry`,
        { method: 'POST' },
      ),
    deleteEvent: (id: string) =>
      request<{ deleted: number }>(`/payments/cakto/events/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    deleteEvents: (input: {
      ids?: string[]
      all?: boolean
      olderThanDays?: number
      status?: string
      event?: string
      q?: string
    }) =>
      request<{ deleted: number }>('/payments/cakto/events/delete', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    mappings: () => request<CaktoMappingsResponse>('/payments/cakto/mappings'),
    createMapping: (input: {
      externalId: string
      kind?: 'product' | 'offer'
      label?: string
      planCode: string
    }) =>
      request<CaktoMapping>('/payments/cakto/mappings', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    updateMapping: (
      id: string,
      input: {
        externalId?: string
        kind?: 'product' | 'offer'
        label?: string
        planCode?: string
        active?: boolean
      },
    ) =>
      request<CaktoMapping>(`/payments/cakto/mappings/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    deleteMapping: (id: string) =>
      request<{ deleted: boolean; id: string }>(
        `/payments/cakto/mappings/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      ),
  },
}
