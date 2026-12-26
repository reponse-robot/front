import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CircleDollarSign,
  GraduationCap,
  KeyRound,
  Layers,
  ListOrdered,
  Pencil,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserX,
  Users,
  Webhook,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  PLAN_RESOURCE_LABELS,
  PRODUCT_TYPE_LABELS,
  normalizePlan,
  isPaidPlan,
  planLabel,
} from '@/lib/catalog'
import { formatCurrency, formatDate, formatDateTime, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import type {
  AdminUser,
  CaktoEvent,
  CaktoEventStatus,
  CaktoMapping,
  Order,
  OrderStatus,
  Plan,
  PlanResource,
  PlanResourceLabels,
  PlanResources,
  Product,
  ProductType,
} from '@/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  PasswordInput,
  Select,
  StatCard,
  Switch,
  Textarea,
} from '@/components/ui'

type Tab = 'products' | 'orders' | 'users' | 'plans' | 'queue'

const PRODUCT_TYPES = Object.keys(PRODUCT_TYPE_LABELS) as ProductType[]
const ORDER_STATUSES: OrderStatus[] = ['pending', 'paid', 'canceled', 'refunded']

const CAKTO_PAGE_SIZE = 20
const CAKTO_STATUS_LABELS: Record<CaktoEventStatus, string> = {
  RECEIVED: 'Recebido',
  PROCESSED: 'Processado',
  FAILED: 'Falha',
  IGNORED: 'Ignorado',
}
const CAKTO_STATUS_TONES: Record<CaktoEventStatus, 'warning' | 'success' | 'danger' | 'neutral'> = {
  RECEIVED: 'warning',
  PROCESSED: 'success',
  FAILED: 'danger',
  IGNORED: 'neutral',
}

interface CaktoMappingForm {
  id: string | null
  externalId: string
  kind: 'product' | 'offer'
  label: string
  planCode: string
}

const EMPTY_MAPPING_FORM: CaktoMappingForm = {
  id: null,
  externalId: '',
  kind: 'product',
  label: '',
  planCode: 'criador',
}

interface ProductForm {
  id: string | null
  type: ProductType
  title: string
  summary: string
  description: string
  price: string
  compareAtPrice: string
  durationLabel: string
  formatLabel: string
  includes: string
  accessUrl: string
  featured: boolean
  active: boolean
}

const EMPTY_FORM: ProductForm = {
  id: null,
  type: 'course',
  title: '',
  summary: '',
  description: '',
  price: '0',
  compareAtPrice: '',
  durationLabel: '',
  formatLabel: '',
  includes: '',
  accessUrl: '',
  featured: false,
  active: true,
}

function toForm(product: Product): ProductForm {
  return {
    id: product.id,
    type: product.type,
    title: product.title,
    summary: product.summary,
    description: product.description ?? '',
    price: String(product.price),
    compareAtPrice: product.compareAtPrice === null ? '' : String(product.compareAtPrice),
    durationLabel: product.durationLabel ?? '',
    formatLabel: product.formatLabel ?? '',
    includes: product.includes.join('\n'),
    accessUrl: product.accessUrl ?? '',
    featured: product.featured,
    active: product.active,
  }
}

interface PlanForm {
  id: string | null
  code: string
  name: string
  tagline: string
  priceMonthly: string
  monthlyQuota: string
  maxSocialAccounts: string
  features: string
  resources: PlanResources
  highlight: boolean
  active: boolean
  position: string
}

const DEFAULT_PLAN_RESOURCES: PlanResources = {
  automations: true,
  socialAccounts: true,
  shortLinks: true,
  analytics: false,
  tiktokBeta: false,
  store: true,
  broadcasts: false,
  exportData: false,
}

const EMPTY_PLAN_FORM: PlanForm = {
  id: null,
  code: '',
  name: '',
  tagline: '',
  priceMonthly: '39.90',
  monthlyQuota: '5000',
  maxSocialAccounts: '1',
  features: '',
  resources: { ...DEFAULT_PLAN_RESOURCES },
  highlight: false,
  active: true,
  position: '0',
}

function parseDecimalInput(value: string): number | null {
  const normalized = value.trim().replace(',', '.')
  if (!normalized) return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

function parseIntegerInput(value: string, min: number): number | null {
  const normalized = value.trim()
  if (!normalized) return null
  const parsed = Number(normalized)
  return Number.isInteger(parsed) && parsed >= min ? parsed : null
}

// Gera senha forte no navegador (Web Crypto) para o admin poder usar/copiar
// antes de salvar; a API também gera aleatoriamente quando o campo fica vazio.
const PASSWORD_GROUPS = [
  'ABCDEFGHJKLMNPQRSTUVWXYZ',
  'abcdefghijkmnopqrstuvwxyz',
  '23456789',
  '!@#$%&*',
]
const PASSWORD_ALPHABET = PASSWORD_GROUPS.join('')

function randomIndex(max: number): number {
  const buffer = new Uint32Array(1)
  window.crypto.getRandomValues(buffer)
  return (buffer[0] ?? 0) % max
}

function generateStrongPassword(length = 14): string {
  const chars: string[] = PASSWORD_GROUPS.map((group) => group.charAt(randomIndex(group.length)))
  while (chars.length < length) chars.push(PASSWORD_ALPHABET.charAt(randomIndex(PASSWORD_ALPHABET.length)))
  for (let index = chars.length - 1; index > 0; index -= 1) {
    const swapIndex = randomIndex(index + 1)
    const current = chars[index] ?? ''
    chars[index] = chars[swapIndex] ?? ''
    chars[swapIndex] = current
  }
  return chars.join('')
}

function toPlanForm(plan: Plan): PlanForm {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    tagline: plan.tagline,
    priceMonthly: String(plan.priceMonthly),
    monthlyQuota: String(plan.monthlyQuota ?? 0),
    maxSocialAccounts: String(plan.maxSocialAccounts ?? 1),
    features: plan.features.join('\n'),
    resources: { ...DEFAULT_PLAN_RESOURCES, ...plan.resources },
    highlight: plan.highlight,
    active: plan.active,
    position: String(plan.position),
  }
}

interface UserForm {
  id: string | null
  name: string
  email: string
  password: string
  type: 'user' | 'admin'
  /** Valores reais do catálogo + o pseudo-plano `gift` (Gift/cortesia, só no admin). */
  plan: string
  /** Plano pago espelhado quando `plan === 'gift'` (criador/pro/agencia). */
  giftPlan: string
  /** Dias de validade do Gift (vazio na edição = mantém a data atual). */
  giftDays: string
  /** Data de expiração atual do Gift (exibição na edição). */
  currentExpiresAt: string | null
  status: 'active' | 'inactive' | 'blocked'
  /** Envia as credenciais (senha informada ou gerada pela API) por e-mail. */
  sendCredentials: boolean
}

const EMPTY_USER_FORM: UserForm = {
  id: null,
  name: '',
  email: '',
  password: '',
  type: 'user',
  plan: 'gift',
  giftPlan: 'pro',
  giftDays: '90',
  currentExpiresAt: null,
  status: 'inactive',
  sendCredentials: false,
}

function toUserForm(user: {
  id: string
  name: string
  email: string
  type?: 'user' | 'admin'
  role?: 'user' | 'admin'
  plan: string
  manualAccess?: boolean
  isGift?: boolean
  giftExpired?: boolean
  accessExpiresAt?: string | null
  status: 'active' | 'inactive' | 'blocked'
}): UserForm {
  const type = (user.type ?? user.role) === 'admin' ? 'admin' : 'user'
  const normalizedPlan = normalizePlan(user.plan)
  // `isGift`/`giftExpired` cobrem também o Gift que já venceu e teve
  // `manualAccess` zerado pela rotina diária, preservando a data para edição.
  const isGift = type !== 'admin' && (user.manualAccess === true || user.isGift === true || user.giftExpired === true)
  const mirror = isGift ? normalizedPlan : 'pro'
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    password: '',
    type,
    plan: isGift ? 'gift' : normalizedPlan,
    giftPlan: isPaidPlan(mirror) ? mirror : 'pro',
    giftDays: '',
    currentExpiresAt: isGift ? (user.accessExpiresAt ?? null) : null,
    status: user.status === 'blocked' ? 'blocked' : user.status === 'inactive' ? 'inactive' : 'active',
    sendCredentials: false,
  }
}

function userPlanSelectValue(user: AdminUser): string {
  const isAdmin = (user.type ?? user.role) === 'admin'
  if (!isAdmin && (user.manualAccess === true || user.isGift === true || user.giftExpired === true)) {
    return `gift:${normalizePlan(user.plan)}`
  }
  return normalizePlan(user.plan)
}

