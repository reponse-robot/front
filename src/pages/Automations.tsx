import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import {
  Bot,
  Link2,
  MessageSquareText,
  Pencil,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  Trash2,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { PLATFORM_LABELS } from '@/lib/catalog'
import { formatDate, formatDateTime } from '@/lib/format'
import type {
  ActionChannel,
  AutomationInput,
  AutomationRule,
  ResolvedSocialPost,
  SocialPostOption,
  TriggerType,
} from '@/types'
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
  Textarea,
} from '@/components/ui'

// `NEW_FOLLOWER` existe no schema/roadmap, mas ainda não é processado pela fila:
// só oferecemos os gatilhos implementados para não criar automação silenciosa.
const TRIGGER_OPTIONS: Array<{ value: TriggerType; label: string }> = [
  { value: 'COMMENT_KEYWORD', label: 'Comentou uma palavra-chave' },
  { value: 'COMMENT_ANY', label: 'Comentou qualquer coisa' },
]

const TRIGGER_LABELS: Record<TriggerType, string> = {
  COMMENT_KEYWORD: 'Comentou uma palavra-chave',
  COMMENT_ANY: 'Comentou qualquer coisa',
  NEW_FOLLOWER: 'Novo seguidor (em breve)',
}

const CHANNEL_LABELS: Record<ActionChannel, string> = {
  PUBLIC_REPLY: 'Só resposta pública',
  DIRECT_MESSAGE: 'Só DM',
  BOTH: 'Resposta pública + DM',
}

interface AutomationForm {
  id: string | null
  name: string
  socialAccountId: string
  /** Link completo ou ID exibido no campo (pode ser link ainda não resolvido). */
  postInput: string
  /** ID externo resolvido enviado ao salvar (string vazia = todos os posts). */
  postExternalId: string
  triggerType: TriggerType
  keywords: string
  actionChannel: ActionChannel
  publicTemplates: string
  dmTemplates: string
  shortLinkId: string
  cooldownMinutes: string
  isActive: boolean
}

const EMPTY_FORM: AutomationForm = {
  id: null,
  name: '',
  socialAccountId: '',
  postInput: '',
  postExternalId: '',
  triggerType: 'COMMENT_KEYWORD',
  keywords: '',
  actionChannel: 'BOTH',
  publicTemplates: '',
  dmTemplates: '',
  shortLinkId: '',
  cooldownMinutes: '60',
  isActive: true,
}

function toForm(rule: AutomationRule): AutomationForm {
  return {
    id: rule.id,
    name: rule.name,
    socialAccountId: rule.socialAccountId,
    postInput: rule.postExternalId ?? '',
    postExternalId: rule.postExternalId ?? '',
    triggerType: rule.triggerType,
    keywords: rule.keywords.join(', '),
    actionChannel: rule.actionChannel,
    publicTemplates: rule.publicTemplates.join('\n'),
    dmTemplates: rule.dmTemplates.join('\n'),
    shortLinkId: rule.shortLinkId ?? '',
    cooldownMinutes: String(rule.cooldownMinutes),
    isActive: rule.isActive,
  }
}

function lines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

const POST_RESOLVE_FALLBACK =
  'Não consegui identificar o post por esse link. Use um link de post do Instagram ou selecione um post recente.'

const MATCHED_BY_LABELS: Record<string, string> = {
  id: 'ID informado',
  permalink: 'link do post',
  shortcode: 'shortcode do link',
  url: 'link do Facebook',
}

function isPurePostIdInput(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed || /^https?:\/\//i.test(trimmed) || /\s/.test(trimmed)) return false
  return /^(?=.*\d)[A-Za-z0-9_-]{3,120}$/.test(trimmed)
}

function postOptionLabel(post: SocialPostOption): string {
  const caption = (post.caption ?? '').replace(/\s+/g, ' ').trim()
  const shortCaption = caption.length > 70 ? `${caption.slice(0, 70)}…` : caption || '(sem legenda)'
  const date = post.timestamp ? formatDate(post.timestamp) : 'sem data'
  const type = post.mediaType ? ` · ${post.mediaType}` : ''
  return `${shortCaption} — ${date}${type}`
}

