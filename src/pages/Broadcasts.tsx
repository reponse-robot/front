import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Clock,
  Info,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { PLATFORM_LABELS, formatQuota } from '@/lib/catalog'
import { formatDateTime, formatNumber } from '@/lib/format'
import { resolveSpintaxPreview } from '@/lib/spintax'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import type { BroadcastCampaign, BroadcastStatus } from '@/types'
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
  Progress,
  Select,
  Skeleton,
  Textarea,
} from '@/components/ui'

const DEFAULT_BATCH_SIZE = 100
const DEFAULT_INTERVAL_MINUTES = 15

interface CampaignForm {
  id: string | null
  name: string
  socialAccountId: string
  messageText: string
}

const EMPTY_FORM: CampaignForm = {
  id: null,
  name: '',
  socialAccountId: '',
  messageText: '',
}

const STATUS_LABELS: Record<BroadcastStatus, string> = {
  DRAFT: 'Rascunho',
  SENDING: 'Em andamento',
  PAUSED: 'Pausada',
  COMPLETED: 'Concluída',
  CANCELED: 'Cancelada',
}

const STATUS_TONES: Record<BroadcastStatus, 'neutral' | 'info' | 'warning' | 'success' | 'danger'> = {
  DRAFT: 'neutral',
  SENDING: 'info',
  PAUSED: 'warning',
  COMPLETED: 'success',
  CANCELED: 'danger',
}

function friendlyError(code: string | null): string {
  if (!code) return ''
  const map: Record<string, string> = {
    'quota-exhausted':
      'Pausada porque a cota mensal de execuções acabou. Faça upgrade ou aguarde o próximo ciclo e retome.',
    'too-many-failures':
      'Pausada após várias falhas seguidas. Confira a conta conectada e a mensagem antes de retomar.',
    'token-error':
      'Pausada porque o token da conta foi recusado pela Meta. Reconecte a conta em Contas conectadas.',
    'plan-required':
      'Pausada porque o plano atual não inclui disparos em lote. Regularize o plano (Pro/Agência) e retome.',
    'account-inactive': 'Pausada porque a conta social está inativa. Reative a conta e retome.',
    'account-not-found': 'Pausada porque a conta social não existe mais.',
    'batch-failed': 'Pausada porque um lote falhou após as tentativas automáticas.',
    'campaign-stopped': 'O lote foi interrompido porque a campanha foi pausada ou alterada.',
    'enqueue-failed': 'Não foi possível agendar os lotes. Tente iniciar novamente.',
  }
  return map[code] ?? code
}

/** Estimativa exibida na UI: o intervalo real varia conforme o fluxo da conta. */
function estimatedIntervalRange(minMinutes: number): string {
  const safeMin = Math.max(1, minMinutes || DEFAULT_INTERVAL_MINUTES)
  const max = Math.max(30, safeMin * 2)
  return `${safeMin} a ${max} min`
}