export function Admin() {
  const queryClient = useQueryClient()
  const me = useAuth((state) => state.user)
  const [tab, setTab] = useState<Tab>('products')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState<ProductForm | null>(null)
  const [formError, setFormError] = useState('')
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [planForm, setPlanForm] = useState<PlanForm | null>(null)
  const [planError, setPlanError] = useState('')
  const [deletingPlan, setDeletingPlan] = useState<Plan | null>(null)
  const [userForm, setUserForm] = useState<UserForm | null>(null)
  const [userError, setUserError] = useState('')
  const [passwordUser, setPasswordUser] = useState<AdminUser | null>(null)
  const [passwordValue, setPasswordValue] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [passwordSendEmail, setPasswordSendEmail] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [caktoStatusFilter, setCaktoStatusFilter] = useState<CaktoEventStatus | ''>('')
  const [caktoSearch, setCaktoSearch] = useState('')
  const [caktoPage, setCaktoPage] = useState(0)
  const [caktoDetail, setCaktoDetail] = useState<CaktoEvent | null>(null)
  const [deletingCaktoEvent, setDeletingCaktoEvent] = useState<CaktoEvent | null>(null)
  const [mappingForm, setMappingForm] = useState<CaktoMappingForm>({ ...EMPTY_MAPPING_FORM })
  const [mappingError, setMappingError] = useState('')
  const [deletingMapping, setDeletingMapping] = useState<CaktoMapping | null>(null)

  const productsQuery = useQuery({
    queryKey: ['catalog', 'products'],
    queryFn: () => api.catalog.products(),
  })

  const ordersQuery = useQuery({
    queryKey: ['orders', 'all'],
    queryFn: () => api.orders.all(),
  })

  const usersQuery = useQuery({
    queryKey: ['users', 'all'],
    queryFn: api.users.list,
  })

  const plansQuery = useQuery({
    queryKey: ['catalog', 'plans', 'admin'],
    queryFn: () => api.catalog.plans(true),
  })

  const caktoStatusQuery = useQuery({
    queryKey: ['cakto', 'status'],
    queryFn: api.cakto.status,
    enabled: tab === 'queue',
    refetchInterval: tab === 'queue' ? 30_000 : false,
  })

  const caktoEventsQuery = useQuery({
    queryKey: ['cakto', 'events', caktoStatusFilter, caktoSearch.trim(), caktoPage],
    queryFn: () =>
      api.cakto.events({
        ...(caktoStatusFilter ? { status: caktoStatusFilter } : {}),
        ...(caktoSearch.trim() ? { q: caktoSearch.trim() } : {}),
        limit: CAKTO_PAGE_SIZE,
        offset: caktoPage * CAKTO_PAGE_SIZE,
      }),
    enabled: tab === 'queue',
  })

  const caktoMappingsQuery = useQuery({
    queryKey: ['cakto', 'mappings'],
    queryFn: api.cakto.mappings,
    enabled: tab === 'queue',
  })

  const queueQuery = useQuery({
    queryKey: ['queue', 'stats'],
    queryFn: api.queue.stats,
    enabled: tab === 'queue',
    refetchInterval: tab === 'queue' ? 15_000 : false,
  })

  const resourceQuery = useQuery({
    queryKey: ['plan', 'resources'],
    queryFn: api.plan.resources,
  })

  const products = productsQuery.data ?? []
  const orders = ordersQuery.data ?? []
  const users = usersQuery.data ?? []
  const plans = plansQuery.data ?? []
  const caktoStatus = caktoStatusQuery.data
  const caktoEvents = caktoEventsQuery.data
  const caktoEventsItems = caktoEvents?.items ?? []
  const caktoMappings = caktoMappingsQuery.data?.mappings ?? []
  const caktoPaidPlans = caktoMappingsQuery.data?.plans ?? []
  const resourceLabels: PlanResourceLabels = resourceQuery.data ?? PLAN_RESOURCE_LABELS

  const hasError =
    productsQuery.isError || ordersQuery.isError || usersQuery.isError || plansQuery.isError
  const isLoading =
    productsQuery.isLoading || ordersQuery.isLoading || usersQuery.isLoading || plansQuery.isLoading
  const firstError =
    productsQuery.error ?? ordersQuery.error ?? usersQuery.error ?? plansQuery.error ?? null

  function retryAll() {
    void productsQuery.refetch()
    void ordersQuery.refetch()
    void usersQuery.refetch()
    void plansQuery.refetch()
    void resourceQuery.refetch()
  }

  const countText = (value: number) => (hasError ? '—' : isLoading ? '…' : String(value))

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return orders
    return orders.filter(
      (order) =>
        order.productTitle.toLowerCase().includes(term) ||
        (order.userName ?? '').toLowerCase().includes(term) ||
        (order.userEmail ?? '').toLowerCase().includes(term),
    )
  }, [orders, search])

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return users
    return users.filter(
      (user) => user.name.toLowerCase().includes(term) || user.email.toLowerCase().includes(term),
    )
  }, [users, search])

  const paidPlanOptions = useMemo(
    () =>
      plans.length > 0
        ? plans
            .filter((plan) => plan.code !== 'free')
            .map((plan) => ({
              code: plan.code,
              name: plan.active ? plan.name : `${plan.name} (inativo)`,
            }))
        : [
            { code: 'criador', name: 'Criador' },
            { code: 'pro', name: 'Pro' },
            { code: 'agencia', name: 'Agência' },
          ],
    [plans],
  )

  const planOptions = useMemo(
    () => [
      { code: 'free', name: 'Sem plano (sem acesso)' },
      ...paidPlanOptions,
      // Pseudo-planos somente do painel admin: Gift espelhando um plano pago.
      ...paidPlanOptions.map((plan) => ({
        code: `gift:${plan.code}`,
        name: `Gift (${plan.name})`,
      })),
    ],
    [paidPlanOptions],
  )
  const activePlanCount = plans.filter((plan) => plan.active && plan.code !== 'free').length
  const atPlanLimit = activePlanCount >= 3

  const runQueue = useMutation({
    mutationFn: (batches: number) => api.queue.run(batches),
    onSuccess: (result) => {
      const processed = result.cycles.reduce((sum, cycle) => sum + cycle.processed, 0)
      const failed = result.cycles.reduce((sum, cycle) => sum + cycle.failed, 0)
      toast.success(
        `Fila processada: ${processed} item(ns), ${failed} falha(s), ${result.recovered} recuperado(s).`,
      )
      void queryClient.invalidateQueries({ queryKey: ['queue', 'stats'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const retryCaktoEvent = useMutation({
    mutationFn: (id: string) => api.cakto.retryEvent(id),
    onSuccess: (result) => {
      const status = result.event?.status
      toast.success(status ? `Evento reprocessado: ${CAKTO_STATUS_LABELS[status]}.` : 'Evento reprocessado.')
      void queryClient.invalidateQueries({ queryKey: ['cakto'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const deleteCaktoEvent = useMutation({
    mutationFn: (id: string) => api.cakto.deleteEvent(id),
    onSuccess: () => {
      toast.success('Evento Cakto excluído.')
      setDeletingCaktoEvent(null)
      setCaktoDetail(null)
      void queryClient.invalidateQueries({ queryKey: ['cakto'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const processCakto = useMutation({
    mutationFn: () => api.cakto.processPending(100),
    onSuccess: (result) => {
      toast.success(
        `Eventos pendentes: ${result.processed} processado(s) de ${result.found} encontrado(s).`,
      )
      void queryClient.invalidateQueries({ queryKey: ['cakto'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const saveMapping = useMutation({
    mutationFn: (data: CaktoMappingForm) => {
      const payload = {
        externalId: data.externalId.trim(),
        kind: data.kind,
        label: data.label.trim(),
        planCode: data.planCode,
      }
      if (data.id) return api.cakto.updateMapping(data.id, payload)
      return api.cakto.createMapping(payload)
    },
    onSuccess: () => {
      toast.success(mappingForm.id ? 'Mapeamento atualizado.' : 'Mapeamento salvo.')
      setMappingForm({ ...EMPTY_MAPPING_FORM, planCode: caktoPaidPlans[0]?.code ?? 'criador' })
      setMappingError('')
      void queryClient.invalidateQueries({ queryKey: ['cakto', 'mappings'] })
    },
    onError: (error: Error) => setMappingError(error.message),
  })

  const toggleMapping = useMutation({
    mutationFn: (mapping: CaktoMapping) =>
      api.cakto.updateMapping(mapping.id, { active: !mapping.active }),
    onSuccess: (_updated, mapping) => {
      toast.success(mapping.active ? 'Mapeamento desativado.' : 'Mapeamento ativado.')
      void queryClient.invalidateQueries({ queryKey: ['cakto', 'mappings'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const removeMapping = useMutation({
    mutationFn: (id: string) => api.cakto.deleteMapping(id),
    onSuccess: () => {
      toast.success('Mapeamento excluído.')
      setDeletingMapping(null)
      void queryClient.invalidateQueries({ queryKey: ['cakto', 'mappings'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const saveProduct = useMutation({
    mutationFn: async (data: ProductForm) => {
      const payload = {
        type: data.type,
        title: data.title.trim(),
        summary: data.summary.trim(),
        description: data.description.trim() || null,
        price: parseDecimalInput(data.price) ?? 0,
        compareAtPrice: data.compareAtPrice.trim() ? parseDecimalInput(data.compareAtPrice) : null,
        durationLabel: data.durationLabel.trim() || null,
        formatLabel: data.formatLabel.trim() || null,
        includes: data.includes
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        accessUrl: data.accessUrl.trim() || null,
        featured: data.featured,
        active: data.active,
      }
      if (data.id) return api.catalog.updateProduct(data.id, payload)
      return api.catalog.createProduct(payload)
    },
    onSuccess: () => {
      toast.success(form?.id ? 'Serviço atualizado.' : 'Serviço criado.')
      setForm(null)
      setFormError('')
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'products'] })
    },
    onError: (error: Error) => setFormError(error.message),
  })

  const removeProduct = useMutation({
    mutationFn: (id: string) => api.catalog.removeProduct(id),
    onSuccess: (result) => {
      toast.success(result.archived ? 'Serviço desativado (tem pedidos ligados a ele).' : 'Serviço removido.')
      setDeleting(null)
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'products'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const setOrderStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) => api.orders.setStatus(id, status),
    onSuccess: () => {
      toast.success('Pedido atualizado.')
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'products'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const setPlan = useMutation({
    mutationFn: ({
      id,
      plan,
      gift,
      giftDays,
    }: {
      id: string
      plan: string
      gift?: boolean
      giftDays?: number
    }) =>
      api.users.setPlan(id, plan, {
        ...(gift === undefined ? {} : { gift }),
        ...(giftDays === undefined ? {} : { giftDays }),
      }),
    onSuccess: (user, variables) => {
      toast.success(
        variables.gift
          ? user.giftExpired
            ? `Gift (${planLabel(user.plan)}) atualizado para ${user.name}; a validade vencida foi mantida — edite o usuário e informe novos dias para renovar.`
            : `Gift (${planLabel(user.plan)}) concedido a ${user.name}.`
          : `Plano de ${user.name} agora é ${planLabel(user.plan)}.`,
      )
      void queryClient.invalidateQueries({ queryKey: ['users', 'all'] })
      void queryClient.invalidateQueries({ queryKey: ['plan', 'access'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const setUserType = useMutation({
    mutationFn: ({ id, type }: { id: string; type: 'user' | 'admin' }) =>
      api.users.setType(id, type),
    onSuccess: (user) => {
      toast.success(
        (user.type ?? user.role) === 'admin'
          ? `${user.name} agora é administrador.`
          : `${user.name} agora é usuário comum.`,
      )
      void queryClient.invalidateQueries({ queryKey: ['users', 'all'] })
      void queryClient.invalidateQueries({ queryKey: ['plan', 'access'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const saveUser = useMutation({
    mutationFn: (data: UserForm) => {
      const gift = data.plan === 'gift'
      const plan = gift ? normalizePlan(data.giftPlan) : data.plan
      const type = gift ? 'user' : data.type
      const giftDaysValue =
        gift && data.giftDays.trim() !== '' ? Number(data.giftDays.trim()) : undefined
      if (data.id) {
        return api.users.update(data.id, {
          name: data.name.trim(),
          email: data.email.trim().toLowerCase(),
          ...(data.password ? { password: data.password } : {}),
          type,
          plan,
          gift,
          ...(giftDaysValue !== undefined ? { giftDays: giftDaysValue } : {}),
          status: data.status,
          ...(data.sendCredentials ? { sendCredentials: true } : {}),
        })
      }
      // Contas criadas pelo admin nascem pendentes: recebem link/código de
      // validação por e-mail e, ao validar, a senha é gerada e enviada.
      return api.users.create({
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        type,
        plan,
        gift,
        ...(giftDaysValue !== undefined ? { giftDays: giftDaysValue } : {}),
      })
    },
    onSuccess: (result) => {
      if (!userForm?.id) {
        const sent = result.verificationSent === true
        toast.success(
          sent
            ? 'Usuário criado. E-mail de ativação enviado; a senha será enviada quando o e-mail for validado.'
            : 'Usuário criado, mas não foi possível entregar o e-mail de ativação.',
        )
        if (result.verificationUrl) {
          toast('Link de ativação (desenvolvimento)', {
            description: result.verificationUrl,
            duration: 15000,
          })
        }
      } else {
        const emailStatus = result.credentialsEmail
        const generatedPassword = result.generatedPassword
        let message = 'Usuário atualizado.'
        if (emailStatus?.delivered) message += ' Credenciais enviadas para o e-mail do usuário.'
        else if (emailStatus) message += ' Não foi possível entregar o e-mail de credenciais.'
        toast.success(message)
        if (generatedPassword && !emailStatus?.delivered) {
          toast(`Senha gerada: ${generatedPassword}`, {
            description: 'Copie agora: a senha não será exibida novamente.',
            duration: 15000,
          })
        }
      }
      setUserForm(null)
      setUserError('')
      void queryClient.invalidateQueries({ queryKey: ['users', 'all'] })
    },
    onError: (error: Error) => setUserError(error.message),
  })

  const setUserStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'inactive' | 'blocked' }) =>
      api.users.setStatus(id, status),
    onSuccess: (user) => {
      toast.success(
        user.status === 'active'
          ? 'Usuário ativado.'
          : user.status === 'blocked'
            ? 'Usuário bloqueado.'
            : 'Usuário desativado.',
      )
      void queryClient.invalidateQueries({ queryKey: ['users', 'all'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const setUserPassword = useMutation({
    mutationFn: ({ id, password, sendEmail }: { id: string; password: string; sendEmail: boolean }) =>
      api.users.setPassword(id, {
        ...(password ? { newPassword: password } : {}),
        ...(sendEmail ? { sendEmail: true } : {}),
      }),
    onSuccess: (result) => {
      const emailStatus = result.credentialsEmail
      let message = result.message || 'Senha alterada.'
      if (emailStatus?.delivered) message = 'Senha alterada e credenciais enviadas por e-mail.'
      else if (emailStatus) message = 'Senha alterada, mas o e-mail de credenciais não foi entregue.'
      toast.success(message)
      if (result.generatedPassword && !emailStatus?.delivered) {
        toast(`Senha gerada: ${result.generatedPassword}`, {
          description: 'Copie agora: a senha não será exibida novamente.',
          duration: 15000,
        })
      }
      setPasswordUser(null)
      setPasswordValue('')
      setPasswordConfirm('')
      setPasswordSendEmail(false)
      setPasswordError('')
    },
    onError: (error: Error) => setPasswordError(error.message),
  })

  function onSubmitPassword(event: FormEvent) {
    event.preventDefault()
    if (!passwordUser) return
    if (passwordValue && passwordValue.length < 8) {
      setPasswordError('A nova senha deve ter pelo menos 8 caracteres.')
      return
    }
    if (passwordValue !== passwordConfirm) {
      setPasswordError('As senhas não conferem.')
      return
    }
    if (!passwordValue && !passwordSendEmail) {
      setPasswordError('Informe uma senha ou marque “Enviar por e-mail” para gerar uma automaticamente.')
      return
    }
    setPasswordError('')
    setUserPassword.mutate({
      id: passwordUser.id,
      password: passwordValue,
      sendEmail: passwordSendEmail,
    })
  }

  function onSubmitUser(event: FormEvent) {
    event.preventDefault()
    if (!userForm) return
    if (userForm.name.trim().length < 2) {
      setUserError('Informe o nome do usuário.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userForm.email.trim())) {
      setUserError('Informe um e-mail válido.')
      return
    }
    // Na edição, senha informada precisa ter o mínimo; na criação a senha é
    // gerada e enviada somente após a validação do e-mail.
    if (userForm.id && userForm.password && userForm.password.length < 8) {
      setUserError('A senha deve ter pelo menos 8 caracteres.')
      return
    }
    if (userForm.plan === 'gift') {
      if (!isPaidPlan(userForm.giftPlan)) {
        setUserError('Escolha o plano pago que o Gift deve espelhar (Criador, Pro ou Agência).')
        return
      }
      if (userForm.giftDays.trim() !== '') {
        const days = Number(userForm.giftDays.trim())
        if (!Number.isInteger(days) || days < 0 || days > 3650) {
          setUserError(
            'Informe os dias de validade do Gift (1 a 3650; 0 = sem expiração) ou deixe vazio para manter a data atual.',
          )
          return
        }
      }
    }
    setUserError('')
    saveUser.mutate(userForm)
  }

  const savePlan = useMutation({
    mutationFn: async (data: PlanForm) => {
      const payload = {
        name: data.name.trim(),
        tagline: data.tagline.trim(),
        priceMonthly: parseDecimalInput(data.priceMonthly) ?? 0,
        monthlyQuota: parseIntegerInput(data.monthlyQuota, 0) ?? 0,
        maxSocialAccounts: parseIntegerInput(data.maxSocialAccounts, 1) ?? 1,
        features: data.features
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        resources: data.resources,
        highlight: data.highlight,
        active: data.active,
        position: parseIntegerInput(data.position, 0) ?? 0,
      }
      if (data.id) return api.catalog.updatePlan(data.id, payload)
      return api.catalog.createPlan({ ...payload, code: data.code.trim().toLowerCase() })
    },
    onSuccess: () => {
      toast.success(planForm?.id ? 'Plano atualizado.' : 'Plano criado.')
      setPlanForm(null)
      setPlanError('')
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'plans'] })
      void queryClient.invalidateQueries({ queryKey: ['plan', 'access'] })
    },
    onError: (error: Error) => setPlanError(error.message),
  })

  const togglePlanActive = useMutation({
    mutationFn: (plan: Plan) => api.catalog.updatePlan(plan.id, { active: !plan.active }),
    onSuccess: (_updated, plan) => {
      toast.success(plan.active ? 'Plano desativado.' : 'Plano ativado.')
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'plans'] })
      void queryClient.invalidateQueries({ queryKey: ['plan', 'access'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const removePlan = useMutation({
    mutationFn: (id: string) => api.catalog.removePlan(id),
    onSuccess: (result) => {
      toast.success(
        result.archived
          ? `Plano desativado (${result.users ?? 0} usuário(s) nele).`
          : 'Plano excluído.',
      )
      setDeletingPlan(null)
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'plans'] })
      void queryClient.invalidateQueries({ queryKey: ['plan', 'access'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const expireSubscriptions = useMutation({
    mutationFn: api.plan.expire,
    onSuccess: (result) => {
      const extra = result.giftsExpired !== undefined || result.automationsDeactivated !== undefined || result.notified !== undefined
      toast.success(
        extra
          ? `Verificação concluída: ${result.downgraded} assinatura(s) vencida(s) · ${result.giftsExpired ?? 0} Gift(s) vencido(s) · ${result.automationsDeactivated ?? 0} automação(ões) desligada(s) · ${result.notified ?? 0} aviso(s) por e-mail.`
          : `Verificação concluída: ${result.downgraded} conta(s) voltaram para sem plano · ${result.skippedAdmin} admin(s) preservado(s) · ${result.skippedManual} liberação(ões) manual(is) preservada(s).`,
      )
      void queryClient.invalidateQueries({ queryKey: ['users', 'all'] })
      void queryClient.invalidateQueries({ queryKey: ['plan', 'access'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  function onSubmitPlan(event: FormEvent) {
    event.preventDefault()
    if (!planForm) return
    if (planForm.name.trim().length < 2) {
      setPlanError('Informe o nome do plano.')
      return
    }
    if (!planForm.id && !/^[a-z0-9][a-z0-9_-]{1,31}$/.test(planForm.code.trim().toLowerCase())) {
      setPlanError('Código inválido: use minúsculas, números, - ou _ (2 a 32 caracteres).')
      return
    }
    if (parseDecimalInput(planForm.priceMonthly) === null || (parseDecimalInput(planForm.priceMonthly) ?? 0) <= 0) {
      setPlanError('Informe um preço mensal maior que zero. Não existe plano gratuito.')
      return
    }
    if (parseIntegerInput(planForm.monthlyQuota, 1) === null) {
      setPlanError('Informe a cota mensal de execuções como número inteiro maior ou igual a 1.')
      return
    }
    if (parseIntegerInput(planForm.maxSocialAccounts, 1) === null) {
      setPlanError('Informe o máximo de contas sociais como número inteiro maior ou igual a 1.')
      return
    }
    if (parseIntegerInput(planForm.position, 0) === null) {
      setPlanError('Informe a posição como número inteiro maior ou igual a zero.')
      return
    }
    if (!planForm.id && atPlanLimit) {
      setPlanError('Limite de 3 planos comerciais ativos atingido. Desative ou remova um plano antes de criar outro.')
      return
    }
    if (planForm.id && planForm.active) {
      const found = plans.find((plan) => plan.id === planForm.id)
      if (found && !found.active && activePlanCount >= 3) {
        setPlanError('Limite de 3 planos comerciais ativos atingido. Desative outro plano antes de reativar este.')
        return
      }
    }
    setPlanError('')
    savePlan.mutate(planForm)
  }

  function resetMappingForm() {
    setMappingForm({ ...EMPTY_MAPPING_FORM, planCode: caktoPaidPlans[0]?.code ?? 'criador' })
    setMappingError('')
  }

  function editMapping(mapping: CaktoMapping) {
    setMappingError('')
    setMappingForm({
      id: mapping.id,
      externalId: mapping.externalId,
      kind: mapping.kind,
      label: mapping.label,
      planCode: mapping.planCode,
    })
  }

  function onSubmitMapping(event: FormEvent) {
    event.preventDefault()
    if (!mappingForm.externalId.trim()) {
      setMappingError('Informe o ID do produto ou da oferta na Cakto.')
      return
    }
    if (!mappingForm.planCode || !caktoPaidPlans.some((plan) => plan.code === mappingForm.planCode)) {
      setMappingError('Selecione um plano pago ativo (Criador, Pro ou Agência).')
      return
    }
    setMappingError('')
    saveMapping.mutate(mappingForm)
  }

  async function openCaktoEvent(id: string) {
    try {
      const result = await api.cakto.event(id)
      setCaktoDetail(result.event)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível carregar o evento.')
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!form) return
    if (form.title.trim().length < 3) {
      setFormError('Informe o nome do serviço.')
      return
    }
    if (parseDecimalInput(form.price) === null) {
      setFormError('Informe um preço válido (0 ou mais).')
      return
    }
    if (form.compareAtPrice.trim() && parseDecimalInput(form.compareAtPrice) === null) {
      setFormError('O preço "de" deve ser um valor válido (0 ou mais) ou ficar vazio.')
      return
    }
    setFormError('')
    saveProduct.mutate(form)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Administração"
        description="Serviços, pedidos, usuários, planos, fila FIFO e webhooks do DMGo."
      />

      <nav
        className="scrollbar-thin flex gap-1 overflow-x-auto border-b border-ink-300/70"
        role="tablist"
        aria-label="Seções da administração"
      >
        {[
          { value: 'products' as Tab, label: `Serviços (${countText(products.length)})`, icon: GraduationCap },
          { value: 'orders' as Tab, label: `Pedidos (${countText(orders.length)})`, icon: CircleDollarSign },
          { value: 'users' as Tab, label: `Usuários (${countText(users.length)})`, icon: Users },
          { value: 'plans' as Tab, label: `Planos (${countText(plans.length)})`, icon: Layers },
          { value: 'queue' as Tab, label: 'Fila e webhooks', icon: ListOrdered },
        ].map((item) => {
          const Icon = item.icon
          const active = tab === item.value
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.value)
                setSearch('')
              }}
              className={cn(
                '-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors',
                active
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-ink-500 hover:text-ink-800',
              )}
            >
              <Icon size={15} /> {item.label}
            </button>
          )
        })}
      </nav>

      {hasError ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          <AlertTriangle size={16} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Não foi possível carregar os dados da administração.</p>
            <p className="mt-0.5 text-red-700">
              {firstError instanceof Error ? firstError.message : 'Verifique a API e o banco de dados.'}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={retryAll}>
            Tentar novamente
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Usuários" value={countText(users.length)} icon={<Users size={16} />} />
        <StatCard
          label="Ativos"
          value={countText(users.filter((user) => user.status === 'active').length)}
          icon={<UserCheck size={16} />}
          tone="success"
        />
        <StatCard
          label="Pendentes"
          value={countText(users.filter((user) => user.status === 'inactive').length)}
          icon={<UserX size={16} />}
          tone="warning"
        />
        <StatCard
          label="Desativados"
          value={countText(users.filter((user) => user.status === 'blocked').length)}
          icon={<UserX size={16} />}
          tone="danger"
        />
        <StatCard
          label="Planos ativos"
          value={countText(plans.filter((plan) => plan.active).length)}
          icon={<Layers size={16} />}
          tone="brand"
        />
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-accent-200 bg-accent-50 px-3 py-2 text-xs text-accent-800">
        <ShieldCheck size={15} /> Área restrita a administradores. Admin tem todos os recursos liberados, incluindo
        exportação, e não paga plano. Contas Gift (Criador, Pro ou Agência, com validade em dias) são concedidas
        individualmente na aba Usuários; ao vencer, o acesso é bloqueado e as automações são desligadas (reativação
        manual após renovar). O acesso do comprador é liberado quando o pedido fica como “Liberado”.
      </div>

      {tab === 'orders' || tab === 'users' ? (
        <div className="relative max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tab === 'orders' ? 'Buscar por serviço ou pessoa' : 'Buscar por nome ou e-mail'}
            className="pl-9"
            aria-label="Buscar"
          />
        </div>
      ) : null}

      {tab === 'products' ? (
        <>
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-ink-300/50 px-4 py-3">
              <div>
                <p className="text-sm font-semibold">Catálogo</p>
                <p className="text-xs text-ink-500">
                  Serviços inativos continuam no histórico dos pedidos, mas saem da loja.
                </p>
              </div>
              <Button size="sm" onClick={() => setForm({ ...EMPTY_FORM })}>
                <Plus size={15} /> Novo serviço
              </Button>
            </div>

            {products.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<GraduationCap size={22} />}
                  title="Catálogo vazio"
                  description="Cadastre o primeiro serviço para que ele apareça na loja dos usuários."
                />
              </div>
            ) : (
              <div className="divide-y divide-ink-300/40">
                {products.map((product) => (
                  <div key={product.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-medium">{product.title}</p>
                        <Badge tone="neutral">{PRODUCT_TYPE_LABELS[product.type]}</Badge>
                        {product.featured ? <Badge tone="accent">Destaque</Badge> : null}
                        {product.active ? null : <Badge tone="danger">Inativo</Badge>}
                      </div>
                      <p className="truncate text-xs text-ink-500">{product.summary}</p>
                    </div>
                    <span className="text-sm font-medium tabular-nums">
                      {product.price === 0 ? 'Grátis' : formatCurrency(product.price)}
                    </span>
                    <Button variant="ghost" size="icon" onClick={() => setForm(toForm(product))} aria-label="Editar">
                      <Pencil size={15} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleting(product)} aria-label="Remover">
                      <Trash2 size={15} className="text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      ) : tab === 'orders' ? (
        <Card className="overflow-hidden">
          {filteredOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CircleDollarSign size={22} />}
                title="Nenhum pedido"
                description="Assim que alguém solicitar um serviço na loja, o pedido aparece aqui para confirmação."
              />
            </div>
          ) : (
            <div className="divide-y divide-ink-300/40">
              {filteredOrders.map((order) => (
                <OrderRow
                  key={order.id}
                  order={order}
                  onChange={(status) => setOrderStatus.mutate({ id: order.id, status })}
                  busy={setOrderStatus.isPending}
                />
              ))}
            </div>
          )}
        </Card>
      ) : tab === 'users' ? (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-ink-300/50 px-4 py-3">
            <div>
              <p className="text-sm font-semibold">Usuários</p>
              <p className="text-xs text-ink-500">
                Cadastre, ative/desative (A/D), defina o tipo (usuário/admin) e o plano de cada conta.
              </p>
            </div>
            <Button size="sm" onClick={() => setUserForm({ ...EMPTY_USER_FORM })}>
              <Plus size={15} /> Novo usuário
            </Button>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Users size={22} />}
                title={usersQuery.isError ? 'Falha ao carregar' : 'Nenhum usuário'}
                description={
                  usersQuery.isError
                    ? 'A API não respondeu. Use "Tentar novamente" acima.'
                    : 'Ajuste a busca ou cadastre a primeira conta.'
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-ink-300/40">
              {filteredUsers.map((user) => (
                <div key={user.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-medium">{user.name}</p>
                      {(user.type ?? user.role) === 'admin' ? <Badge tone="accent">Admin</Badge> : null}
                      {user.manualAccess === true || user.isGift === true ? (
                        <Badge tone={user.giftExpired ? 'warning' : 'accent'}>
                          {user.giftExpired ? 'Gift vencido' : 'Gift'}
                        </Badge>
                      ) : null}
                      {user.manualAccess !== true && user.isGift !== true && user.accessExpiredAt ? (
                        <Badge tone="warning">Plano vencido</Badge>
                      ) : null}
                      <Badge
                        tone={
                          user.status === 'blocked' ? 'danger' : user.status === 'inactive' ? 'warning' : 'success'
                        }
                      >
                        {user.status === 'blocked'
                          ? 'D · Desativado'
                          : user.status === 'inactive'
                            ? 'P · Pendente (e-mail)'
                            : 'A · Ativo'}
                      </Badge>
                      {user.emailVerified === false ? <Badge tone="warning">E-mail pendente</Badge> : null}
                    </div>
                    <p className="truncate text-xs text-ink-500">
                      {user.email} · desde {formatDate(user.createdAt)}
                      {user.accessExpiresAt
                        ? ` · ${user.giftExpired ? 'Gift venceu em' : 'Gift válido até'} ${formatDate(user.accessExpiresAt)}`
                        : ''}
                    </p>
                  </div>
                  <Select
                    value={(user.type ?? user.role) === 'admin' ? 'admin' : 'user'}
                    onChange={(event) =>
                      setUserType.mutate({
                        id: user.id,
                        type: event.target.value === 'admin' ? 'admin' : 'user',
                      })
                    }
                    disabled={user.id === me?.id || setUserType.isPending}
                    className="h-9 w-28"
                    aria-label={`Tipo de ${user.name}`}
                    title={
                      user.id === me?.id
                        ? 'Você não pode remover o próprio acesso de administrador'
                        : 'Alterar tipo de conta (usuário comum ou administrador)'
                    }
                  >
                    <option value="user">Usuário</option>
                    <option value="admin">Admin</option>
                  </Select>
                  <Select
                    value={userPlanSelectValue(user)}
                    onChange={(event) => {
                      const value = event.target.value
                      if (value.startsWith('gift:')) {
                        setPlan.mutate({ id: user.id, plan: value.slice('gift:'.length), gift: true })
                      } else {
                        setPlan.mutate({ id: user.id, plan: value, gift: false })
                      }
                    }}
                    className="h-9 w-44"
                    aria-label={`Plano de ${user.name}`}
                    title="Alterar plano do usuário (Gift é uma cortesia que espelha o plano escolhido; edite o usuário para ajustar os dias de validade)"
                  >
                    {planOptions.map((plan) => (
                      <option
                        key={plan.code}
                        value={plan.code}
                        disabled={plan.code.startsWith('gift:') && user.id === me?.id}
                      >
                        {plan.name}
                      </option>
                    ))}
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setPasswordUser(user)
                      setPasswordValue('')
                      setPasswordConfirm('')
                      setPasswordSendEmail(false)
                      setPasswordError('')
                    }}
                    aria-label={`Alterar senha de ${user.name}`}
                    title="Alterar senha (suporte)"
                  >
                    <KeyRound size={15} />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setUserStatus.mutate({
                        id: user.id,
                        // Desativar = blocked (distinto de `inactive`, reservado ao
                        // cadastro aguardando a validação de e-mail).
                        status: user.status === 'active' ? 'blocked' : 'active',
                      })
                    }
                    disabled={user.id === me?.id || setUserStatus.isPending}
                    aria-label={user.status === 'active' ? `Desativar ${user.name}` : `Ativar ${user.name}`}
                    title={
                      user.id === me?.id
                        ? 'Você não pode desativar a própria conta'
                        : user.status === 'active'
                          ? 'Desativar usuário (status D)'
                          : 'Ativar usuário (status A)'
                    }
                  >
                    {user.status === 'active' ? (
                      <>
                        <UserX size={14} /> Desativar
                      </>
                    ) : (
                      <>
                        <UserCheck size={14} /> Ativar
                      </>
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setUserForm(toUserForm(user))}
                    aria-label={`Editar usuário ${user.name}`}
                  >
                    <Pencil size={15} />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : tab === 'queue' ? (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ListOrdered size={18} className="text-brand-600" />
                <div>
                  <p className="text-sm font-semibold">Fila FIFO de processamento</p>
                  <p className="text-xs text-ink-500">
                    Eventos de comentário aguardando processamento em lotes de 100 com claimToken. O worker roda
                    automaticamente fora de serverless.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void queueQuery.refetch()}
                  disabled={queueQuery.isFetching}
                >
                  <RefreshCw size={14} className={queueQuery.isFetching ? 'animate-spin' : ''} /> Atualizar
                </Button>
                <Button
                  size="sm"
                  onClick={() => runQueue.mutate(1)}
                  disabled={runQueue.isPending}
                >
                  <Power size={14} /> {runQueue.isPending ? 'Processando…' : 'Processar lote agora'}
                </Button>
              </div>
            </div>

            {queueQuery.isError ? (
              <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {queueQuery.error instanceof Error
                  ? queueQuery.error.message
                  : 'Não foi possível carregar as estatísticas da fila.'}
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  label="Pendentes"
                  value={queueQuery.data ? formatNumber(queueQuery.data.pending) : '—'}
                  icon={<ListOrdered size={16} />}
                  tone="brand"
                />
                <StatCard
                  label="Processando"
                  value={queueQuery.data ? formatNumber(queueQuery.data.processing) : '—'}
                  icon={<RefreshCw size={16} />}
                  tone="warning"
                />
                <StatCard
                  label="Falhas definitivas"
                  value={queueQuery.data ? formatNumber(queueQuery.data.failed) : '—'}
                  icon={<AlertTriangle size={16} />}
                  tone="danger"
                />
                <StatCard
                  label="Worker"
                  value={queueQuery.data ? (queueQuery.data.workerRunning ? 'Ativo' : 'Parado') : '—'}
                  hint="Parado em serverless: use o cron /queue/cron ou o botão acima."
                  icon={<Power size={16} />}
                  tone={queueQuery.data?.workerRunning ? 'success' : 'neutral'}
                />
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <Webhook size={18} className="mt-0.5 text-brand-600" />
                <div>
                  <p className="text-sm font-semibold">Webhook Cakto</p>
                  <p className="text-xs text-ink-500">
                    O plano concedido vem sempre do mapeamento local produto/oferta → plano — nunca do nome ou
                    valor pago. Sem mapeamento ativo o evento fica como Falha para revisão.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void caktoStatusQuery.refetch()
                    void caktoEventsQuery.refetch()
                    void caktoMappingsQuery.refetch()
                  }}
                  disabled={caktoStatusQuery.isFetching}
                >
                  <RefreshCw size={14} className={caktoStatusQuery.isFetching ? 'animate-spin' : ''} /> Atualizar
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => processCakto.mutate()}
                  disabled={processCakto.isPending}
                  title="Processa eventos RECEIVED pendentes (útil em serverless)"
                >
                  <Power size={14} /> {processCakto.isPending ? 'Processando…' : 'Processar pendentes'}
                </Button>
              </div>
            </div>

            {caktoStatusQuery.isError ? (
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                <span>
                  {caktoStatusQuery.error instanceof Error
                    ? caktoStatusQuery.error.message
                    : 'Não foi possível carregar o status do webhook Cakto.'}
                </span>
                <Button variant="secondary" size="sm" onClick={() => void caktoStatusQuery.refetch()}>
                  Tentar novamente
                </Button>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-ink-300/60 bg-canvas p-3">
                  <p className="text-xs font-medium text-ink-700">URL pública do webhook</p>
                  <code className="mt-1 block break-all rounded bg-surface px-2 py-1 text-xs text-ink-800">
                    {caktoStatus?.webhookUrl ?? 'Defina PUBLIC_API_URL ou CAKTO_WEBHOOK_URL no .env da API'}
                  </code>
                  <p className="mt-1 text-[11px] text-ink-500">
                    POST {caktoStatus?.webhookPath ?? '/api/v1/payments/webhooks/cakto'}
                  </p>
                </div>
                <div className="rounded-lg border border-ink-300/60 bg-canvas p-3 text-xs text-ink-600">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {caktoStatus ? (
                      caktoStatus.configured ? (
                        <Badge tone="success">Configurado ({caktoStatus.secretCount} segredo(s))</Badge>
                      ) : (
                        <Badge tone="danger">Sem CAKTO_WEBHOOK_SECRET</Badge>
                      )
                    ) : (
                      <Badge tone="neutral">Carregando…</Badge>
                    )}
                    {caktoStatus ? (
                      <Badge tone={caktoStatus.allowBodySecret ? 'info' : 'neutral'}>
                        Fallback body secret {caktoStatus.allowBodySecret ? 'ligado' : 'desligado'}
                      </Badge>
                    ) : null}
                    {caktoStatus ? <Badge tone="neutral">Tolerância {caktoStatus.toleranceSeconds}s</Badge> : null}
                    {caktoStatus ? <Badge tone="neutral">Retenção {caktoStatus.retentionDays}d</Badge> : null}
                  </div>
                  {caktoStatus && !caktoStatus.configured ? (
                    <p className="mt-2 text-xs text-red-700">
                      Configure CAKTO_WEBHOOK_SECRET no .env da API (sem ele o webhook responde 503). Cadastre a
                      URL acima no painel da Cakto.
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-ink-500">
                      Cadastre a URL acima no painel da Cakto. Segredos nunca são exibidos aqui.
                    </p>
                  )}
                  {caktoStatus ? (
                    <p className="mt-2 text-[11px] text-ink-500">
                      Recebidos {caktoStatus.counts.RECEIVED} · Processados {caktoStatus.counts.PROCESSED} · Falhas{' '}
                      {caktoStatus.counts.FAILED} · Ignorados {caktoStatus.counts.IGNORED}
                    </p>
                  ) : null}
                </div>
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-ink-300/50 px-4 py-3">
              <Layers size={16} className="text-brand-600" />
              <div>
                <p className="text-sm font-semibold">Mapeamento de produtos/ofertas → planos</p>
                <p className="text-xs text-ink-500">
                  O plano concedido vem do mapeamento local (oferta tem prioridade sobre produto; só Criador, Pro e
                  Agência). Sem mapeamento ativo o evento fica como Falha (unmapped-product) para revisão — depois
                  de mapear, use Reprocessar.
                </p>
              </div>
            </div>

            <div className="grid gap-4 border-b border-ink-300/40 p-4 lg:grid-cols-[minmax(0,1fr)_260px]">
              <form onSubmit={onSubmitMapping} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="ID na Cakto" htmlFor="cakto-mapping-external">
                    <Input
                      id="cakto-mapping-external"
                      value={mappingForm.externalId}
                      onChange={(event) => setMappingForm({ ...mappingForm, externalId: event.target.value })}
                      placeholder="product.id ou offer.id"
                    />
                  </Field>
                  <Field label="Tipo" htmlFor="cakto-mapping-kind">
                    <Select
                      id="cakto-mapping-kind"
                      value={mappingForm.kind}
                      onChange={(event) =>
                        setMappingForm({
                          ...mappingForm,
                          kind: event.target.value === 'offer' ? 'offer' : 'product',
                        })
                      }
                    >
                      <option value="product">Produto</option>
                      <option value="offer">Oferta</option>
                    </Select>
                  </Field>
                  <Field label="Rótulo (opcional)" htmlFor="cakto-mapping-label">
                    <Input
                      id="cakto-mapping-label"
                      value={mappingForm.label}
                      onChange={(event) => setMappingForm({ ...mappingForm, label: event.target.value })}
                      placeholder="Ex.: Criador mensal"
                    />
                  </Field>
                  <Field label="Plano concedido" htmlFor="cakto-mapping-plan">
                    <Select
                      id="cakto-mapping-plan"
                      value={mappingForm.planCode}
                      onChange={(event) => setMappingForm({ ...mappingForm, planCode: event.target.value })}
                      disabled={caktoPaidPlans.length === 0}
                    >
                      {caktoPaidPlans.length === 0 ? <option value="">Nenhum plano pago ativo</option> : null}
                      {caktoPaidPlans.map((plan) => (
                        <option key={plan.code} value={plan.code}>
                          {plan.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                {mappingError ? (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{mappingError}</p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" disabled={saveMapping.isPending || caktoPaidPlans.length === 0}>
                    <Plus size={14} />{' '}
                    {saveMapping.isPending
                      ? 'Salvando…'
                      : mappingForm.id
                        ? 'Salvar alterações'
                        : 'Adicionar mapeamento'}
                  </Button>
                  {mappingForm.id ? (
                    <Button type="button" variant="secondary" size="sm" onClick={resetMappingForm}>
                      Cancelar edição
                    </Button>
                  ) : null}
                </div>
              </form>
              <div className="rounded-lg border border-ink-300/60 bg-canvas p-3 text-xs text-ink-600">
                <p className="font-medium text-ink-800">Como funciona</p>
                <p className="mt-1">
                  1. Copie o <code className="rounded bg-surface px-1">product.id</code> ou{' '}
                  <code className="rounded bg-surface px-1">offer.id</code> do pedido no evento Cakto (abaixo).
                </p>
                <p className="mt-1">2. Escolha o tipo correto e o plano pago. Ofertas têm prioridade sobre produtos.</p>
                <p className="mt-1">
                  3. Ative o mapeamento e clique em <strong>Reprocessar</strong> no evento com falha.
                </p>
              </div>
            </div>

            {caktoMappingsQuery.isError ? (
              <div className="flex flex-wrap items-center gap-2 px-4 py-3 text-xs text-red-700">
                <span>
                  {caktoMappingsQuery.error instanceof Error
                    ? caktoMappingsQuery.error.message
                    : 'Não foi possível carregar os mapeamentos.'}
                </span>
                <Button variant="secondary" size="sm" onClick={() => void caktoMappingsQuery.refetch()}>
                  Tentar novamente
                </Button>
              </div>
            ) : caktoMappingsQuery.isLoading ? (
              <p className="px-4 py-4 text-xs text-ink-500">Carregando mapeamentos…</p>
            ) : caktoMappings.length === 0 ? (
              <p className="px-4 py-4 text-xs text-ink-500">
                Nenhum mapeamento cadastrado. Eventos de compra chegam como Falha (unmapped-product) até existir um
                mapeamento ativo.
              </p>
            ) : (
              <div className="divide-y divide-ink-300/40">
                {caktoMappings.map((mapping) => (
                  <div key={mapping.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={mapping.kind === 'offer' ? 'accent' : 'info'}>
                          {mapping.kind === 'offer' ? 'Oferta' : 'Produto'}
                        </Badge>
                        <code className="truncate rounded bg-canvas px-1.5 py-0.5 text-xs text-ink-800">
                          {mapping.externalId}
                        </code>
                        <Badge tone="brand">{planLabel(mapping.planCode)}</Badge>
                        {mapping.active ? (
                          <Badge tone="success">Ativo</Badge>
                        ) : (
                          <Badge tone="danger">Inativo</Badge>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-ink-500">{mapping.label || 'Sem rótulo'}</p>
                    </div>
                    <Switch
                      checked={mapping.active}
                      onChange={() => toggleMapping.mutate(mapping)}
                      label={
                        mapping.active
                          ? `Desativar mapeamento ${mapping.externalId}`
                          : `Ativar mapeamento ${mapping.externalId}`
                      }
                      disabled={toggleMapping.isPending}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => editMapping(mapping)}
                      aria-label={`Editar mapeamento ${mapping.externalId}`}
                    >
                      <Pencil size={15} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeletingMapping(mapping)}
                      aria-label={`Excluir mapeamento ${mapping.externalId}`}
                    >
                      <Trash2 size={15} className="text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-300/50 px-4 py-3">
              <div className="flex items-center gap-2">
                <Webhook size={16} className="text-brand-600" />
                <div>
                  <p className="text-sm font-semibold">Eventos Cakto</p>
                  <p className="text-xs text-ink-500">
                    Log idempotente por evento/pedido (payload sanitizado, sem segredo, documento, telefone ou
                    cartão). Reprocessar é idempotente e não duplica a concessão.
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void caktoEventsQuery.refetch()}
                disabled={caktoEventsQuery.isFetching}
              >
                <RefreshCw size={14} className={caktoEventsQuery.isFetching ? 'animate-spin' : ''} /> Atualizar
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-ink-300/40 px-4 py-3">
              <Select
                value={caktoStatusFilter}
                onChange={(event) => {
                  setCaktoStatusFilter(event.target.value as CaktoEventStatus | '')
                  setCaktoPage(0)
                }}
                className="h-9 w-44"
                aria-label="Filtrar eventos Cakto por status"
              >
                <option value="">Todos os status</option>
                {(Object.keys(CAKTO_STATUS_LABELS) as CaktoEventStatus[]).map((status) => (
                  <option key={status} value={status}>
                    {CAKTO_STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
              <div className="relative min-w-[220px] flex-1">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <Input
                  value={caktoSearch}
                  onChange={(event) => {
                    setCaktoSearch(event.target.value)
                    setCaktoPage(0)
                  }}
                  placeholder="Buscar por pedido, e-mail, produto ou evento"
                  className="pl-9"
                  aria-label="Buscar eventos Cakto"
                />
              </div>
            </div>

            {caktoEventsQuery.isError ? (
              <div className="flex flex-wrap items-center gap-2 px-4 py-4 text-xs text-red-700">
                <span>
                  {caktoEventsQuery.error instanceof Error
                    ? caktoEventsQuery.error.message
                    : 'Não foi possível carregar os eventos Cakto.'}
                </span>
                <Button variant="secondary" size="sm" onClick={() => void caktoEventsQuery.refetch()}>
                  Tentar novamente
                </Button>
              </div>
            ) : caktoEventsQuery.isLoading ? (
              <p className="px-4 py-4 text-xs text-ink-500">Carregando eventos…</p>
            ) : caktoEventsItems.length === 0 ? (
              <p className="px-4 py-4 text-xs text-ink-500">
                Nenhum evento Cakto encontrado{caktoSearch.trim() || caktoStatusFilter ? ' para os filtros atuais' : ''}.
              </p>
            ) : (
              <div className="divide-y divide-ink-300/40">
                {caktoEventsItems.map((event) => (
                  <div key={event.caktoEventId} className="space-y-1.5 px-4 py-3 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={CAKTO_STATUS_TONES[event.status]}>{CAKTO_STATUS_LABELS[event.status]}</Badge>
                      <span className="font-medium text-ink-800">{event.event}</span>
                      {event.orderId ? <span className="text-ink-500">pedido {event.orderId}</span> : null}
                      {event.orderStatus ? <Badge tone="neutral">{event.orderStatus}</Badge> : null}
                      <span className="ml-auto text-ink-500">{formatDateTime(event.receivedAt)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-600">
                      <span>{event.email ?? 'sem e-mail'}</span>
                      <span>
                        produto {event.productName ?? event.productId ?? '—'}
                        {event.offerId ? ` · oferta ${event.offerId}` : ''}
                      </span>
                      {event.amount !== null ? (
                        <span className="font-medium tabular-nums">{formatCurrency(event.amount)}</span>
                      ) : null}
                      <span>plano {event.planCode ? planLabel(event.planCode) : '—'}</span>
                      <span>tentativa(s): {event.attempts}</span>
                    </div>
                    {event.lastError ? <p className="text-red-700">Motivo/erro: {event.lastError}</p> : null}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button variant="ghost" size="sm" onClick={() => void openCaktoEvent(event.caktoEventId)}>
                        Ver payload
                      </Button>
                      {event.status === 'FAILED' || event.status === 'RECEIVED' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => retryCaktoEvent.mutate(event.caktoEventId)}
                          disabled={retryCaktoEvent.isPending}
                        >
                          <RefreshCw size={13} className={retryCaktoEvent.isPending ? 'animate-spin' : ''} />{' '}
                          Reprocessar
                        </Button>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeletingCaktoEvent(event)}
                        disabled={deleteCaktoEvent.isPending}
                        aria-label={`Excluir evento ${event.orderId ?? event.caktoEventId}`}
                      >
                        <Trash2 size={13} className="text-red-500" /> Excluir
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {caktoEvents && caktoEvents.total > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-300/40 px-4 py-3 text-xs text-ink-500">
                <span>
                  {caktoEvents.offset + 1}–{Math.min(caktoEvents.offset + caktoEvents.items.length, caktoEvents.total)} de{' '}
                  {formatNumber(caktoEvents.total)} evento(s) · retenção {caktoEvents.retentionDays} dia(s)
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={caktoPage === 0}
                    onClick={() => setCaktoPage((page) => Math.max(0, page - 1))}
                  >
                    Anterior
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!caktoEvents.hasMore}
                    onClick={() => setCaktoPage((page) => page + 1)}
                  >
                    Próxima
                  </Button>
                </div>
              </div>
            ) : null}
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-ink-300/50 px-4 py-3">
              <div>
                <p className="text-sm font-semibold">Planos</p>
                <p className="text-xs text-ink-500">
                  Até 3 planos comerciais ativos e todos pagos (Criador, Pro e Agência). Cada plano define preço, cota
                  mensal de execuções, limite de contas e recursos. Admin não paga e tem todos os recursos liberados
                  (incluindo exportação). Planos Gift (Criador, Pro ou Agência, com validade em dias) são concedidos
                  individualmente na aba Usuários, não são um 4º plano nem aparecem na vitrine; ao vencer, bloqueiam o
                  acesso e desligam as automações.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => expireSubscriptions.mutate()}
                  disabled={expireSubscriptions.isPending}
                  title="Verifica vencimentos de Gift e assinaturas: bloqueia o acesso, desliga automações e envia os avisos por e-mail"
                >
                  <RefreshCw size={15} /> Verificar assinaturas
                </Button>
                <Button
                  size="sm"
                  onClick={() => setPlanForm({ ...EMPTY_PLAN_FORM })}
                  disabled={atPlanLimit}
                  title={atPlanLimit ? 'Limite de 3 planos comerciais ativos atingido' : 'Criar plano'}
                >
                  <Plus size={15} /> Novo plano
                </Button>
              </div>
            </div>

            {plans.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Sparkles size={22} />}
                  title={plansQuery.isError ? 'Falha ao carregar' : 'Nenhum plano'}
                  description={
                    plansQuery.isError
                      ? 'A API não respondeu. Use "Tentar novamente" acima.'
                      : 'Crie o primeiro plano da plataforma.'
                  }
                />
              </div>
            ) : (
              <div className="divide-y divide-ink-300/40">
                {plans.map((plan) => {
                  const enabledCount = Object.values(plan.resources ?? {}).filter(Boolean).length
                  const totalResources = Object.keys(resourceLabels).length || 7
                  return (
                    <div key={plan.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-medium">{plan.name}</p>
                          <Badge tone="neutral">{plan.code}</Badge>
                          {plan.active ? (
                            <Badge tone="success">Ativo</Badge>
                          ) : (
                            <Badge tone="danger">Inativo</Badge>
                          )}
                          {plan.highlight ? <Badge tone="accent">Recomendado</Badge> : null}
                          <Badge tone={plan.resources?.exportData ? 'brand' : 'neutral'}>
                            {plan.resources?.exportData ? 'Exporta' : 'Sem exportação'}
                          </Badge>
                          <Badge tone="neutral">
                            {enabledCount}/{totalResources} recursos
                          </Badge>
                          <Badge tone="info">{formatNumber(plan.monthlyQuota ?? 0)} execuções/mês</Badge>
                          <Badge tone="neutral">{plan.maxSocialAccounts ?? 1} conta(s)</Badge>
                        </div>
                        <p className="truncate text-xs text-ink-500">{plan.tagline || 'Sem descrição'}</p>
                      </div>
                      <span className="text-sm font-medium tabular-nums">
                        {plan.priceMonthly > 0 ? `${formatCurrency(plan.priceMonthly)}/mês` : 'Sem preço'}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => togglePlanActive.mutate(plan)}
                        aria-label={plan.active ? `Desativar plano ${plan.name}` : `Ativar plano ${plan.name}`}
                        title={plan.active ? 'Desativar plano' : 'Ativar plano'}
                      >
                        {plan.active ? (
                          <PowerOff size={15} className="text-amber-600" />
                        ) : (
                          <Power size={15} className="text-emerald-600" />
                        )}
                      </Button>
                      {plan.code === 'free' ? null : (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeletingPlan(plan)}
                          aria-label={`Excluir plano ${plan.name}`}
                          title="Excluir plano"
                        >
                          <Trash2 size={15} className="text-red-500" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setPlanForm(toPlanForm(plan))}
                        aria-label={`Editar plano ${plan.name}`}
                      >
                        <Pencil size={15} />
                      </Button>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

        </div>
      )}

      <Modal
        open={Boolean(form)}
        onClose={() => {
          setForm(null)
          setFormError('')
        }}
        title={form?.id ? 'Editar serviço' : 'Novo serviço'}
        description="O que aparece na loja do DMGo para os usuários."
        width="max-w-2xl"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setForm(null)
                setFormError('')
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="product-form" disabled={saveProduct.isPending}>
              {saveProduct.isPending ? 'Salvando…' : 'Salvar serviço'}
            </Button>
          </>
        }
      >
        {form ? (
          <form id="product-form" onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tipo" htmlFor="product-type">
                <Select
                  id="product-type"
                  value={form.type}
                  onChange={(event) => setForm({ ...form, type: event.target.value as ProductType })}
                >
                  {PRODUCT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {PRODUCT_TYPE_LABELS[type]}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Nome" htmlFor="product-title">
                <Input
                  id="product-title"
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  placeholder="Ex.: Mentoria de Instagram para criadores"
                />
              </Field>

              <Field label="Preço (R$)" htmlFor="product-price">
                <Input
                  id="product-price"
                  inputMode="decimal"
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                />
              </Field>

              <Field label="Preço antigo (opcional)" htmlFor="product-compare">
                <Input
                  id="product-compare"
                  inputMode="decimal"
                  value={form.compareAtPrice}
                  onChange={(event) => setForm({ ...form, compareAtPrice: event.target.value })}
                  placeholder="Deixe vazio para não exibir"
                />
              </Field>
            </div>

            <Field label="Resumo" htmlFor="product-summary" hint="Uma linha que aparece no card da loja.">
              <Input
                id="product-summary"
                value={form.summary}
                onChange={(event) => setForm({ ...form, summary: event.target.value })}
              />
            </Field>

            <Field label="Descrição" htmlFor="product-description">
              <Textarea
                id="product-description"
                rows={3}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Duração" htmlFor="product-duration" hint="Ex.: 4 horas de vídeo">
                <Input
                  id="product-duration"
                  value={form.durationLabel}
                  onChange={(event) => setForm({ ...form, durationLabel: event.target.value })}
                />
              </Field>

              <Field label="Formato" htmlFor="product-format" hint="Ex.: Online, acesso por 12 meses">
                <Input
                  id="product-format"
                  value={form.formatLabel}
                  onChange={(event) => setForm({ ...form, formatLabel: event.target.value })}
                />
              </Field>
            </div>

            <Field
              label="O que está incluso"
              htmlFor="product-includes"
              hint="Um item por linha."
            >
              <Textarea
                id="product-includes"
                rows={3}
                value={form.includes}
                onChange={(event) => setForm({ ...form, includes: event.target.value })}
              />
            </Field>

            <Field
              label="Link de acesso"
              htmlFor="product-access"
              hint="Liberado só para quem tem o serviço. Pode ficar vazio e ser combinado por e-mail."
            >
              <Input
                id="product-access"
                value={form.accessUrl}
                onChange={(event) => setForm({ ...form, accessUrl: event.target.value })}
                placeholder="https://"
              />
            </Field>

            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(event) => setForm({ ...form, featured: event.target.checked })}
                  className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500/30"
                />
                Destacar na loja
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) => setForm({ ...form, active: event.target.checked })}
                  className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500/30"
                />
                Visível na loja
              </label>
            </div>

            {formError ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>
            ) : null}
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(passwordUser)}
        onClose={() => {
          setPasswordUser(null)
          setPasswordValue('')
          setPasswordConfirm('')
          setPasswordSendEmail(false)
          setPasswordError('')
        }}
        title="Alterar senha do usuário"
        description={
          passwordUser
            ? `${passwordUser.name} · ${passwordUser.email}`
            : 'Defina uma nova senha para o usuário.'
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setPasswordUser(null)
                setPasswordValue('')
                setPasswordConfirm('')
                setPasswordSendEmail(false)
                setPasswordError('')
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="password-form" disabled={setUserPassword.isPending}>
              {setUserPassword.isPending ? 'Salvando…' : 'Alterar senha'}
            </Button>
          </>
        }
      >
        <form id="password-form" onSubmit={onSubmitPassword} className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-ink-800">Senha</p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                const generated = generateStrongPassword()
                setPasswordValue(generated)
                setPasswordConfirm(generated)
                setPasswordError('')
              }}
            >
              <Sparkles size={14} /> Gerar senha forte
            </Button>
          </div>
          <Field
            label="Nova senha"
            htmlFor="admin-new-password"
            hint="Mínimo de 8 caracteres. Deixe vazio com “Enviar por e-mail” marcado para a API gerar automaticamente."
          >
            <PasswordInput
              id="admin-new-password"
              value={passwordValue}
              onChange={(event) => setPasswordValue(event.target.value)}
              placeholder="Nova senha"
            />
          </Field>
          <Field label="Confirmar nova senha" htmlFor="admin-confirm-password">
            <PasswordInput
              id="admin-confirm-password"
              value={passwordConfirm}
              onChange={(event) => setPasswordConfirm(event.target.value)}
              placeholder="Repita a nova senha"
            />
          </Field>
          <label className="flex items-start gap-2 rounded-lg border border-ink-300/70 bg-canvas/60 px-3 py-2.5 text-sm text-ink-700">
            <input
              type="checkbox"
              checked={passwordSendEmail}
              onChange={(event) => setPasswordSendEmail(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500/30"
            />
            <span>
              Enviar a nova senha para <strong>{passwordUser?.email ?? 'o e-mail do usuário'}</strong> e
              invalidar links de recuperação anteriores.
            </span>
          </label>
          <p className="rounded-lg bg-canvas px-3 py-2 text-xs text-ink-500">
            Se não marcar o envio, informe a nova senha ao usuário por um canal seguro. Ao trocar a
            senha, o token de recuperação de senha é apagado.
          </p>
          {passwordError ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{passwordError}</p>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(userForm)}
        onClose={() => {
          setUserForm(null)
          setUserError('')
        }}
        title={userForm?.id ? 'Editar usuário' : 'Novo usuário'}
        description="Crie a conta já com tipo e plano definidos (o usuário ativa validando o e-mail), ou ajuste uma conta existente."
        width="max-w-xl"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setUserForm(null)
                setUserError('')
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="user-form" disabled={saveUser.isPending}>
              {saveUser.isPending ? 'Salvando…' : 'Salvar usuário'}
            </Button>
          </>
        }
      >
        {userForm ? (
          <form id="user-form" onSubmit={onSubmitUser} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome" htmlFor="user-name">
                <Input
                  id="user-name"
                  value={userForm.name}
                  onChange={(event) => setUserForm({ ...userForm, name: event.target.value })}
                  placeholder="Nome do usuário"
                />
              </Field>
              <Field label="E-mail" htmlFor="user-email">
                <Input
                  id="user-email"
                  type="email"
                  value={userForm.email}
                  onChange={(event) => setUserForm({ ...userForm, email: event.target.value })}
                  placeholder="usuario@exemplo.com"
                />
              </Field>
            </div>

            {userForm.id ? (
              <>
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="user-password" className="text-sm font-medium text-ink-800">
                      Nova senha (opcional)
                    </label>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setUserForm({ ...userForm, password: generateStrongPassword() })}
                    >
                      <Sparkles size={14} /> Gerar senha forte
                    </Button>
                  </div>
                  <PasswordInput
                    id="user-password"
                    value={userForm.password}
                    onChange={(event) => setUserForm({ ...userForm, password: event.target.value })}
                    placeholder="••••••••"
                  />
                  <p className="mt-1.5 text-xs text-ink-500">
                    Deixe vazio para manter a senha atual (ou para gerar uma nova, se marcar o envio
                    por e-mail).
                  </p>
                </div>

                <label className="flex items-start gap-2 rounded-lg border border-ink-300/70 bg-canvas/60 px-3 py-2.5 text-sm text-ink-700">
                  <input
                    type="checkbox"
                    checked={userForm.sendCredentials}
                    onChange={(event) =>
                      setUserForm({ ...userForm, sendCredentials: event.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500/30"
                  />
                  <span>
                    Enviar credenciais por e-mail (se a senha ficar vazia, gera uma nova senha forte
                    antes de enviar).
                  </span>
                </label>
              </>
            ) : (
              <div className="rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-3 text-xs leading-relaxed text-brand-900">
                A conta nasce <strong>pendente</strong>. O usuário receberá um e-mail com link/código de
                validação; ao validar, a conta é ativada e uma <strong>nova senha forte é gerada e
                enviada por e-mail</strong>. Não é preciso definir senha agora.
              </div>
            )}

            <Field
              label="Tipo"
              htmlFor="user-type"
              hint={
                userForm.id === me?.id
                  ? 'Você não pode remover o próprio acesso de administrador.'
                  : 'Administrador não paga plano e tem todos os recursos liberados, incluindo exportação.'
              }
            >
              <Select
                id="user-type"
                value={userForm.type}
                disabled={userForm.id === me?.id}
                onChange={(event) => {
                  const nextType = event.target.value === 'admin' ? 'admin' : 'user'
                  setUserForm({
                    ...userForm,
                    type: nextType,
                    ...(nextType === 'admin' && userForm.plan === 'gift' ? { plan: 'pro' } : {}),
                  })
                }}
              >
                <option value="user">Usuário comum</option>
                <option value="admin">Administrador</option>
              </Select>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Plano"
                htmlFor="user-plan"
                hint={
                  userForm.plan === 'gift'
                    ? 'Gift (cortesia): espelha um dos 3 planos pagos, sem acesso administrativo e fora da vitrine. Expira após os dias definidos e desliga as automações (o usuário reativa manualmente depois).'
                    : 'Planos comuns exigem assinatura/liberação. Escolha Gift (cortesia) para conceder um plano pago temporariamente.'
                }
              >
                <Select
                  id="user-plan"
                  value={userForm.plan}
                  onChange={(event) => {
                    const value = event.target.value
                    setUserForm({
                      ...userForm,
                      plan: value,
                      ...(value === 'gift' ? { type: 'user' as const } : {}),
                    })
                  }}
                >
                  {[
                    { code: 'free', name: 'Sem plano (sem acesso)' },
                    ...paidPlanOptions,
                    { code: 'gift', name: 'Gift (cortesia)' },
                  ].map((plan) => (
                    <option
                      key={plan.code}
                      value={plan.code}
                      disabled={plan.code === 'gift' && userForm.type === 'admin'}
                    >
                      {plan.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Status" htmlFor="user-status">
                <Select
                  id="user-status"
                  value={userForm.status}
                  disabled={!userForm.id}
                  onChange={(event) =>
                    setUserForm({
                      ...userForm,
                      status:
                        event.target.value === 'blocked'
                          ? 'blocked'
                          : event.target.value === 'inactive'
                            ? 'inactive'
                            : 'active',
                    })
                  }
                >
                  {!userForm.id ? (
                    <option value="inactive">P · Pendente (aguardando e-mail)</option>
                  ) : (
                    <>
                      <option value="active">A · Ativo</option>
                      <option value="blocked">D · Desativado</option>
                      {userForm.status === 'inactive' ? (
                        <option value="inactive">P · Pendente (aguardando e-mail)</option>
                      ) : null}
                    </>
                  )}
                </Select>
              </Field>
            </div>

            {userForm.plan === 'gift' ? (
              <div className="grid gap-4 rounded-xl border border-accent-200 bg-accent-50/50 p-3 sm:grid-cols-2">
                <Field
                  label="Plano espelhado pelo Gift"
                  htmlFor="user-gift-plan"
                  hint="O Gift libera os mesmos recursos, cota e limite de contas deste plano pago."
                >
                  <Select
                    id="user-gift-plan"
                    value={userForm.giftPlan}
                    onChange={(event) =>
                      setUserForm({ ...userForm, giftPlan: normalizePlan(event.target.value) })
                    }
                  >
                    {paidPlanOptions
                      .filter((plan) => isPaidPlan(plan.code))
                      .map((plan) => (
                        <option key={plan.code} value={plan.code}>
                          {plan.name}
                        </option>
                      ))}
                  </Select>
                </Field>
                <Field
                  label="Dias de validade"
                  htmlFor="user-gift-days"
                  hint={
                    userForm.currentExpiresAt
                      ? `Expira atualmente em ${formatDate(userForm.currentExpiresAt)}. Em branco mantém a data; informe novos dias para recalcular a partir de agora (0 = sem expiração).`
                      : 'Novo Gift: padrão de 90 dias; 0 = sem expiração. Ao vencer, bloqueia o acesso e desliga as automações.'
                  }
                >
                  <Input
                    id="user-gift-days"
                    type="number"
                    min={0}
                    max={3650}
                    step={1}
                    value={userForm.giftDays}
                    onChange={(event) => setUserForm({ ...userForm, giftDays: event.target.value })}
                    placeholder={userForm.id ? 'Manter data atual' : '90'}
                  />
                  {userForm.currentExpiresAt ? (
                    <p className="mt-1 text-xs text-ink-500">
                      Vencimento atual: <strong>{formatDate(userForm.currentExpiresAt)}</strong>
                    </p>
                  ) : null}
                </Field>
              </div>
            ) : null}

            {userError ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{userError}</p>
            ) : null}
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(planForm)}
        onClose={() => {
          setPlanForm(null)
          setPlanError('')
        }}
        title={planForm?.id ? 'Editar plano' : 'Novo plano'}
        description="São permitidos até 3 planos comerciais ativos, todos pagos. O código é o nível aplicado ao usuário; o valor 'free' é reservado para 'sem plano'."
        width="max-w-2xl"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setPlanForm(null)
                setPlanError('')
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="plan-form" disabled={savePlan.isPending}>
              {savePlan.isPending ? 'Salvando…' : 'Salvar plano'}
            </Button>
          </>
        }
      >
        {planForm ? (
          <form id="plan-form" onSubmit={onSubmitPlan} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome" htmlFor="plan-name">
                <Input
                  id="plan-name"
                  value={planForm.name}
                  onChange={(event) => setPlanForm({ ...planForm, name: event.target.value })}
                  placeholder="Ex.: Criador"
                />
              </Field>
              <Field
                label="Código"
                htmlFor="plan-code"
                hint={planForm.id ? 'O código não muda depois de criado.' : 'Minúsculas, números, - ou _.'}
              >
                <Input
                  id="plan-code"
                  value={planForm.code}
                  disabled={Boolean(planForm.id)}
                  onChange={(event) => setPlanForm({ ...planForm, code: event.target.value })}
                  placeholder="criador"
                />
              </Field>
            </div>

            <Field label="Descrição" htmlFor="plan-tagline">
              <Input
                id="plan-tagline"
                value={planForm.tagline}
                onChange={(event) => setPlanForm({ ...planForm, tagline: event.target.value })}
                placeholder="Uma frase que aparece na tela de planos."
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Preço mensal (R$)" htmlFor="plan-price">
                <Input
                  id="plan-price"
                  inputMode="decimal"
                  value={planForm.priceMonthly}
                  onChange={(event) => setPlanForm({ ...planForm, priceMonthly: event.target.value })}
                />
              </Field>
              <Field label="Posição" htmlFor="plan-position" hint="Menor aparece primeiro.">
                <Input
                  id="plan-position"
                  inputMode="numeric"
                  value={planForm.position}
                  onChange={(event) => setPlanForm({ ...planForm, position: event.target.value })}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Cota mensal de execuções"
                htmlFor="plan-quota"
                hint="Execuções permitidas por mês (1 execução = 1 comentário processado). Deve ser maior que zero."
              >
                <Input
                  id="plan-quota"
                  inputMode="numeric"
                  value={planForm.monthlyQuota}
                  onChange={(event) => setPlanForm({ ...planForm, monthlyQuota: event.target.value })}
                />
              </Field>
              <Field
                label="Máximo de contas sociais"
                htmlFor="plan-accounts"
                hint="Quantas contas do Instagram/Facebook o usuário pode conectar."
              >
                <Input
                  id="plan-accounts"
                  inputMode="numeric"
                  value={planForm.maxSocialAccounts}
                  onChange={(event) => setPlanForm({ ...planForm, maxSocialAccounts: event.target.value })}
                />
              </Field>
            </div>

            <Field label="Benefícios" htmlFor="plan-features" hint="Um por linha.">
              <Textarea
                id="plan-features"
                rows={5}
                value={planForm.features}
                onChange={(event) => setPlanForm({ ...planForm, features: event.target.value })}
              />
            </Field>

            <div className="rounded-lg border border-ink-300/60 bg-canvas p-3">
              <p className="text-sm font-medium text-ink-800">Recursos incluídos</p>
              <p className="mt-0.5 text-xs text-ink-500">
                Ligue o que este plano pode acessar. O plano Criador não inclui relatórios avançados nem exportação
                (eles ficam no Pro e na Agência). O recurso TikTok (beta) é reservado para roadmap e não é anunciado
                nos planos por enquanto. Para usuários comuns, exportação é recurso pago; admin tem acesso total.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(resourceLabels).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 text-sm text-ink-700">
                    <Switch
                      checked={planForm.resources[key as PlanResource] ?? false}
                      onChange={(checked) =>
                        setPlanForm({
                          ...planForm,
                          resources: { ...planForm.resources, [key]: checked } as PlanResources,
                        })
                      }
                      label={label}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid gap-3 rounded-lg border border-ink-300/60 bg-canvas p-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm text-ink-700">
                <Switch
                  checked={planForm.highlight}
                  onChange={(checked) => setPlanForm({ ...planForm, highlight: checked })}
                  label="Recomendado"
                />
                Recomendado
              </label>
              <label className="flex items-center gap-2 text-sm text-ink-700">
                <Switch
                  checked={planForm.active}
                  onChange={(checked) => setPlanForm({ ...planForm, active: checked })}
                  label="Ativo"
                />
                Ativo
              </label>
            </div>

            {planError ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{planError}</p>
            ) : null}
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deletingPlan)}
        onClose={() => setDeletingPlan(null)}
        title="Excluir plano"
        description={deletingPlan?.name}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeletingPlan(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deletingPlan && removePlan.mutate(deletingPlan.id)}
              disabled={removePlan.isPending}
            >
              {removePlan.isPending ? 'Excluindo…' : 'Excluir plano'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Se houver usuários neste plano, ele não será apagado: ficará <strong className="text-ink-800">inativo</strong>{' '}
          para preservar o acesso de quem já está nele. Para excluir de verdade, mova os usuários para outro plano antes.
        </p>
      </Modal>

      <Modal
        open={Boolean(deletingCaktoEvent)}
        onClose={() => setDeletingCaktoEvent(null)}
        title="Excluir evento Cakto"
        description={
          deletingCaktoEvent
            ? `${deletingCaktoEvent.event} · ${deletingCaktoEvent.orderId ?? deletingCaktoEvent.caktoEventId}`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeletingCaktoEvent(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deletingCaktoEvent && deleteCaktoEvent.mutate(deletingCaktoEvent.caktoEventId)}
              disabled={deleteCaktoEvent.isPending}
            >
              {deleteCaktoEvent.isPending ? 'Excluindo…' : 'Excluir evento'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Remove apenas o log do evento em <strong className="text-ink-800">tb_caktoEvents</strong>. Uma nova entrega
          do mesmo evento/pedido pela Cakto volta a ser registrada; eventos já processados não têm o efeito no plano
          desfeito.
        </p>
      </Modal>

      <Modal
        open={Boolean(deletingMapping)}
        onClose={() => setDeletingMapping(null)}
        title="Excluir mapeamento"
        description={deletingMapping ? `${deletingMapping.kind === 'offer' ? 'Oferta' : 'Produto'} ${deletingMapping.externalId}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeletingMapping(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deletingMapping && removeMapping.mutate(deletingMapping.id)}
              disabled={removeMapping.isPending}
            >
              {removeMapping.isPending ? 'Excluindo…' : 'Excluir mapeamento'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Sem este mapeamento (ou com ele inativo), novos eventos desse produto/oferta ficam como{' '}
          <strong className="text-ink-800">Falha (unmapped-product)</strong> e nenhum plano é concedido. Eventos já
          processados não são alterados.
        </p>
      </Modal>

      <Modal
        open={Boolean(caktoDetail)}
        onClose={() => setCaktoDetail(null)}
        title="Evento Cakto"
        description={caktoDetail ? `${caktoDetail.event} · ${caktoDetail.orderId ?? caktoDetail.caktoEventId}` : undefined}
        width="max-w-2xl"
        footer={
          <Button variant="secondary" onClick={() => setCaktoDetail(null)}>
            Fechar
          </Button>
        }
      >
        {caktoDetail ? (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-1.5">
              <Badge tone={CAKTO_STATUS_TONES[caktoDetail.status]}>
                {CAKTO_STATUS_LABELS[caktoDetail.status]}
              </Badge>
              {caktoDetail.email ? <Badge tone="neutral">{caktoDetail.email}</Badge> : null}
              {caktoDetail.planCode ? <Badge tone="brand">{planLabel(caktoDetail.planCode)}</Badge> : null}
              {caktoDetail.lastError ? <Badge tone="danger">{caktoDetail.lastError}</Badge> : null}
            </div>
            <p className="text-ink-500">
              Payload sanitizado (allowlist): sem segredo, documento, telefone, endereço ou cartão.
            </p>
            <pre className="max-h-96 overflow-auto rounded-lg border border-ink-300/60 bg-canvas p-3 text-[11px] leading-relaxed text-ink-800">
              {JSON.stringify(caktoDetail.payload ?? {}, null, 2)}
            </pre>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remover serviço"
        description={deleting?.title}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deleting && removeProduct.mutate(deleting.id)}
              disabled={removeProduct.isPending}
            >
              Remover
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Serviços com pedidos ligados a eles não são apagados: ficam apenas indisponíveis na loja para preservar o
          histórico.
        </p>
      </Modal>
    </div>
  )
}

function OrderRow({
  order,
  onChange,
  busy,
}: {
  order: Order
  onChange: (status: OrderStatus) => void
  busy: boolean
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate text-sm font-medium">{order.productTitle}</p>
          <Badge tone={ORDER_STATUS_TONES[order.status]}>{ORDER_STATUS_LABELS[order.status]}</Badge>
        </div>
        <p className="truncate text-xs text-ink-500">
          {order.userName ?? '—'} · {order.userEmail ?? '—'} · {formatDate(order.createdAt)}
        </p>
      </div>
      <span className="text-sm font-medium tabular-nums">{formatCurrency(order.amount)}</span>
      <Select
        value={order.status}
        onChange={(event) => onChange(event.target.value as OrderStatus)}
        className="h-9 w-44"
        aria-label={`Status do pedido de ${order.userName ?? 'usuário'}`}
        disabled={busy}
      >
        {ORDER_STATUSES.map((status) => (
          <option key={status} value={status}>
            {ORDER_STATUS_LABELS[status]}
          </option>
        ))}
      </Select>
    </div>
  )
}
