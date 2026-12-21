import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Facebook,
  HeartPulse,
  Instagram,
  KeyRound,
  Music2,
  Pencil,
  RefreshCw,
  Trash2,
  Webhook,
} from 'lucide-react'
import { toast } from 'sonner'
import { api, ApiError } from '@/lib/api'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import { PLATFORM_LABELS, canAccessResource } from '@/lib/catalog'
import { formatDateTime, formatRelative } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { AccountHealthStatus, OAuthCandidate, SocialAccount, SocialPlatform } from '@/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadError,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  Switch,
} from '@/components/ui'

const HEALTH_LABELS: Record<AccountHealthStatus, string> = {
  connected: 'Conectada',
  needs_reconnect: 'Precisa reconectar',
  error: 'Erro',
}

const HEALTH_TONES: Record<AccountHealthStatus, 'success' | 'warning' | 'danger'> = {
  connected: 'success',
  needs_reconnect: 'warning',
  error: 'danger',
}

interface AccountForm {
  id: string | null
  platform: SocialPlatform
  externalId: string
  username: string
  accessToken: string
  refreshToken: string
  tokenExpiresAt: string
  instagramBusinessId: string
  isActive: boolean
}

const EMPTY_FORM: AccountForm = {
  id: null,
  platform: 'INSTAGRAM',
  externalId: '',
  username: '',
  accessToken: '',
  refreshToken: '',
  tokenExpiresAt: '',
  instagramBusinessId: '',
  isActive: true,
}

// Motivos de retorno do callback OAuth (`/contas?oauth=error&reason=...`).
const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'Você cancelou a autorização na Meta. Nenhuma conta foi conectada.',
  invalid_state: 'A sessão de conexão expirou ou é inválida. Tente conectar novamente.',
  missing_code: 'A Meta não retornou a autorização. Tente conectar novamente.',
  config:
    'A conexão automática com a Meta não está configurada neste ambiente. Use a conexão manual (avançado).',
  meta_error: 'Não foi possível concluir a conexão com a Meta. Tente novamente em instantes.',
  server_error: 'Tivemos um problema momentâneo ao salvar a conexão. Tente novamente em instantes.',
}

const OAUTH_EMPTY_MESSAGE =
  'Não encontramos contas do Instagram Professional nem Páginas do Facebook para conectar nesta autorização. Verifique se você é administrador da Página e se o Instagram é profissional.'

const DEFAULT_OAUTH_ERROR = 'Não foi possível concluir a conexão com a Meta. Tente novamente em instantes.'

function OAuthConnectLabel({ pending }: { pending: boolean }) {
  if (pending) {
    return (
      <>
        <RefreshCw size={15} className="animate-spin" /> Abrindo Meta…
      </>
    )
  }
  return (
    <>
      <span className="flex items-center -space-x-1" aria-hidden="true">
        <Instagram size={15} />
        <Facebook size={15} />
      </span>
      Conectar com Instagram/Facebook
    </>
  )
}

/** Converte um ISO UTC para o formato local do input `datetime-local` (sem deslocar o horário). */
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function PlatformIcon({ platform }: { platform: SocialPlatform }) {
  if (platform === 'INSTAGRAM') return <Instagram size={18} />
  if (platform === 'FACEBOOK') return <Facebook size={18} />
  return <Music2 size={18} />
}

