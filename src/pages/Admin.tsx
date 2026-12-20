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
  planLabel,
} from '@/lib/catalog'
import { formatCurrency, formatDate, formatDateTime, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import type {
  AdminUser,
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
  exportData: false,
}

const EMPTY_PLAN_FORM: PlanForm = {
  id: null,
  code: '',
  name: '',
  tagline: '',
  priceMonthly: '0',
  monthlyQuota: '250',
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
  plan: string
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
  plan: 'free',
  status: 'active',
  sendCredentials: true,
}

function toUserForm(user: {
  id: string
  name: string
  email: string
  type?: 'user' | 'admin'
  role?: 'user' | 'admin'
  plan: string
  status: 'active' | 'inactive' | 'blocked'
}): UserForm {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    password: '',
    type: (user.type ?? user.role) === 'admin' ? 'admin' : 'user',
    plan: normalizePlan(user.plan),
    status: user.status === 'blocked' ? 'blocked' : user.status === 'inactive' ? 'inactive' : 'active',
    sendCredentials: false,
  }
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

  const webhookQuery = useQuery({
    queryKey: ['webhooks', 'events'],
    queryFn: api.webhooks.events,
    enabled: tab === 'plans' || tab === 'queue',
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
  const webhookEvents = webhookQuery.data ?? []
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

  const planOptions = useMemo(
    () =>
      plans.length > 0
        ? plans.map((plan) => ({
            code: plan.code,
            name: plan.active ? plan.name : `${plan.name} (inativo)`,
          }))
        : [
            { code: 'free', name: 'Free' },
            { code: 'criador', name: 'Criador' },
            { code: 'pro', name: 'Pro' },
            { code: 'agencia', name: 'Agência' },
          ],
    [plans],
  )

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
    mutationFn: ({ id, plan }: { id: string; plan: string }) => api.users.setPlan(id, plan),
    onSuccess: (user) => {
      toast.success(`Plano de ${user.name} agora é ${planLabel(user.plan)}.`)
      void queryClient.invalidateQueries({ queryKey: ['users', 'all'] })
      void queryClient.invalidateQueries({ queryKey: ['plan', 'access'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const saveUser = useMutation({
    mutationFn: (data: UserForm) => {
      const shared = {
        type: data.type,
        plan: data.plan,
        status: data.status,
        ...(data.sendCredentials ? { sendCredentials: true } : {}),
      }
      if (data.id) {
        return api.users.update(data.id, {
          name: data.name.trim(),
          email: data.email.trim().toLowerCase(),
          ...(data.password ? { password: data.password } : {}),
          ...shared,
        })
      }
      return api.users.create({
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        // Sem senha, a API gera uma senha forte aleatória.
        ...(data.password ? { password: data.password } : {}),
        ...shared,
      })
    },
    onSuccess: (result) => {
      const emailStatus = result.credentialsEmail
      const generatedPassword = result.generatedPassword
      let message = userForm?.id ? 'Usuário atualizado.' : 'Usuário criado.'
      if (emailStatus?.delivered) message += ' Credenciais enviadas para o e-mail do usuário.'
      else if (emailStatus) message += ' Não foi possível entregar o e-mail de credenciais.'
      toast.success(message)
      if (generatedPassword && !emailStatus?.delivered) {
        toast(`Senha gerada: ${generatedPassword}`, {
          description: 'Copie agora: a senha não será exibida novamente.',
          duration: 15000,
        })
      }
      setUserForm(null)
      setUserError('')
      void queryClient.invalidateQueries({ queryKey: ['users', 'all'] })
    },
    onError: (error: Error) => setUserError(error.message),
  })

  const setUserStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'blocked' }) =>
      api.users.setStatus(id, status),
    onSuccess: (user) => {
      toast.success(user.status === 'blocked' ? 'Usuário bloqueado.' : 'Usuário ativado.')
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
    // Na criação, senha vazia = a API gera uma senha forte automaticamente.
    if (userForm.password && userForm.password.length < 8) {
      setUserError('A senha deve ter pelo menos 8 caracteres.')
      return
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
      toast.success(
        `Verificação concluída: ${result.downgraded} conta(s) voltaram ao Free · ${result.skippedAdmin} admin(s) preservado(s).`,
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
    if (parseDecimalInput(planForm.priceMonthly) === null) {
      setPlanError('Informe um preço mensal válido (0 ou mais).')
      return
    }
    if (parseIntegerInput(planForm.monthlyQuota, 0) === null) {
      setPlanError('Informe a cota mensal de DMs como número inteiro maior ou igual a zero.')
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
    setPlanError('')
    savePlan.mutate(planForm)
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
        description="Serviços, pedidos, usuários, planos, fila FIFO e webhooks do Comentou."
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
          label="Bloqueados"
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
        <ShieldCheck size={15} /> Área restrita a administradores. Admin tem todos os recursos liberados, exceto
        exportação: para exportar, o plano do admin também precisa ter “Exportação de dados”. O acesso do comprador
        é liberado quando o pedido fica como “Liberado”.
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
                Cadastre, ative/desative e mude o plano de cada conta.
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
                      <Badge
                        tone={
                          user.status === 'blocked' ? 'danger' : user.status === 'inactive' ? 'warning' : 'success'
                        }
                      >
                        {user.status === 'blocked' ? 'Bloqueado' : user.status === 'inactive' ? 'Inativo' : 'Ativo'}
                      </Badge>
                      {user.emailVerified === false ? <Badge tone="warning">E-mail pendente</Badge> : null}
                    </div>
                    <p className="truncate text-xs text-ink-500">
                      {user.email} · desde {formatDate(user.createdAt)}
                    </p>
                  </div>
                  <Select
                    value={normalizePlan(user.plan)}
                    onChange={(event) => setPlan.mutate({ id: user.id, plan: event.target.value })}
                    className="h-9 w-32"
                    aria-label={`Plano de ${user.name}`}
                    title="Alterar plano do usuário"
                  >
                    {planOptions.map((plan) => (
                      <option key={plan.code} value={plan.code}>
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
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setUserStatus.mutate({
                        id: user.id,
                        status: user.status === 'blocked' ? 'active' : 'blocked',
                      })
                    }
                    disabled={user.id === me?.id || setUserStatus.isPending}
                    aria-label={
                      user.status === 'blocked' ? `Ativar ${user.name}` : `Bloquear ${user.name}`
                    }
                    title={
                      user.id === me?.id
                        ? 'Você não pode desativar a própria conta'
                        : user.status === 'blocked'
                          ? 'Ativar usuário'
                          : 'Bloquear usuário'
                    }
                  >
                    {user.status === 'blocked' ? (
                      <UserCheck size={15} className="text-emerald-600" />
                    ) : (
                      <UserX size={15} className="text-amber-600" />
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

          <Card className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-ink-300/50 px-4 py-3">
              <Webhook size={16} className="text-brand-600" />
              <div>
                <p className="text-sm font-semibold">Últimos webhooks de pagamento</p>
                <p className="text-xs text-ink-500">
                  Eventos recebidos dos provedores. Reentregas do mesmo evento são ignoradas.
                </p>
              </div>
            </div>
            {webhookEvents.length === 0 ? (
              <p className="px-4 py-4 text-xs text-ink-500">Nenhum evento recebido ainda.</p>
            ) : (
              <div className="divide-y divide-ink-300/40">
                {webhookEvents.slice(0, 12).map((event) => (
                  <div key={event.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-xs">
                    <Badge tone="neutral">{event.provider}</Badge>
                    <span className="font-medium text-ink-700">{event.type}</span>
                    <span className="min-w-0 flex-1 truncate text-ink-500">{event.providerEventId}</span>
                    <Badge tone={event.processedAt ? 'success' : 'warning'}>
                      {event.processedAt ? 'Processado' : 'Pendente'}
                    </Badge>
                    <span className="text-ink-500">{formatDateTime(event.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-ink-300/50 px-4 py-3">
              <div>
                <p className="text-sm font-semibold">Planos</p>
                <p className="text-xs text-ink-500">
                  Cada plano define cota mensal de DMs, limite de contas e recursos. Free, Criador, Pro e Agência
                  são os planos do catálogo; admin não paga e tem tudo, exceto exportação (que depende do plano).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => expireSubscriptions.mutate()}
                  disabled={expireSubscriptions.isPending}
                  title="Rebaixa para o Free quem está com assinatura vencida"
                >
                  <RefreshCw size={15} /> Verificar assinaturas
                </Button>
                <Button size="sm" onClick={() => setPlanForm({ ...EMPTY_PLAN_FORM })}>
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
                          <Badge tone="info">{formatNumber(plan.monthlyQuota ?? 0)} DMs/mês</Badge>
                          <Badge tone="neutral">{plan.maxSocialAccounts ?? 1} conta(s)</Badge>
                        </div>
                        <p className="truncate text-xs text-ink-500">{plan.tagline || 'Sem descrição'}</p>
                      </div>
                      <span className="text-sm font-medium tabular-nums">
                        {plan.priceMonthly === 0 ? 'Grátis' : `${formatCurrency(plan.priceMonthly)}/mês`}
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

          <Card className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-ink-300/50 px-4 py-3">
              <Webhook size={16} className="text-brand-600" />
              <div>
                <p className="text-sm font-semibold">Últimos webhooks</p>
                <p className="text-xs text-ink-500">
                  Eventos de pagamento recebidos. Reentregas do mesmo evento são ignoradas.
                </p>
              </div>
            </div>
            {webhookEvents.length === 0 ? (
              <p className="px-4 py-4 text-xs text-ink-500">Nenhum evento recebido ainda.</p>
            ) : (
              <div className="divide-y divide-ink-300/40">
                {webhookEvents.slice(0, 12).map((event) => (
                  <div key={event.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-xs">
                    <Badge tone="neutral">{event.provider}</Badge>
                    <span className="font-medium text-ink-700">{event.type}</span>
                    <span className="min-w-0 flex-1 truncate text-ink-500">{event.providerEventId}</span>
                    <Badge tone={event.processedAt ? 'success' : 'warning'}>
                      {event.processedAt ? 'Processado' : 'Pendente'}
                    </Badge>
                    <span className="text-ink-500">{formatDate(event.createdAt)}</span>
                  </div>
                ))}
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
        description="O que aparece na loja do Comentou para os usuários."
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
        description="Crie a conta já com plano e status definidos, ou ajuste uma conta existente."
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

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="user-password" className="text-sm font-medium text-ink-800">
                  {userForm.id ? 'Nova senha (opcional)' : 'Senha inicial'}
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
                placeholder={userForm.id ? '••••••••' : 'Deixe vazio para gerar automaticamente'}
              />
              <p className="mt-1.5 text-xs text-ink-500">
                {userForm.id
                  ? 'Deixe vazio para manter a senha atual (ou para gerar uma nova, se marcar o envio por e-mail).'
                  : 'Mínimo de 8 caracteres. Deixe vazio para a API gerar uma senha forte automaticamente.'}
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
                {userForm.id
                  ? 'Enviar credenciais por e-mail (se a senha ficar vazia, gera uma nova senha forte antes de enviar).'
                  : 'Enviar credenciais de acesso (e-mail e senha) para o e-mail do usuário.'}
              </span>
            </label>

            <Field
              label="Tipo"
              htmlFor="user-type"
              hint={
                userForm.id === me?.id
                  ? 'Você não pode remover o próprio acesso de administrador.'
                  : 'Administrador não paga plano e tem todos os recursos liberados, exceto exportação (depende do recurso no plano dele).'
              }
            >
              <Select
                id="user-type"
                value={userForm.type}
                disabled={userForm.id === me?.id}
                onChange={(event) =>
                  setUserForm({
                    ...userForm,
                    type: event.target.value === 'admin' ? 'admin' : 'user',
                  })
                }
              >
                <option value="user">Usuário comum</option>
                <option value="admin">Administrador</option>
              </Select>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Plano" htmlFor="user-plan">
                <Select
                  id="user-plan"
                  value={userForm.plan}
                  onChange={(event) => setUserForm({ ...userForm, plan: event.target.value })}
                >
                  {planOptions.map((plan) => (
                    <option key={plan.code} value={plan.code}>
                      {plan.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Status" htmlFor="user-status">
                <Select
                  id="user-status"
                  value={userForm.status}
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
                  <option value="active">Ativo</option>
                  <option value="inactive">Inativo</option>
                  <option value="blocked" disabled={Boolean(userForm.id && userForm.id === me?.id)}>
                    Bloqueado
                  </option>
                </Select>
              </Field>
            </div>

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
        description="O código é o nível aplicado ao usuário. Free nunca exporta; exportação exige o recurso ligado."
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
                label="Cota mensal de DMs"
                htmlFor="plan-quota"
                hint="Ações de resposta/DM permitidas por mês (0 = sem cota)."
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
                Ligue o que este plano pode acessar. O Free nunca deve liberar analytics nem exportação; exportação
                também não é liberada por bypass de admin.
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
