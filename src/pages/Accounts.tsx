import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Facebook,
  HeartPulse,
  Instagram,
  Music2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import { PLATFORM_LABELS, canAccessResource } from '@/lib/catalog'
import { formatDateTime, formatRelative } from '@/lib/format'
import type { AccountHealthStatus, SocialAccount, SocialPlatform } from '@/types'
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
        description="Conecte contas do Instagram e do Facebook com tokens oficiais da Meta. Os tokens ficam criptografados com AES-256-GCM."
        actions={
          <Button onClick={openCreate} disabled={atLimit}>
            <Plus size={15} /> Conectar conta
          </Button>
        }
      />

      {atLimit ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} /> Você atingiu o limite de {maxAccounts} conta(s) do seu plano atual.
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
              <Button onClick={openCreate} disabled={atLimit}>
                <Plus size={15} /> Conectar conta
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
        title={form?.id ? 'Editar conta conectada' : 'Conectar conta'}
        description={
          form?.id
            ? 'Deixe o token em branco para manter o atual.'
            : 'Use um token de acesso oficial da Meta (Graph API). Por segurança, ele nunca é exibido de volta.'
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