export function Accounts() {
  const queryClient = useQueryClient()
  const { data: access } = usePlanAccess()
  const [form, setForm] = useState<AccountForm | null>(null)
  const [formError, setFormError] = useState('')
  const [deleting, setDeleting] = useState<SocialAccount | null>(null)
  const [checkingId, setCheckingId] = useState<string | null>(null)
  const [subscribingId, setSubscribingId] = useState<string | null>(null)

  const accountsQuery = useQuery({ queryKey: ['social-accounts'], queryFn: api.socialAccounts.list })
  const accounts = accountsQuery.data ?? []

  // Enquanto o plano carrega (ou se falhar), não presumimos limite 1 nem
  // bloqueamos o botão: a API revalida o limite real na criação.
  const maxAccounts = access?.maxSocialAccounts ?? null
  const canTikTok = canAccessResource(access, 'tiktokBeta')
  const atLimit = Boolean(access && !access.isAdmin && accounts.length >= access.maxSocialAccounts)

  useEffect(() => {
    if (formError) setFormError('')
  }, [form?.platform]) // eslint-disable-next-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------------------
  // OAuth oficial da Meta (Facebook Login for Business / Unified Login)
  // ---------------------------------------------------------------------------
  const [searchParams, setSearchParams] = useSearchParams()
  const oauthParam = searchParams.get('oauth')
  const oauthReason = searchParams.get('reason') ?? ''
  const oauthSessionId =
    oauthParam && oauthParam !== 'error' && oauthParam !== 'empty' ? oauthParam : null

  const clearOAuthQuery = useCallback(() => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('oauth')
        next.delete('reason')
        return next
      },
      { replace: true },
    )
  }, [setSearchParams])

  const oauthStatusQuery = useQuery({
    queryKey: ['oauth-status'],
    queryFn: api.socialAccounts.oauthStatus,
    staleTime: 5 * 60_000,
    retry: false,
  })
  // Fail-closed: sem status confirmado o botão automático fica indisponível e a
  // conexão manual continua funcionando.
  const oauthEnabled = oauthStatusQuery.data?.enabled === true
  const oauthStatusLoading = oauthStatusQuery.isLoading
  const oauthUnavailable = !oauthStatusLoading && !oauthEnabled

  const startOAuth = useMutation({
    mutationFn: () => api.socialAccounts.oauthStart(),
    onSuccess: ({ url }) => {
      window.location.href = url
    },
    onError: (error: Error) => toast.error(error.message),
  })

  // Resultado do callback: `?oauth=error&reason=...` ou `?oauth=empty`.
  const handledNoticeRef = useRef<string | null>(null)
  useEffect(() => {
    // Ao limpar a query o guard é liberado para um novo retorno com o mesmo motivo.
    if (!oauthParam) {
      handledNoticeRef.current = null
      return
    }
    if (oauthParam === 'error' || oauthParam === 'empty') {
      const noticeKey = `${oauthParam}:${oauthReason}`
      if (handledNoticeRef.current === noticeKey) return
      handledNoticeRef.current = noticeKey
      if (oauthParam === 'empty') toast.warning(OAUTH_EMPTY_MESSAGE)
      else toast.error(OAUTH_ERROR_MESSAGES[oauthReason] ?? DEFAULT_OAUTH_ERROR)
      clearOAuthQuery()
      return
    }
    handledNoticeRef.current = null
  }, [oauthParam, oauthReason, clearOAuthQuery])

  const sessionQuery = useQuery({
    queryKey: ['oauth-session', oauthSessionId],
    queryFn: () => api.socialAccounts.oauthSession(oauthSessionId ?? ''),
    enabled: Boolean(oauthSessionId),
    retry: false,
    staleTime: 0,
    gcTime: 0,
  })
  const oauthSession = oauthSessionId ? sessionQuery.data : undefined

  const handledSessionErrorRef = useRef<string | null>(null)
  useEffect(() => {
    if (!oauthSessionId || !sessionQuery.isError) return
    if (handledSessionErrorRef.current === oauthSessionId) return
    handledSessionErrorRef.current = oauthSessionId
    const error = sessionQuery.error
    const status = error instanceof ApiError ? error.status : 0
    if (status === 410) toast.error('A sessão de conexão expirou. Inicie a conexão novamente.')
    else if (status === 404) toast.error('Sessão de conexão não encontrada ou já utilizada. Inicie a conexão novamente.')
    else toast.error(error instanceof Error ? error.message : 'Não foi possível carregar as contas da Meta.')
    clearOAuthQuery()
  }, [oauthSessionId, sessionQuery.isError, sessionQuery.error, clearOAuthQuery])

  const [selectedKeys, setSelectedKeys] = useState<string[]>([])
  const initializedSessionRef = useRef<string | null>(null)

  // Pré-seleciona todas as contas disponíveis até o limite de vagas do plano;
  // contas já conectadas podem ser marcadas para reconexão sem consumir vaga.
  // Se a sessão for refeita após 403/409/falha de rede, mantém a escolha válida
  // (remove contas que ficaram indisponíveis e respeita as vagas atualizadas).
  useEffect(() => {
    if (!oauthSession) return
    const slots = oauthSession.availableSlots
    const candidateById = new Map(oauthSession.candidates.map((candidate) => [candidate.id, candidate]))

    if (initializedSessionRef.current !== oauthSession.id) {
      initializedSessionRef.current = oauthSession.id
      let newSelected = 0
      const defaults: string[] = []
      for (const candidate of oauthSession.candidates) {
        if (candidate.available === false) continue
        if (candidate.alreadyConnected) {
          defaults.push(candidate.id)
          continue
        }
        if (slots === null || newSelected < slots) {
          defaults.push(candidate.id)
          newSelected += 1
        }
      }
      setSelectedKeys(defaults)
      return
    }

    setSelectedKeys((current) => {
      const next: string[] = []
      let newCount = 0
      for (const key of current) {
        const candidate = candidateById.get(key)
        if (!candidate || candidate.available === false) continue
        if (!candidate.alreadyConnected) {
          if (slots !== null && newCount >= slots) continue
          newCount += 1
        }
        next.push(key)
      }
      const unchanged = next.length === current.length && next.every((key, index) => key === current[index])
      return unchanged ? current : next
    })
  }, [oauthSession])

  const oauthCandidates = oauthSession?.candidates ?? []
  const oauthSlots = oauthSession ? oauthSession.availableSlots : null
  const selectedNewCount = oauthCandidates.filter(
    (candidate) => selectedKeys.includes(candidate.id) && !candidate.alreadyConnected,
  ).length

  function toggleCandidate(candidate: OAuthCandidate, checked: boolean) {
    if (candidate.available === false) return
    if (checked) {
      if (selectedKeys.includes(candidate.id)) return
      if (!candidate.alreadyConnected && oauthSlots !== null && selectedNewCount >= oauthSlots) {
        toast.warning('Você já selecionou todas as vagas disponíveis no seu plano. Desmarque outra conta ou faça upgrade.')
        return
      }
      setSelectedKeys([...selectedKeys, candidate.id])
    } else {
      setSelectedKeys(selectedKeys.filter((key) => key !== candidate.id))
    }
  }

  function finishOAuth() {
    initializedSessionRef.current = null
    handledSessionErrorRef.current = null
    setSelectedKeys([])
    clearOAuthQuery()
  }

  const completeOAuth = useMutation({
    mutationFn: (input: { id: string; keys: string[] }) =>
      api.socialAccounts.oauthComplete(input.id, input.keys),
    onSuccess: (result) => {
      if (result.connected.length > 0) {
        toast.success(`${result.connected.length} conta(s) conectada(s) com sucesso.`)
      }
      if (result.updated.length > 0) {
        toast.success(`${result.updated.length} conta(s) reconectada(s) e atualizada(s).`)
      }
      if (result.connected.length === 0 && result.updated.length === 0) {
        toast.info('Nenhuma conta foi alterada.')
      }
      finishOAuth()
      void queryClient.invalidateQueries({ queryKey: ['social-accounts'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      void queryClient.invalidateQueries({ queryKey: ['plan'] })
    },
    onError: (error: Error) => {
      if (!(error instanceof ApiError)) {
        toast.error(DEFAULT_OAUTH_ERROR)
        finishOAuth()
        return
      }
      toast.error(error.message)
      // 5xx (sessão provavelmente já consumida) e 404/410: encerra o fluxo.
      if (error.status >= 500 || error.status === 404 || error.status === 410) {
        finishOAuth()
        return
      }
      // 400/403/409 e falha de rede (0): a sessão pode ter sido restaurada ou
      // concluída no servidor — refaz a leitura para refletir available/slots
      // (ou encerra com o aviso da sessão, se ela não existir mais).
      if (error.status === 400 || error.status === 403 || error.status === 409 || error.status === 0) {
        void sessionQuery.refetch()
      }
      // 429 e demais erros: mantém o modal aberto para nova tentativa.
    },
  })

  const cancelOAuth = useMutation({
    mutationFn: (id: string) => api.socialAccounts.oauthCancel(id),
  })

  function handleOAuthClose() {
    const sessionId = oauthSessionId
    finishOAuth()
    if (sessionId) cancelOAuth.mutate(sessionId)
  }

  const save = useMutation({
    mutationFn: async (data: AccountForm) => {
      const existingMetadata =
        data.id ? accounts.find((account) => account.id === data.id)?.metadata ?? {} : {}
      const metadata: Record<string, unknown> = { ...existingMetadata }
      if (data.instagramBusinessId.trim()) metadata['instagramBusinessId'] = data.instagramBusinessId.trim()
      else delete metadata['instagramBusinessId']
      if (data.id) {
        const patch: {
          username: string
          isActive: boolean
          metadata: Record<string, unknown>
          accessToken?: string
          refreshToken?: string
          tokenExpiresAt: string | null
        } = {
          username: data.username.trim().replace(/^@/, ''),
          isActive: data.isActive,
          metadata,
          tokenExpiresAt: data.tokenExpiresAt ? new Date(data.tokenExpiresAt).toISOString() : null,
        }
        if (data.accessToken.trim()) patch.accessToken = data.accessToken.trim()
        if (data.refreshToken.trim()) patch.refreshToken = data.refreshToken.trim()
        return api.socialAccounts.update(data.id, patch)
      }
      return api.socialAccounts.create({
        platform: data.platform,
        externalId: data.externalId.trim(),
        username: data.username.trim().replace(/^@/, ''),
        accessToken: data.accessToken.trim(),
        refreshToken: data.refreshToken.trim() || null,
        tokenExpiresAt: data.tokenExpiresAt ? new Date(data.tokenExpiresAt).toISOString() : null,
        metadata,
        isActive: data.isActive,
      })
    },
    onSuccess: (account) => {
      toast.success(form?.id ? 'Conta atualizada.' : `Conta @${account.username} conectada.`)
      setForm(null)
      setFormError('')
      void queryClient.invalidateQueries({ queryKey: ['social-accounts'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      void queryClient.invalidateQueries({ queryKey: ['plan'] })
    },
    onError: (error: Error) => setFormError(error.message),
  })

  const toggle = useMutation({
    mutationFn: (input: { id: string; isActive: boolean }) =>
      api.socialAccounts.update(input.id, { isActive: input.isActive }),
    onSuccess: (account) => {
      toast.success(account.isActive ? 'Conta ativada.' : 'Conta desativada.')
      void queryClient.invalidateQueries({ queryKey: ['social-accounts'] })
      void queryClient.invalidateQueries({ queryKey: ['automations'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.socialAccounts.remove(id),
    onSuccess: () => {
      toast.success('Conta removida.')
      setDeleting(null)
      void queryClient.invalidateQueries({ queryKey: ['social-accounts'] })
      void queryClient.invalidateQueries({ queryKey: ['automations'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  async function healthCheck(account: SocialAccount) {
    setCheckingId(account.id)
    try {
      const result = await api.socialAccounts.healthCheck(account.id)
      if (result.ok) toast.success('Conexão com a Meta funcionando.')
      else toast.warning('A conta precisa ser reconectada. Edite a conta e informe um token válido da Meta.')
      void queryClient.invalidateQueries({ queryKey: ['social-accounts'] })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível verificar a conta.')
    } finally {
      setCheckingId(null)
    }
  }

  async function subscribeWebhook(account: SocialAccount) {
    setSubscribingId(account.id)
    try {
      const result = await api.socialAccounts.subscribeWebhook(account.id)
      toast.success(
        result.ok
          ? `Webhook reinscrito${result.detail ? ` — ${result.detail}` : '.'}`
          : 'Inscrição em webhooks atualizada.',
      )
      void queryClient.invalidateQueries({ queryKey: ['social-accounts'] })
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Não foi possível reinscrever a conta nos webhooks da Meta.',
      )
    } finally {
      setSubscribingId(null)
    }
  }

  function openCreate() {
    setFormError('')
    setForm({ ...EMPTY_FORM })
  }

  function openEdit(account: SocialAccount) {
    setFormError('')
    setForm({
      id: account.id,
      platform: account.platform,
      externalId: account.externalId,
      username: account.username,
      accessToken: '',
      refreshToken: '',
      tokenExpiresAt: toLocalInput(account.tokenExpiresAt),
      instagramBusinessId: String(account.metadata['instagramBusinessId'] ?? ''),
      isActive: account.isActive,
    })
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!form) return
    if (form.platform === 'TIKTOK') {
      setFormError('O TikTok está em beta e a conexão automática ainda não está liberada. Use Instagram ou Facebook.')
      return
    }
    if (!form.id) {
      if (form.externalId.trim().length < 3) {
        setFormError('Informe o ID externo da conta (encontrado no Meta Business Suite).')
        return
      }
      if (!form.accessToken.trim()) {
        setFormError('Informe o token de acesso da Meta.')
        return
      }
    }
    if (form.username.trim().length < 1) {
      setFormError('Informe o @usuário da conta.')
      return
    }
    save.mutate(form)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Contas conectadas"
        description="Conecte contas do Instagram e do Facebook pelo login oficial da Meta. Os tokens ficam criptografados com AES-256-GCM."
        actions={
          <>
            <Button
              onClick={() => startOAuth.mutate()}
              disabled={!oauthEnabled || oauthStatusLoading || startOAuth.isPending}
              title={
                oauthUnavailable
                  ? 'Conexão automática indisponível neste ambiente. Use a conexão manual (avançado).'
                  : atLimit
                    ? 'Limite de contas do plano atingido: reconecte contas já conectadas pela Meta'
                    : 'Autorizar contas na Meta'
              }
            >
              <OAuthConnectLabel pending={startOAuth.isPending} />
            </Button>
            <Button variant="secondary" onClick={openCreate} disabled={atLimit} title="Informar token manualmente (avançado)">
              <KeyRound size={15} /> Conexão manual (avançado)
            </Button>
          </>
        }
      />

      {atLimit ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} /> Você atingiu o limite de {maxAccounts} conta(s) do seu plano atual. Você ainda
            pode reconectar contas já conectadas pela conexão automática.
          </span>
          <Link to="/planos" className="font-semibold underline">
            Fazer upgrade
          </Link>
        </div>
      ) : (
        <p className="text-xs text-ink-500">
          {access
            ? `${accounts.length} de ${access.isAdmin ? '∞' : access.maxSocialAccounts} conta(s) usada(s)${
                access.isAdmin ? ' · admin sem limite' : ''
              }.`
            : 'Carregando limite de contas do seu plano…'}
        </p>
      )}

      {oauthUnavailable ? (
        <div className="rounded-lg border border-ink-300/70 bg-surface/60 px-3 py-2 text-xs text-ink-500">
          A conexão automática com a Meta não está disponível neste ambiente. Use a{' '}
          <button
            type="button"
            onClick={openCreate}
            disabled={atLimit}
            className="font-semibold text-brand-700 underline underline-offset-2 disabled:opacity-50"
          >
            conexão manual (avançado)
          </button>
          .
        </div>
      ) : null}

      {accountsQuery.isError ? (
        <LoadError
          title="Não foi possível carregar suas contas"
          description="Verifique sua conexão e tente novamente para ver as contas conectadas."
          onRetry={() => void accountsQuery.refetch()}
          retrying={accountsQuery.isFetching}
        />
      ) : accountsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      ) : accounts.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Instagram size={22} />}
            title="Nenhuma conta conectada"
            description="Conecte seu perfil profissional do Instagram ou sua página do Facebook para começar a responder comentários na DM."
            action={
              <Button
                onClick={() => startOAuth.mutate()}
                disabled={!oauthEnabled || oauthStatusLoading || startOAuth.isPending}
              >
                <OAuthConnectLabel pending={startOAuth.isPending} />
              </Button>
            }
            secondaryAction={
              <Button variant="secondary" onClick={openCreate} disabled={atLimit}>
                <KeyRound size={15} /> Conexão manual (avançado)
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {accounts.map((account) => (
            <Card key={account.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                    <PlatformIcon platform={account.platform} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-base font-semibold">@{account.username}</p>
                      <Badge tone={HEALTH_TONES[account.healthStatus]}>{HEALTH_LABELS[account.healthStatus]}</Badge>
                      {!account.isActive ? <Badge tone="neutral">Desativada</Badge> : null}
                    </div>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {PLATFORM_LABELS[account.platform]} · ID {account.externalId}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => healthCheck(account)}
                    disabled={checkingId === account.id}
                    title="Testar conexão com a Meta"
                    aria-label="Testar conexão"
                  >
                    {checkingId === account.id ? (
                      <RefreshCw size={15} className="animate-spin" />
                    ) : (
                      <HeartPulse size={15} className="text-emerald-600" />
                    )}
                  </Button>
                  {account.platform === 'INSTAGRAM' ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => void subscribeWebhook(account)}
                      disabled={subscribingId === account.id}
                      title="Reinscrever webhook"
                      aria-label="Reinscrever webhook"
                    >
                      {subscribingId === account.id ? (
                        <RefreshCw size={15} className="animate-spin" />
                      ) : (
                        <Webhook size={15} className="text-brand-600" />
                      )}
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => toggle.mutate({ id: account.id, isActive: !account.isActive })}
                    disabled={toggle.isPending}
                    title={account.isActive ? 'Desativar' : 'Ativar'}
                    aria-label={account.isActive ? 'Desativar conta' : 'Ativar conta'}
                  >
                    {account.isActive ? (
                      <CheckCircle2 size={15} className="text-emerald-600" />
                    ) : (
                      <AlertTriangle size={15} className="text-amber-600" />
                    )}
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => openEdit(account)} aria-label="Editar conta">
                    <Pencil size={15} />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setDeleting(account)} aria-label="Remover conta">
                    <Trash2 size={15} className="text-red-500" />
                  </Button>
                </div>
              </div>

              {account.lastError ? (
                <p className="mt-3 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                  A Meta recusou a conexão desta conta. Edite a conta e reconecte com um token válido para voltar a
                  responder comentários.
                </p>
              ) : null}

              <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-ink-300/50 pt-3 text-[11px]">
                <div>
                  <dt className="text-ink-400">Último webhook</dt>
                  <dd className="font-medium text-ink-700">
                    {account.lastWebhookAt ? formatRelative(account.lastWebhookAt) : 'Nenhum ainda'}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-400">Última verificação</dt>
                  <dd className="font-medium text-ink-700">
                    {account.lastCheckedAt ? formatDateTime(account.lastCheckedAt) : 'Nunca'}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-400">Token expira em</dt>
                  <dd className="font-medium text-ink-700">
                    {account.tokenExpiresAt ? formatDateTime(account.tokenExpiresAt) : 'Sem data'}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-400">Refresh token</dt>
                  <dd className="font-medium text-ink-700">{account.hasRefreshToken ? 'Sim' : 'Não'}</dd>
                </div>
              </dl>
            </Card>
          ))}
        </div>
      )}

      <div className="rounded-lg border border-ink-300/70 bg-surface/60 px-4 py-3 text-xs text-ink-500">
        <p className="flex items-center gap-1.5 font-semibold text-ink-700">
          <Music2 size={13} /> TikTok (beta)
        </p>
        <p className="mt-1">
          {canTikTok
            ? 'Seu plano já inclui o TikTok em beta, mas a conexão automática só será liberada quando a integração oficial for anunciada.'
            : 'Disponível nos planos Pro e Agência. A conexão oficial será liberada em breve.'}
        </p>
      </div>

      <Modal
        open={Boolean(form)}
        onClose={() => {
          setForm(null)
          setFormError('')
        }}
        title={form?.id ? 'Editar conta conectada' : 'Conexão manual (avançado)'}
        description={
          form?.id
            ? 'Deixe o token em branco para manter o atual.'
            : 'Para desenvolvedores e testes: informe manualmente um token oficial da Meta (Graph API). Prefira a conexão automática com Instagram/Facebook.'
        }
        width="max-w-xl"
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
            <Button type="submit" form="account-form" disabled={save.isPending}>
              {save.isPending ? 'Salvando…' : form?.id ? 'Salvar alterações' : 'Conectar conta'}
            </Button>
          </>
        }
      >
        {form ? (
          <form id="account-form" onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Plataforma" htmlFor="account-platform">
                <Select
                  id="account-platform"
                  value={form.platform}
                  disabled={Boolean(form.id)}
                  onChange={(event) => setForm({ ...form, platform: event.target.value as SocialPlatform })}
                >
                  <option value="INSTAGRAM">Instagram</option>
                  <option value="FACEBOOK">Facebook</option>
                  <option value="TIKTOK">TikTok (beta)</option>
                </Select>
              </Field>
              <Field label="@usuário" htmlFor="account-username">
                <Input
                  id="account-username"
                  value={form.username}
                  onChange={(event) => setForm({ ...form, username: event.target.value })}
                  placeholder="seuperfil"
                  maxLength={80}
                />
              </Field>
            </div>

            {!form.id ? (
              <Field
                label="ID externo da conta"
                htmlFor="account-external"
                hint="ID do perfil profissional do Instagram ou da página do Facebook. É por ele que o webhook encontra a conta."
              >
                <Input
                  id="account-external"
                  value={form.externalId}
                  onChange={(event) => setForm({ ...form, externalId: event.target.value })}
                  placeholder="17841400000000000"
                />
              </Field>
            ) : null}

            <Field
              label={form.id ? 'Novo token de acesso (opcional)' : 'Token de acesso da Meta'}
              htmlFor="account-token"
              hint="Criptografado em AES-256-GCM antes de ser salvo no banco."
            >
              <Input
                id="account-token"
                type="password"
                autoComplete="off"
                value={form.accessToken}
                onChange={(event) => setForm({ ...form, accessToken: event.target.value })}
                placeholder={form.id ? 'Deixe em branco para manter' : 'EAAG…'}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Refresh token (opcional)" htmlFor="account-refresh">
                <Input
                  id="account-refresh"
                  type="password"
                  autoComplete="off"
                  value={form.refreshToken}
                  onChange={(event) => setForm({ ...form, refreshToken: event.target.value })}
                  placeholder="Opcional"
                />
              </Field>
              <Field label="Expira em (opcional)" htmlFor="account-expires">
                <Input
                  id="account-expires"
                  type="datetime-local"
                  value={form.tokenExpiresAt}
                  onChange={(event) => setForm({ ...form, tokenExpiresAt: event.target.value })}
                />
              </Field>
            </div>

            <Field
              label="ID do Instagram Business (opcional)"
              htmlFor="account-igbusiness"
              hint="Usado para evitar que a automação responda a si mesma (loop guard)."
            >
              <Input
                id="account-igbusiness"
                value={form.instagramBusinessId}
                onChange={(event) => setForm({ ...form, instagramBusinessId: event.target.value })}
              />
            </Field>

            <label className="flex items-center gap-2 text-sm text-ink-700">
              <Switch
                checked={form.isActive}
                onChange={(checked) => setForm({ ...form, isActive: checked })}
                label="Conta ativa"
              />
              Conta ativa
            </label>

            {formError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p> : null}
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(oauthSessionId)}
        onClose={() => {
          if (!completeOAuth.isPending) handleOAuthClose()
        }}
        title="Conectar contas com a Meta"
        description="Escolha as contas autorizadas que deseja conectar ao Comentou. Os tokens são guardados criptografados e nunca são exibidos."
        width="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={handleOAuthClose} disabled={completeOAuth.isPending}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (oauthSessionId) completeOAuth.mutate({ id: oauthSessionId, keys: selectedKeys })
              }}
              disabled={!oauthSession || selectedKeys.length === 0 || completeOAuth.isPending || sessionQuery.isLoading}
            >
              {completeOAuth.isPending
                ? 'Conectando…'
                : `Conectar selecionadas${selectedKeys.length > 0 ? ` (${selectedKeys.length})` : ''}`}
            </Button>
          </>
        }
      >
        {sessionQuery.isLoading || !oauthSession ? (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="h-12" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <p className="text-xs text-ink-500">Carregando contas autorizadas na Meta…</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-300/70 bg-canvas/60 px-3 py-2 text-xs text-ink-600">
              <span>
                {oauthSession.limit === null
                  ? `Admin sem limite · ${oauthSession.currentCount} conta(s) conectada(s)`
                  : `Plano atual: ${oauthSession.currentCount} de ${oauthSession.limit} conta(s) conectada(s) · ${
                      oauthSlots === null ? 'sem limite' : `pode conectar mais ${oauthSlots}`
                    }`}
              </span>
              <span className="font-medium text-ink-700">Selecionadas: {selectedKeys.length}</span>
            </div>

            {oauthSlots !== null && oauthSlots <= 0 ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Você atingiu o limite de contas do plano. Contas já conectadas ainda podem ser marcadas para reconectar;
                para adicionar novas, faça upgrade em{' '}
                <Link to="/planos" className="font-semibold underline">
                  Planos
                </Link>
                .
              </p>
            ) : null}

            {oauthCandidates.length === 0 ? (
              <p className="rounded-lg border border-ink-300/70 bg-surface px-3 py-4 text-center text-sm text-ink-500">
                Nenhuma conta disponível nesta autorização.
              </p>
            ) : (
              <ul className="space-y-2">
                {oauthCandidates.map((candidate) => {
                  const checked = selectedKeys.includes(candidate.id)
                  const unavailable = candidate.available === false
                  const limitBlocked =
                    !checked &&
                    !candidate.alreadyConnected &&
                    oauthSlots !== null &&
                    selectedNewCount >= oauthSlots
                  const checkboxId = `oauth-candidate-${candidate.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`
                  const pageName =
                    candidate.platform === 'INSTAGRAM' && typeof candidate.metadata['pageName'] === 'string'
                      ? candidate.metadata['pageName']
                      : ''
                  return (
                    <li key={candidate.id}>
                      <label
                        htmlFor={checkboxId}
                        className={cn(
                          'flex items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors',
                          checked ? 'border-brand-500 bg-brand-50/60' : 'border-ink-300/70 bg-surface',
                          (unavailable || limitBlocked) && 'cursor-not-allowed opacity-60',
                        )}
                      >
                        <input
                          id={checkboxId}
                          type="checkbox"
                          className="mt-1 h-4 w-4 shrink-0 accent-[#d91a70]"
                          checked={checked}
                          disabled={unavailable || limitBlocked}
                          onChange={(event) => toggleCandidate(candidate, event.target.checked)}
                        />
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                          <PlatformIcon platform={candidate.platform} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-semibold">
                              {candidate.name || candidate.username}
                            </span>
                            {candidate.alreadyConnected ? <Badge tone="brand">Já conectada</Badge> : null}
                            {unavailable ? <Badge tone="neutral">Indisponível</Badge> : null}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-ink-500">
                            @{candidate.username} · {PLATFORM_LABELS[candidate.platform]}
                            {pageName ? ` · Página ${pageName}` : ''}
                          </span>
                          {candidate.alreadyConnected ? (
                            <span className="mt-0.5 block text-[11px] text-ink-500">
                              Ao conectar, o token e o status desta conta serão atualizados.
                            </span>
                          ) : null}
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remover conta conectada"
        description={deleting ? `@${deleting.username}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => deleting && remove.mutate(deleting.id)} disabled={remove.isPending}>
              {remove.isPending ? 'Removendo…' : 'Remover conta'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Todas as automações vinculadas a esta conta também serão removidas. O histórico de atividade é preservado.
        </p>
      </Modal>
    </div>
  )
}