export function Automations() {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [form, setForm] = useState<AutomationForm | null>(null)
  const [formError, setFormError] = useState('')
  const [deleting, setDeleting] = useState<AutomationRule | null>(null)
  const [postResolveError, setPostResolveError] = useState('')
  const [postResolved, setPostResolved] = useState<ResolvedSocialPost | null>(null)
  const [resolvingPost, setResolvingPost] = useState(false)

  const rulesQuery = useQuery({ queryKey: ['automations'], queryFn: api.automations.list })
  const accountsQuery = useQuery({ queryKey: ['social-accounts'], queryFn: api.socialAccounts.list })
  const linksQuery = useQuery({ queryKey: ['links'], queryFn: api.links.list })

  const rules = rulesQuery.data ?? []
  const accounts = accountsQuery.data ?? []
  const links = linksQuery.data ?? []

  const accountMap = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts])
  const linkMap = useMemo(() => new Map(links.map((link) => [link.id, link])), [links])

  const selectedAccountId = form?.socialAccountId ?? ''
  const postsQuery = useQuery({
    queryKey: ['social-account-posts', selectedAccountId],
    queryFn: () => api.socialAccounts.posts(selectedAccountId, 25),
    enabled: Boolean(form && selectedAccountId),
    staleTime: 60_000,
    retry: false,
  })
  const recentPosts = postsQuery.data?.posts ?? []

  function resetPostState() {
    setPostResolveError('')
    setPostResolved(null)
    setResolvingPost(false)
  }

  async function resolvePostFromInput(input: { accountId: string; value: string }): Promise<string | null> {
    const raw = input.value.trim()
    if (!raw) {
      setPostResolveError('')
      setPostResolved(null)
      return null
    }
    if (!input.accountId) {
      setPostResolveError('Selecione uma conta conectada antes de resolver o link do post.')
      return null
    }
    if (isPurePostIdInput(raw)) {
      setPostResolveError('')
      setPostResolved({ postId: raw, matchedBy: 'id' })
      setForm((prev) => (prev && prev.postInput.trim() === raw ? { ...prev, postExternalId: raw } : prev))
      return raw
    }
    if (!/^https?:\/\//i.test(raw)) {
      setPostResolveError(POST_RESOLVE_FALLBACK)
      setPostResolved(null)
      setForm((prev) => (prev && prev.postInput.trim() === raw ? { ...prev, postExternalId: '' } : prev))
      return null
    }
    setResolvingPost(true)
    setPostResolveError('')
    try {
      const resolved = await api.socialAccounts.resolvePost(input.accountId, raw)
      setPostResolved(resolved)
      setForm((prev) =>
        prev && prev.postInput.trim() === raw ? { ...prev, postExternalId: resolved.postId } : prev,
      )
      return resolved.postId
    } catch {
      setPostResolved(null)
      setPostResolveError(POST_RESOLVE_FALLBACK)
      setForm((prev) => (prev && prev.postInput.trim() === raw ? { ...prev, postExternalId: '' } : prev))
      return null
    } finally {
      setResolvingPost(false)
    }
  }

  function handlePostInputChange(value: string) {
    setForm((prev) => (prev ? { ...prev, postInput: value, postExternalId: '' } : prev))
    setPostResolveError('')
    setPostResolved(null)
  }

  function handlePostInputBlur() {
    if (!form) return
    const raw = form.postInput.trim()
    if (!raw || form.postExternalId) return
    if (isPurePostIdInput(raw)) {
      setForm({ ...form, postExternalId: raw })
      setPostResolved({ postId: raw, matchedBy: 'id' })
      setPostResolveError('')
      return
    }
    if (/^https?:\/\//i.test(raw)) {
      void resolvePostFromInput({ accountId: form.socialAccountId, value: raw })
    }
  }

  function selectRecentPost(postId: string) {
    if (!form) return
    const post = recentPosts.find((item) => item.id === postId)
    if (!post) return
    setForm({ ...form, postExternalId: post.id, postInput: post.permalink || post.id })
    setPostResolved({
      postId: post.id,
      matchedBy: 'permalink',
      permalink: post.permalink,
      caption: post.caption,
      mediaType: post.mediaType,
      timestamp: post.timestamp,
    })
    setPostResolveError('')
  }

  useEffect(() => {
    if (searchParams.get('nova') === '1' && !form) {
      resetPostState()
      setForm({ ...EMPTY_FORM, socialAccountId: accounts[0]?.id ?? '' })
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams, form, accounts])

  const save = useMutation({
    mutationFn: async (data: AutomationForm) => {
      const payload: AutomationInput = {
        name: data.name.trim(),
        socialAccountId: data.socialAccountId,
        postExternalId: data.postExternalId.trim() || null,
        triggerType: data.triggerType,
        keywords: data.keywords
          .split(',')
          .map((keyword) => keyword.trim())
          .filter(Boolean),
        actionChannel: data.actionChannel,
        publicTemplates: lines(data.publicTemplates),
        dmTemplates: lines(data.dmTemplates),
        shortLinkId: data.shortLinkId || null,
        cooldownMinutes: Number(data.cooldownMinutes) || 0,
        isActive: data.isActive,
      }
      if (data.id) return api.automations.update(data.id, payload)
      return api.automations.create(payload)
    },
    onSuccess: () => {
      toast.success(form?.id ? 'Automação atualizada.' : 'Automação criada.')
      setForm(null)
      setFormError('')
      void queryClient.invalidateQueries({ queryKey: ['automations'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error: Error) => setFormError(error.message),
  })

  const toggle = useMutation({
    mutationFn: (input: { id: string; isActive: boolean }) => api.automations.toggle(input.id, input.isActive),
    onSuccess: (updated) => {
      toast.success(updated.isActive ? 'Automação ativada.' : 'Automação pausada.')
      void queryClient.invalidateQueries({ queryKey: ['automations'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.automations.remove(id),
    onSuccess: () => {
      toast.success('Automação removida.')
      setDeleting(null)
      void queryClient.invalidateQueries({ queryKey: ['automations'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!form) return
    if (form.name.trim().length < 2) {
      setFormError('Informe um nome para a automação.')
      return
    }
    if (!form.socialAccountId) {
      setFormError('Selecione uma conta social conectada.')
      return
    }
    if (form.triggerType === 'COMMENT_KEYWORD' && lines(form.keywords.replaceAll(',', '\n')).length === 0) {
      setFormError('Informe pelo menos uma palavra-chave separada por vírgula.')
      return
    }
    if ((form.actionChannel === 'PUBLIC_REPLY' || form.actionChannel === 'BOTH') && lines(form.publicTemplates).length === 0) {
      setFormError('Adicione pelo menos uma resposta pública (uma por linha).')
      return
    }
    if ((form.actionChannel === 'DIRECT_MESSAGE' || form.actionChannel === 'BOTH') && lines(form.dmTemplates).length === 0) {
      setFormError('Adicione pelo menos uma mensagem direta (uma por linha).')
      return
    }
    const cooldown = Number(form.cooldownMinutes)
    if (!form.cooldownMinutes.trim() || !Number.isFinite(cooldown) || cooldown < 0 || cooldown > 43200) {
      setFormError('Cooldown inválido. Informe de 0 a 43.200 minutos (30 dias).')
      return
    }
    setFormError('')
    let postExternalId = form.postExternalId.trim()
    const postInput = form.postInput.trim()
    if (!postInput) {
      postExternalId = ''
    } else if (!postExternalId) {
      if (isPurePostIdInput(postInput)) {
        postExternalId = postInput
      } else {
        const resolvedId = await resolvePostFromInput({
          accountId: form.socialAccountId,
          value: postInput,
        })
        if (!resolvedId) {
          setFormError(POST_RESOLVE_FALLBACK)
          return
        }
        postExternalId = resolvedId
      }
    }
    const payloadForm: AutomationForm = { ...form, postExternalId, postInput }
    setForm(payloadForm)
    save.mutate(payloadForm)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Automações"
        description="Quando alguém comentar, o Comentou responde em público e envia a DM com spintax e link rastreado."
        actions={
          <Button
            onClick={() => {
              setFormError('')
              resetPostState()
              setForm({ ...EMPTY_FORM, socialAccountId: accounts[0]?.id ?? '' })
            }}
          >
            <Plus size={15} /> Nova automação
          </Button>
        }
      />

      {accounts.length === 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Você ainda não conectou nenhuma conta. Conecte na aba <strong>Contas conectadas</strong> antes de ativar uma automação.
        </div>
      ) : null}

      {rulesQuery.isError ? (
        <LoadError
          title="Não foi possível carregar suas automações"
          description="Verifique sua conexão e tente novamente para ver e editar as automações."
          onRetry={() => void rulesQuery.refetch()}
          retrying={rulesQuery.isFetching}
        />
      ) : rulesQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : rules.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Bot size={22} />}
            title="Nenhuma automação criada"
            description="Crie sua primeira automação: escolha uma conta, a palavra-chave do comentário e o que enviar na DM."
            action={
              <Button
                onClick={() => {
                  setFormError('')
                  resetPostState()
                  setForm({ ...EMPTY_FORM, socialAccountId: accounts[0]?.id ?? '' })
                }}
              >
                <Plus size={15} /> Criar automação
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {rules.map((rule) => {
            const account = accountMap.get(rule.socialAccountId)
            const link = rule.shortLinkId ? linkMap.get(rule.shortLinkId) : null
            return (
              <Card key={rule.id} className="flex flex-col p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-base font-semibold">{rule.name}</p>
                      <Badge tone={rule.isActive ? 'success' : 'neutral'}>
                        {rule.isActive ? 'Ativa' : 'Pausada'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-ink-500">
                      {account ? `${PLATFORM_LABELS[account.platform]} @${account.username}` : 'Conta removida'}
                      {rule.postExternalId ? ` · post ${rule.postExternalId}` : ' · todos os posts'}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => toggle.mutate({ id: rule.id, isActive: !rule.isActive })}
                      disabled={toggle.isPending}
                      aria-label={rule.isActive ? 'Pausar automação' : 'Ativar automação'}
                      title={rule.isActive ? 'Pausar' : 'Ativar'}
                    >
                      {rule.isActive ? <PowerOff size={15} className="text-amber-600" /> : <Power size={15} className="text-emerald-600" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setFormError('')
                        resetPostState()
                        setForm(toForm(rule))
                      }}
                      aria-label="Editar automação"
                    >
                      <Pencil size={15} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleting(rule)} aria-label="Remover automação">
                      <Trash2 size={15} className="text-red-500" />
                    </Button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge tone="brand">
                    <Zap size={11} /> {TRIGGER_LABELS[rule.triggerType]}
                  </Badge>
                  <Badge tone="info">{CHANNEL_LABELS[rule.actionChannel]}</Badge>
                  <Badge tone="neutral">Cooldown {rule.cooldownMinutes} min</Badge>
                </div>

                {rule.triggerType === 'COMMENT_KEYWORD' && rule.keywords.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {rule.keywords.map((keyword) => (
                      <span key={keyword} className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-800">
                        #{keyword}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="mt-3 grid flex-1 gap-2 text-xs">
                  {rule.publicTemplates[0] ? (
                    <div className="rounded-lg bg-canvas p-2.5">
                      <p className="flex items-center gap-1 font-semibold text-ink-700">
                        <MessageSquareText size={12} /> Resposta pública
                      </p>
                      <p className="mt-1 line-clamp-2 text-ink-600">{rule.publicTemplates[0]}</p>
                    </div>
                  ) : null}
                  {rule.dmTemplates[0] ? (
                    <div className="rounded-lg bg-canvas p-2.5">
                      <p className="font-semibold text-ink-700">DM</p>
                      <p className="mt-1 line-clamp-2 text-ink-600">{rule.dmTemplates[0]}</p>
                    </div>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink-300/50 pt-2.5 text-[11px] text-ink-500">
                  <span>
                    {rule.publicTemplates.length + rule.dmTemplates.length} variação(ões) ·{' '}
                    {link ? `Link: /r/${link.slug}` : 'Sem link curto'}
                  </span>
                  <span>Criada em {formatDateTime(rule.createdAt)}</span>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        open={Boolean(form)}
        onClose={() => {
          setForm(null)
          setFormError('')
          resetPostState()
        }}
        title={form?.id ? 'Editar automação' : 'Nova automação'}
        description="Use {Oi|Olá} para spintax e {{nome}}, {{username}} ou {{link}} como variáveis."
        width="max-w-2xl"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setForm(null)
                setFormError('')
                resetPostState()
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="automation-form" disabled={save.isPending}>
              {save.isPending ? 'Salvando…' : 'Salvar automação'}
            </Button>
          </>
        }
      >
        {form ? (
          <form id="automation-form" onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome da automação" htmlFor="automation-name">
                <Input
                  id="automation-name"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Ex.: Quero o ebook"
                  maxLength={80}
                />
              </Field>
              <Field label="Conta conectada" htmlFor="automation-account">
                <Select
                  id="automation-account"
                  value={form.socialAccountId}
                  onChange={(event) => {
                    resetPostState()
                    setForm({
                      ...form,
                      socialAccountId: event.target.value,
                      postInput: '',
                      postExternalId: '',
                    })
                  }}
                >
                  <option value="">Selecione…</option>
                  {accounts
                    .filter((account) => account.platform !== 'TIKTOK')
                    .map((account) => (
                      <option key={account.id} value={account.id}>
                        {PLATFORM_LABELS[account.platform]} @{account.username}
                      </option>
                    ))}
                </Select>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Gatilho" htmlFor="automation-trigger">
                <Select
                  id="automation-trigger"
                  value={form.triggerType}
                  onChange={(event) => setForm({ ...form, triggerType: event.target.value as TriggerType })}
                >
                  {TRIGGER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="O que fazer" htmlFor="automation-channel">
                <Select
                  id="automation-channel"
                  value={form.actionChannel}
                  onChange={(event) => setForm({ ...form, actionChannel: event.target.value as ActionChannel })}
                >
                  {Object.entries(CHANNEL_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            {form.triggerType === 'COMMENT_KEYWORD' ? (
              <Field
                label="Palavras-chave"
                htmlFor="automation-keywords"
                hint="Separe por vírgula. O comentário precisa conter ao menos uma delas (sem diferenciar maiúsculas)."
              >
                <Input
                  id="automation-keywords"
                  value={form.keywords}
                  onChange={(event) => setForm({ ...form, keywords: event.target.value })}
                  placeholder="ebook, link, quero"
                />
              </Field>
            ) : null}

            <div className="space-y-3 rounded-lg border border-ink-300/60 bg-canvas p-3">
              <Field
                label="Selecionar dos últimos posts"
                htmlFor="automation-post-pick"
                hint="Escolha um post recente da conta ou cole o link/ID do post abaixo."
              >
                <Select
                  id="automation-post-pick"
                  value={
                    recentPosts.some((post) => post.id === form.postExternalId) ? form.postExternalId : ''
                  }
                  onChange={(event) => selectRecentPost(event.target.value)}
                  disabled={
                    !form.socialAccountId ||
                    postsQuery.isLoading ||
                    postsQuery.isError ||
                    recentPosts.length === 0
                  }
                >
                  <option value="">
                    {!form.socialAccountId
                      ? 'Selecione uma conta primeiro'
                      : postsQuery.isLoading
                        ? 'Carregando posts recentes…'
                        : postsQuery.isError
                          ? 'Não foi possível carregar os posts'
                          : recentPosts.length === 0
                            ? 'Nenhum post recente encontrado'
                            : 'Selecione um post recente…'}
                  </option>
                  {recentPosts.map((post) => (
                    <option key={post.id} value={post.id}>
                      {postOptionLabel(post)}
                    </option>
                  ))}
                </Select>
              </Field>
              {postsQuery.isError ? (
                <p className="flex flex-wrap items-center gap-2 text-xs text-amber-800">
                  Não foi possível carregar os últimos posts desta conta. Você ainda pode colar o link ou
                  informar o ID do post abaixo.
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => void postsQuery.refetch()}
                    disabled={postsQuery.isFetching}
                  >
                    Tentar novamente
                  </Button>
                </p>
              ) : null}

              <Field
                label="Post específico (opcional)"
                htmlFor="automation-post"
                hint={
                  form.id && form.postExternalId && form.postInput.trim() === form.postExternalId
                    ? `ID atual: ${form.postExternalId}. Substitua por um link completo ou selecione um post recente para trocar.`
                    : 'Deixe vazio para valer em todos os posts. Cole o link completo do post do Instagram/Facebook (ou informe o ID) e clique em “Usar este link”.'
                }
              >
                <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                  <Input
                    id="automation-post"
                    value={form.postInput}
                    onChange={(event) => handlePostInputChange(event.target.value)}
                    onBlur={handlePostInputBlur}
                    placeholder="https://www.instagram.com/p/... ou ID do post"
                    disabled={resolvingPost}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                    onClick={() =>
                      void resolvePostFromInput({
                        accountId: form.socialAccountId,
                        value: form.postInput,
                      })
                    }
                    disabled={resolvingPost || !form.postInput.trim() || !form.socialAccountId}
                  >
                    {resolvingPost ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <Link2 size={14} />
                    )}{' '}
                    {resolvingPost ? 'Identificando…' : 'Usar este link'}
                  </Button>
                </div>
              </Field>

              {postResolveError ? (
                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                  {postResolveError}
                </p>
              ) : null}

              {postResolved ? (
                <div className="rounded-lg border border-ink-300/60 bg-surface p-3 text-xs">
                  <p className="font-semibold text-ink-800">Post identificado</p>
                  <p className="mt-1 break-all text-ink-600">
                    ID: <code className="rounded bg-canvas px-1">{postResolved.postId}</code> ·{' '}
                    {MATCHED_BY_LABELS[postResolved.matchedBy] ?? postResolved.matchedBy}
                  </p>
                  {postResolved.permalink ? (
                    <a
                      href={postResolved.permalink}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 block break-all text-brand-700 underline"
                    >
                      {postResolved.permalink}
                    </a>
                  ) : null}
                  {postResolved.caption ? (
                    <p className="mt-1 line-clamp-2 text-ink-600">{postResolved.caption}</p>
                  ) : null}
                  {postResolved.mediaType || postResolved.timestamp ? (
                    <p className="mt-1 text-ink-500">
                      {[
                        postResolved.mediaType,
                        postResolved.timestamp ? formatDateTime(postResolved.timestamp) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  ) : null}
                </div>
              ) : form.id && form.postExternalId && form.postInput.trim() === form.postExternalId ? (
                <p className="text-xs text-ink-500">
                  ID atual: <code className="rounded bg-surface px-1">{form.postExternalId}</code>
                </p>
              ) : null}
            </div>

            {form.actionChannel === 'PUBLIC_REPLY' || form.actionChannel === 'BOTH' ? (
              <Field
                label="Respostas públicas"
                htmlFor="automation-public"
                hint="Uma mensagem por linha (até 10). Ex.: {Oi|Olá}, {{nome}}! Te mandei no direct 💌"
              >
                <Textarea
                  id="automation-public"
                  rows={3}
                  value={form.publicTemplates}
                  onChange={(event) => setForm({ ...form, publicTemplates: event.target.value })}
                  placeholder="Te mandei no direct!"
                />
              </Field>
            ) : null}

            {form.actionChannel === 'DIRECT_MESSAGE' || form.actionChannel === 'BOTH' ? (
              <Field
                label="Mensagens diretas (DM)"
                htmlFor="automation-dm"
                hint="Uma por linha. Use {{link}} para inserir o link curto escolhido abaixo."
              >
                <Textarea
                  id="automation-dm"
                  rows={4}
                  value={form.dmTemplates}
                  onChange={(event) => setForm({ ...form, dmTemplates: event.target.value })}
                  placeholder="Oi {{nome}}! Aqui está o link: {{link}}"
                />
              </Field>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Link curto para a DM" htmlFor="automation-link">
                <Select
                  id="automation-link"
                  value={form.shortLinkId}
                  onChange={(event) => setForm({ ...form, shortLinkId: event.target.value })}
                >
                  <option value="">Nenhum</option>
                  {links.map((link) => (
                    <option key={link.id} value={link.id}>
                      {link.title || '/r/' + link.slug} → {link.targetUrl}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Cooldown (minutos)"
                htmlFor="automation-cooldown"
                hint="Evita responder a mesma pessoa várias vezes na janela."
              >
                <Input
                  id="automation-cooldown"
                  type="number"
                  min={0}
                  max={43200}
                  value={form.cooldownMinutes}
                  onChange={(event) => setForm({ ...form, cooldownMinutes: event.target.value })}
                />
              </Field>
            </div>

            <label className="flex items-center gap-2 text-sm text-ink-700">
              <Switch
                checked={form.isActive}
                onChange={(checked) => setForm({ ...form, isActive: checked })}
                label="Automação ativa"
              />
              Automação ativa
            </label>

            {formError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p> : null}
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remover automação"
        description={deleting?.name}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => deleting && remove.mutate(deleting.id)} disabled={remove.isPending}>
              {remove.isPending ? 'Removendo…' : 'Remover'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Novos comentários desta automação deixam de ser respondidos. O histórico de atividade é preservado.
        </p>
      </Modal>
    </div>
  )
}