export function Broadcasts() {
  const queryClient = useQueryClient()
  const { data: access } = usePlanAccess()
  const [form, setForm] = useState<CampaignForm | null>(null)
  const [formError, setFormError] = useState('')
  const [starting, setStarting] = useState<BroadcastCampaign | null>(null)
  const [startConfirmed, setStartConfirmed] = useState(false)
  const [canceling, setCanceling] = useState<BroadcastCampaign | null>(null)
  const [deleting, setDeleting] = useState<BroadcastCampaign | null>(null)

  const accountsQuery = useQuery({ queryKey: ['social-accounts'], queryFn: api.socialAccounts.list })
  const campaignsQuery = useQuery({
    queryKey: ['broadcasts'],
    queryFn: api.broadcasts.list,
    refetchInterval: (query) =>
      (query.state.data ?? []).some((campaign) => campaign.status === 'SENDING') ? 15_000 : false,
  })

  const accounts = useMemo(
    () => (accountsQuery.data ?? []).filter((account) => account.platform !== 'TIKTOK'),
    [accountsQuery.data],
  )
  const accountMap = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts])
  const campaigns = campaignsQuery.data ?? []

  const audienceAccountId = form?.socialAccountId ?? ''
  const audienceQuery = useQuery({
    queryKey: ['broadcasts', 'audience', audienceAccountId],
    queryFn: () => api.broadcasts.audience(audienceAccountId),
    enabled: Boolean(form && audienceAccountId),
    staleTime: 15_000,
    retry: 0,
  })

  const batchSize = audienceQuery.data?.batchSize ?? DEFAULT_BATCH_SIZE
  const intervalMinutes = audienceQuery.data?.intervalMinutes ?? DEFAULT_INTERVAL_MINUTES
  const remainingQuota = access?.isAdmin ? null : access?.monthlyActionsRemaining ?? 0

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['broadcasts'] })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    void queryClient.invalidateQueries({ queryKey: ['plan', 'access'] })
  }

  const save = useMutation({
    mutationFn: async (data: CampaignForm) => {
      const payload = {
        name: data.name.trim(),
        messageText: data.messageText.trim(),
      }
      if (data.id) return api.broadcasts.update(data.id, payload)
      return api.broadcasts.create({
        ...payload,
        socialAccountId: data.socialAccountId,
      })
    },
    onSuccess: (saved) => {
      toast.success(form?.id ? 'Rascunho atualizado.' : 'Campanha criada como rascunho.')
      setForm(null)
      setFormError('')
      void queryClient.invalidateQueries({ queryKey: ['broadcasts'] })
      void queryClient.invalidateQueries({ queryKey: ['broadcasts', 'audience'] })
      if (!form?.id) toast.message(`Audiência: ${formatNumber(saved.totalRecipients)} contato(s) elegível(is). Revise e inicie quando quiser.`)
    },
    onError: (error: Error) => setFormError(error.message),
  })

  const start = useMutation({
    mutationFn: (id: string) => api.broadcasts.start(id),
    onSuccess: (updated) => {
      toast.success(
        `Disparo iniciado: o primeiro lote de até ${updated.batchSize} contatos começa agora; os próximos seguem em intervalos estimados de ${estimatedIntervalRange(updated.intervalMinutes)} conforme o fluxo da conta.`,
      )
      setStarting(null)
      setStartConfirmed(false)
      invalidateAll()
    },
    onError: (error: Error) => {
      toast.error(error.message)
      setStarting(null)
      setStartConfirmed(false)
      invalidateAll()
    },
  })

  const pause = useMutation({
    mutationFn: (id: string) => api.broadcasts.pause(id),
    onSuccess: () => {
      toast.success('Disparo pausado. Os contatos restantes ficam pendentes para retomar.')
      invalidateAll()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const cancel = useMutation({
    mutationFn: (id: string) => api.broadcasts.cancel(id),
    onSuccess: () => {
      toast.success('Campanha cancelada. Os envios pendentes foram descartados.')
      setCanceling(null)
      invalidateAll()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.broadcasts.remove(id),
    onSuccess: () => {
      toast.success('Campanha excluída.')
      setDeleting(null)
      invalidateAll()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  useEffect(() => {
    if (!form) return
    if (!form.socialAccountId && accounts.length > 0) {
      setForm((prev) => (prev && !prev.socialAccountId ? { ...prev, socialAccountId: accounts[0]?.id ?? '' } : prev))
    }
  }, [form, accounts])

  function openNew() {
    setFormError('')
    setForm({ ...EMPTY_FORM, socialAccountId: accounts[0]?.id ?? '' })
  }

  function openEdit(campaign: BroadcastCampaign) {
    setFormError('')
    setForm({
      id: campaign.id,
      name: campaign.name,
      socialAccountId: campaign.socialAccountId,
      messageText: campaign.messageText,
    })
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!form) return
    if (form.name.trim().length < 2) {
      setFormError('Informe um nome para a campanha (mínimo 2 caracteres).')
      return
    }
    if (!form.id && !form.socialAccountId) {
      setFormError('Selecione uma conta conectada.')
      return
    }
    if (!form.messageText.trim()) {
      setFormError('Escreva a mensagem que será enviada na DM.')
      return
    }
    if (form.messageText.trim().length > 1000) {
      setFormError('A mensagem pode ter até 1000 caracteres.')
      return
    }
    setFormError('')
    save.mutate(form)
  }

  function askStart(campaign: BroadcastCampaign) {
    setStartConfirmed(false)
    setStarting(campaign)
  }

  function confirmStart() {
    if (!starting || !startConfirmed) return
    start.mutate(starting.id)
  }

  const previewText = form?.messageText.trim()
    ? resolveSpintaxPreview(form.messageText.trim())
    : ''

  return (
    <div className="space-y-5">
      <PageHeader
        title="Disparos em lote"
        description={`Envie uma mensagem na DM para os contatos que já interagiram com sua conta, em lotes controlados de até ${batchSize} contatos com intervalo estimado de ${estimatedIntervalRange(intervalMinutes)} conforme o fluxo da conta.`}
        actions={
          <Button onClick={openNew} disabled={accounts.length === 0}>
            <Plus size={15} /> Nova campanha
          </Button>
        }
      />

      {accounts.length === 0 ? (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            Conecte uma conta do Instagram profissional ou uma Página do Facebook em{' '}
            <strong>Contas conectadas</strong> para criar disparos em lote.
          </span>
        </div>
      ) : null}

      <Card className="border-amber-200 bg-amber-50 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700">
            <AlertTriangle size={18} />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-amber-900">Antes de disparar: entenda o ritmo e os limites</h2>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-amber-900/90">
              <li>
                • <strong>Público elegível:</strong> a API oficial da Meta não lista todos os seguidores nem permite
                DM para quem nunca interagiu. O disparo vai para os contatos que já interagiram com sua conta
                (comentaram e receberam resposta/DM).
              </li>
              <li>
                • <strong>Não sai tudo de uma vez:</strong> os envios são feitos em lotes de até{' '}
                <strong>{batchSize} contatos</strong>, com intervalo estimado de{' '}
                <strong>{estimatedIntervalRange(intervalMinutes)}</strong> conforme o fluxo da sua conta. O primeiro
                lote começa ao iniciar; os próximos entram na fila automaticamente, sem disparar tudo de uma vez.
              </li>
              <li>
                • <strong>Fila FIFO em MongoDB:</strong> cada lote é um job processado pelo worker na ordem da fila,
                com retentativa e pausa automática em caso de cota esgotada, token inválido ou muitas falhas seguidas.
              </li>
              <li>
                • <strong>Cota:</strong> cada DM enviada consome <strong>1 execução</strong> da cota mensal do plano.
                {remainingQuota !== null ? ` Você tem ${formatQuota(remainingQuota)} execução(ões) restante(s) neste mês.` : ' Admin não consome cota.'}
              </li>
              <li>
                • <strong>Use com responsabilidade:</strong> envie só para quem espera receber e com conteúdo
                relevante. A Meta pode restringir contas que enviam mensagens não solicitadas ou em massa.
              </li>
            </ul>
          </div>
        </div>
      </Card>

      {campaignsQuery.isError ? (
        <LoadError
          title="Não foi possível carregar as campanhas"
          description="Verifique sua conexão e tente novamente para ver o andamento dos disparos."
          onRetry={() => void campaignsQuery.refetch()}
          retrying={campaignsQuery.isFetching}
        />
      ) : campaignsQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : campaigns.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Send size={22} />}
            title="Nenhuma campanha de disparo ainda"
            description="Crie uma campanha para enviar uma mensagem aos contatos que já interagiram com a sua conta. Os envios saem em lotes de até 100 contatos, com intervalo estimado de 15 a 30 minutos conforme o fluxo da conta."
            action={
              <Button onClick={openNew} disabled={accounts.length === 0}>
                <Plus size={15} /> Criar primeira campanha
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {campaigns.map((campaign) => {
            const account = accountMap.get(campaign.socialAccountId)
            const total = campaign.totalRecipients
            const processed = campaign.sentCount + campaign.failedCount + campaign.skippedCount
            const percent = total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 0
            const errorText = friendlyError(campaign.lastError)
            return (
              <Card key={campaign.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-semibold">{campaign.name}</h2>
                      <Badge tone={STATUS_TONES[campaign.status]}>{STATUS_LABELS[campaign.status]}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-ink-500">
                      {account
                        ? `${PLATFORM_LABELS[account.platform]} @${account.username}`
                        : 'Conta removida'}
                      {' · '}
                      {campaign.batchSize} por lote · intervalo estimado de{' '}
                      {estimatedIntervalRange(campaign.intervalMinutes)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {campaign.status === 'DRAFT' ? (
                      <>
                        <Button size="sm" onClick={() => askStart(campaign)}>
                          <Play size={14} /> Iniciar
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => openEdit(campaign)}>
                          <Pencil size={14} /> Editar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setCanceling(campaign)}
                          title="Cancelar rascunho"
                        >
                          <X size={14} /> Cancelar
                        </Button>
                      </>
                    ) : null}
                    {campaign.status === 'SENDING' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => pause.mutate(campaign.id)}
                        disabled={pause.isPending}
                      >
                        <Pause size={14} /> Pausar
                      </Button>
                    ) : null}
                    {campaign.status === 'PAUSED' ? (
                      <>
                        <Button size="sm" onClick={() => askStart(campaign)}>
                          <Play size={14} /> Retomar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setCanceling(campaign)}
                          title="Cancelar campanha"
                        >
                          <X size={14} /> Cancelar
                        </Button>
                      </>
                    ) : null}
                    {campaign.status === 'CANCELED' ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleting(campaign)}
                        title="Excluir campanha"
                      >
                        <Trash2 size={14} /> Excluir
                      </Button>
                    ) : null}
                    {campaign.status === 'DRAFT' ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleting(campaign)}
                        aria-label="Excluir rascunho"
                        title="Excluir rascunho"
                      >
                        <Trash2 size={15} className="text-red-500" />
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 rounded-xl bg-canvas p-3 text-xs leading-relaxed text-ink-600">
                  <p className="line-clamp-2 whitespace-pre-line">{campaign.messageText}</p>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs font-medium text-ink-700">
                    <span>
                      {formatNumber(processed)} de {formatNumber(total)} contato(s) processado(s)
                    </span>
                    <span className="tabular-nums">{percent}%</span>
                  </div>
                  <Progress value={percent} className="mt-2 h-2" />
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-500">
                    <span className="text-emerald-700">Enviados: {formatNumber(campaign.sentCount)}</span>
                    <span>Pendentes: {formatNumber(campaign.pendingCount)}</span>
                    {campaign.failedCount > 0 ? (
                      <span className="text-red-600">Falhas: {formatNumber(campaign.failedCount)}</span>
                    ) : null}
                    {campaign.skippedCount > 0 ? (
                      <span>Ignorados: {formatNumber(campaign.skippedCount)}</span>
                    ) : null}
                  </div>
                </div>

                {campaign.status === 'SENDING' ? (
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-500">
                    <Clock size={12} />
                    {campaign.nextBatchAt
                      ? `Próximo lote agendado para ${formatDateTime(campaign.nextBatchAt)} (até ${campaign.batchSize} contatos).`
                      : 'Processando o lote atual…'}
                    {' '}A página atualiza automaticamente.
                  </p>
                ) : null}

                {errorText ? (
                  <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {errorText}
                  </p>
                ) : null}

                <p className="mt-3 text-[11px] text-ink-400">
                  {campaign.status === 'COMPLETED' && campaign.completedAt
                    ? `Concluída em ${formatDateTime(campaign.completedAt)}.`
                    : campaign.status === 'CANCELED' && campaign.completedAt
                      ? `Cancelada em ${formatDateTime(campaign.completedAt)}.`
                      : `Criada em ${formatDateTime(campaign.createdAt)}.`}
                </p>
              </Card>
            )
          })}
        </div>
      )}

      {/* Modal de criação/edição de rascunho */}
      <Modal
        open={Boolean(form)}
        onClose={() => {
          setForm(null)
          setFormError('')
        }}
        title={form?.id ? 'Editar rascunho' : 'Nova campanha de disparo'}
        description="A mensagem será enviada na DM dos contatos elegíveis em lotes de até 100 contatos, com intervalo estimado de 15 a 30 minutos conforme o fluxo da conta."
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
            <Button type="submit" form="broadcast-form" disabled={save.isPending}>
              {save.isPending ? 'Salvando…' : form?.id ? 'Salvar alterações' : 'Salvar rascunho'}
            </Button>
          </>
        }
      >
        {form ? (
          <form id="broadcast-form" onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome da campanha" htmlFor="broadcast-name">
                <Input
                  id="broadcast-name"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Ex.: Aviso da nova turma"
                  maxLength={80}
                />
              </Field>
              <Field label="Conta conectada" htmlFor="broadcast-account">
                <Select
                  id="broadcast-account"
                  value={form.socialAccountId}
                  disabled={Boolean(form.id)}
                  onChange={(event) => setForm({ ...form, socialAccountId: event.target.value })}
                >
                  <option value="">Selecione…</option>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {PLATFORM_LABELS[account.platform]} @{account.username}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            {!form.id ? (
              <div className="rounded-xl border border-ink-300/60 bg-canvas p-3 text-xs">
                {!form.socialAccountId ? (
                  <p className="text-ink-500">Selecione uma conta para calcular a audiência elegível.</p>
                ) : audienceQuery.isLoading ? (
                  <p className="flex items-center gap-2 text-ink-500">
                    <RefreshCw size={13} className="animate-spin" /> Calculando contatos elegíveis…
                  </p>
                ) : audienceQuery.isError ? (
                  <p className="text-red-600">
                    Não foi possível calcular a audiência agora. Tente novamente ao salvar ou reabra o modal.
                  </p>
                ) : (
                  <>
                    <p className="flex items-center gap-1.5 font-semibold text-ink-800">
                      <Users size={14} className="text-brand-600" />
                      {formatQuota(audienceQuery.data?.total ?? 0)} contato(s) elegível(is) para disparo
                    </p>
                    <p className="mt-1 leading-relaxed text-ink-500">
                      São contatos que já interagiram com esta conta (comentaram e receberam resposta/DM). A Meta não
                      expõe a lista completa de seguidores; limite de {formatQuota(audienceQuery.data?.limit ?? 0)} por
                      campanha.
                    </p>
                    {(audienceQuery.data?.eligible ?? 0) > (audienceQuery.data?.limit ?? 0) ? (
                      <p className="mt-1 font-medium text-amber-700">
                        Esta conta tem {formatQuota(audienceQuery.data?.eligible ?? 0)} contatos, acima do limite por
                        campanha — apenas os primeiros {formatQuota(audienceQuery.data?.limit ?? 0)} entram.
                      </p>
                    ) : null}
                    {audienceQuery.data?.total === 0 ? (
                      <p className="mt-1 font-medium text-amber-700">
                        Ainda não há contatos elegíveis nesta conta. Interaja por comentários/automações primeiro.
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}

            <Field
              label="Mensagem da DM"
              htmlFor="broadcast-message"
              hint="Até 1000 caracteres. Você pode usar spintax como {Oi|Olá}. Não há variáveis de nome porque a API não expõe o nome dos contatos."
            >
              <Textarea
                id="broadcast-message"
                rows={5}
                value={form.messageText}
                onChange={(event) => setForm({ ...form, messageText: event.target.value })}
                placeholder="Ex.: {Oi|Olá}! Passando para avisar que as inscrições da nova turma abriram. Responda por aqui se quiser saber mais."
                maxLength={1000}
              />
            </Field>

            {previewText ? (
              <div className="rounded-xl border border-ink-300/60 bg-canvas p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-500">
                  <Send size={12} /> Prévia da DM
                </p>
                <div className="mt-2 flex items-end gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
                    C
                  </span>
                  <div className="min-w-0 max-w-[85%] rounded-2xl rounded-bl-md bg-brand-600 px-3 py-2 text-xs text-white">
                    <p className="line-clamp-6 whitespace-pre-line break-words">{previewText}</p>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="flex items-start gap-2 rounded-lg border border-ink-300/60 bg-canvas px-3 py-2.5 text-[11px] leading-relaxed text-ink-600">
              <Info size={14} className="mt-0.5 shrink-0 text-brand-600" />
              <span>
                Ao salvar, a campanha fica como <strong>rascunho</strong>. O envio só começa quando você clicar em{' '}
                <strong>Iniciar</strong> e confirmar o aviso de lotes/cota. Cada DM enviada consome 1 execução do seu
                plano.
              </span>
            </div>

            {formError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p> : null}
          </form>
        ) : null}
      </Modal>

      {/* Confirmação de início/retomada */}
      <Modal
        open={Boolean(starting)}
        onClose={() => {
          setStarting(null)
          setStartConfirmed(false)
        }}
        title={starting?.name ? `Iniciar “${starting.name}”?` : 'Iniciar disparo'}
        description="O envio não acontece para todos de uma vez."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setStarting(null)
                setStartConfirmed(false)
              }}
            >
              Ainda não
            </Button>
            <Button onClick={confirmStart} disabled={!startConfirmed || start.isPending}>
              <Play size={14} /> {start.isPending ? 'Iniciando…' : starting?.status === 'PAUSED' ? 'Retomar disparo' : 'Iniciar disparo'}
            </Button>
          </>
        }
      >
        {starting ? (
          <div className="space-y-3 text-sm text-ink-700">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              <p className="flex items-start gap-2">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <span>
                  Este disparo será enviado em <strong>lotes de até {starting.batchSize || batchSize} contatos</strong>,
                  com intervalo estimado de{' '}
                  <strong>{estimatedIntervalRange(starting.intervalMinutes || intervalMinutes)}</strong> conforme o fluxo
                  da conta. O primeiro lote começa logo após iniciar; os próximos entram na fila automaticamente. Não é
                  possível enviar para todos imediatamente.
                </span>
              </p>
            </div>

            <ul className="space-y-1.5 text-xs leading-relaxed text-ink-600">
              <li>
                • <strong>Contatos pendentes:</strong> {formatNumber(starting.pendingCount)} de{' '}
                {formatNumber(starting.totalRecipients)}.
              </li>
              <li>
                • <strong>Consumo de cota:</strong> cada DM enviada usa 1 execução.
                {remainingQuota !== null
                  ? ` Restam ${formatQuota(remainingQuota)} execução(ões) no mês; se a cota acabar, a campanha é pausada automaticamente e você pode retomar depois.`
                  : ' Você é admin: a cota não é consumida.'}
              </li>
              <li>
                • <strong>Regras da Meta:</strong> o público são contatos que já interagiram com a conta. Mensagens
                não solicitadas ou repetitivas podem gerar bloqueio/restrição da conta.
              </li>
            </ul>

            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-ink-300/70 bg-canvas p-3 text-xs leading-relaxed text-ink-700">
              <input
                type="checkbox"
                checked={startConfirmed}
                onChange={(event) => setStartConfirmed(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
              />
              <span>
                Entendi que o envio é <strong>faseado</strong> (lotes de até {starting.batchSize || batchSize} contatos,
                com intervalo estimado de {estimatedIntervalRange(starting.intervalMinutes || intervalMinutes)} conforme
                o fluxo da conta), que cada DM consome <strong>1 execução</strong> da cota e que devo enviar apenas
                conteúdo relevante para quem espera receber.
              </span>
            </label>
          </div>
        ) : null}
      </Modal>

      {/* Confirmação de cancelamento */}
      <Modal
        open={Boolean(canceling)}
        onClose={() => setCanceling(null)}
        title="Cancelar campanha"
        description={canceling?.name}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCanceling(null)}>
              Voltar
            </Button>
            <Button
              variant="danger"
              onClick={() => canceling && cancel.mutate(canceling.id)}
              disabled={cancel.isPending}
            >
              {cancel.isPending ? 'Cancelando…' : 'Cancelar campanha'}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-600">
          Os contatos que ainda não receberam a mensagem serão descartados e a campanha não poderá ser retomada.
          Mensagens já enviadas não são desfeitas. Deseja continuar?
        </p>
      </Modal>

      {/* Confirmação de exclusão */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Excluir campanha"
        description={deleting?.name}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deleting && remove.mutate(deleting.id)}
              disabled={remove.isPending}
            >
              {remove.isPending ? 'Excluindo…' : 'Excluir'}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-600">
          A campanha e sua lista de destinatários serão removidas. Essa ação não pode ser desfeita.
        </p>
      </Modal>
    </div>
  )
}
