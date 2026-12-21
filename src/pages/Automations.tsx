import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import {
  Bot,
  Copy,
  Link2,
  MessageSquareText,
  Pencil,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { PLATFORM_LABELS } from '@/lib/catalog'
import { renderPreviewTemplate } from '@/lib/spintax'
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

interface AutomationPreset {
  id: string
  label: string
  description: string
  name: string
  triggerType: TriggerType
  keywords: string
  actionChannel: ActionChannel
  publicTemplates: string
  dmTemplates: string
  cooldownMinutes: string
}

/**
 * Modelos prontos inspirados nas automações mais usadas por criadores e
 * infoprodutores. Preenchem os textos na hora; o usuário ajusta como quiser.
 */
const PRESETS: AutomationPreset[] = [
  {
    id: 'link',
    label: 'Link na DM',
    description: 'Resposta pública + link curto',
    name: 'Comentou a palavra → link na DM',
    triggerType: 'COMMENT_KEYWORD',
    keywords: 'link, quero, eu quero',
    actionChannel: 'BOTH',
    publicTemplates: 'Já te mandei no direct! 💌',
    dmTemplates: '{Oi|Olá}, {{nome}}! Aqui está o link que prometi: {{link}}',
    cooldownMinutes: '2',
  },
  {
    id: 'material',
    label: 'Material / ebook',
    description: 'Entrega de guia, aula ou arquivo',
    name: 'Quero o material',
    triggerType: 'COMMENT_KEYWORD',
    keywords: 'material, ebook, baixar, quero',
    actionChannel: 'BOTH',
    publicTemplates: 'Te enviei o material no direct 📩',
    dmTemplates:
      '{Oi|Olá}, {{nome}}! Aqui está o material completo que prometi: {{link}}\nSe precisar de mais alguma coisa, é só responder por aqui.',
    cooldownMinutes: '10',
  },
  {
    id: 'cupom',
    label: 'Cupom / oferta',
    description: 'Desconto ou condição especial',
    name: 'Quero o cupom / oferta',
    triggerType: 'COMMENT_KEYWORD',
    keywords: 'cupom, desconto, preço, valor',
    actionChannel: 'BOTH',
    publicTemplates: 'Te mandei os detalhes no direct ✨',
    dmTemplates:
      '{Oi|Olá}, {{nome}}! Aqui está o cupom/oferta que comentei: {{link}}\nCorre que é por tempo limitado!',
    cooldownMinutes: '5',
  },
  {
    id: 'atendimento',
    label: 'Orçamento / atendimento',
    description: 'Responde qualquer comentário e chama no direct',
    name: 'Comentou → atendimento no direct',
    triggerType: 'COMMENT_ANY',
    keywords: '',
    actionChannel: 'BOTH',
    publicTemplates: 'Te chamei no direct para te atender melhor 💬',
    dmTemplates:
      '{Oi|Olá}, {{nome}}! Vi seu comentário e vou te ajudar por aqui. Pode me contar o que você precisa?',
    cooldownMinutes: '30',
  },
  {
    id: 'aula',
    label: 'Aula / evento ao vivo',
    description: 'Inscrição para aula, live ou workshop',
    name: 'Inscrição na aula ao vivo',
    triggerType: 'COMMENT_KEYWORD',
    keywords: 'aula, live, inscrição, participar',
    actionChannel: 'BOTH',
    publicTemplates: 'Te mandei o link da aula no direct 🎬',
    dmTemplates:
      '{Oi|Olá}, {{nome}}! Aqui está o link para se inscrever na aula ao vivo: {{link}}\nTe vejo lá!',
    cooldownMinutes: '5',
  },
]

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

  // Prévia da conversa no modal: resolve spintax e variáveis com dados de exemplo.
  const preview = useMemo(() => {
    if (!form) return null
    const link = form.shortLinkId ? linkMap.get(form.shortLinkId) : null
    const vars = { nome: 'maria', username: 'maria', link: link?.shortUrl }
    const publicLine = lines(form.publicTemplates)[0] ?? ''
    const dmLine = lines(form.dmTemplates)[0] ?? ''
    const keyword =
      form.triggerType === 'COMMENT_KEYWORD'
        ? form.keywords.split(',')[0]?.trim() || 'quero'
        : 'quero'
    return {
      keyword,
      publicText: publicLine ? renderPreviewTemplate(publicLine, vars) : '',
      dmText: dmLine ? renderPreviewTemplate(dmLine, vars) : '',
      linkUrl: link?.shortUrl ?? null,
      dmUsesLink: dmLine.includes('{{link}}') || dmLine.includes('{{ link }}'),
    }
  }, [form, linkMap])

  const wantsPublic = form?.actionChannel === 'PUBLIC_REPLY' || form?.actionChannel === 'BOTH'
  const wantsDm = form?.actionChannel === 'DIRECT_MESSAGE' || form?.actionChannel === 'BOTH'

  function applyPreset(preset: AutomationPreset) {
    setFormError('')
    setForm((prev) =>
      prev
        ? {
            ...prev,
            name: prev.name.trim() ? prev.name : preset.name,
            triggerType: preset.triggerType,
            keywords: preset.keywords,
            actionChannel: preset.actionChannel,
            publicTemplates: preset.publicTemplates,
            dmTemplates: preset.dmTemplates,
            cooldownMinutes: preset.cooldownMinutes,
          }
        : prev,
    )
  }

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

  const duplicate = useMutation({
    mutationFn: (id: string) => api.automations.duplicate(id),
    onSuccess: (created) => {
      toast.success('Automação duplicada como pausada. Revise o texto e ative quando quiser.')
      void queryClient.invalidateQueries({ queryKey: ['automations'] })
      setFormError('')
      resetPostState()
      setForm(toForm(created))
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
                      title="Editar"
                    >
                      <Pencil size={15} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => duplicate.mutate(rule.id)}
                      disabled={duplicate.isPending}
                      aria-label="Duplicar automação"
                      title="Duplicar (cria uma cópia pausada)"
                    >
                      <Copy size={15} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleting(rule)} aria-label="Remover automação" title="Remover">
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
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-800">
                  <Sparkles size={13} className="text-brand-600" /> Modelos prontos
                </p>
                <span className="text-[11px] text-ink-500">toque para preencher e ajuste como quiser</span>
              </div>
              <div className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-2 sm:flex-wrap sm:overflow-visible">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="w-44 shrink-0 rounded-xl border border-ink-300/70 bg-canvas px-3 py-2.5 text-left transition-colors hover:border-brand-400 hover:bg-brand-50/60 sm:w-auto sm:min-w-[150px]"
                  >
                    <span className="block text-xs font-semibold text-ink-900">{preset.label}</span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-ink-500">{preset.description}</span>
                  </button>
                ))}
              </div>
            </div>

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

            {/* Prévia da conversa (comentário + DM) */}
            <div className="rounded-xl border border-ink-300/60 bg-canvas p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-800">
                  <Sparkles size={13} className="text-brand-600" /> Prévia da conversa
                </p>
                <span className="text-[11px] text-ink-500">exemplo com @maria</span>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-ink-300/50 bg-surface p-3">
                  <p className="text-[11px] font-medium text-ink-500">Comentário no post</p>
                  <div className="mt-2 flex items-start gap-2">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800">
                      M
                    </span>
                    <div className="min-w-0 rounded-2xl rounded-tl-md bg-canvas px-3 py-2 text-xs">
                      <p className="font-semibold text-ink-800">maria</p>
                      <p className="mt-0.5 whitespace-pre-line break-words text-ink-700">{preview?.keyword || 'quero'}</p>
                    </div>
                  </div>
                  {wantsPublic ? (
                    preview?.publicText ? (
                      <div className="ml-9 mt-2 flex items-start gap-2">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink-900 text-[11px] font-semibold text-white">
                          C
                        </span>
                        <div className="min-w-0 rounded-2xl rounded-tl-md bg-brand-50 px-3 py-2 text-xs">
                          <p className="font-semibold text-brand-900">
                            sua_conta <span className="font-normal text-brand-700">· Autor</span>
                          </p>
                          <p className="mt-0.5 whitespace-pre-line break-words text-brand-900/80">
                            {preview.publicText}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="ml-9 mt-2 text-[11px] text-ink-500">
                        Escreva uma resposta pública acima para ver a prévia.
                      </p>
                    )
                  ) : null}
                </div>

                <div className="rounded-xl border border-ink-300/50 bg-surface p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-500">
                    <Send size={12} /> Mensagem no direct
                  </p>
                  {wantsDm ? (
                    preview?.dmText ? (
                      <div className="mt-2 flex items-end gap-2">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
                          C
                        </span>
                        <div className="min-w-0 max-w-[85%] rounded-2xl rounded-bl-md bg-brand-600 px-3 py-2 text-xs text-white">
                          <p className="whitespace-pre-line break-words">{preview.dmText}</p>
                          {preview.dmUsesLink ? (
                            <p className="mt-2 inline-flex max-w-full items-center gap-1 truncate rounded-full bg-white/15 px-2 py-1 text-[10px] font-medium text-white">
                              <Link2 size={10} className="shrink-0" />
                              <span className="truncate">
                                {preview.linkUrl ?? 'selecione um link curto abaixo'}
                              </span>
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] text-ink-500">
                        Escreva uma mensagem direta acima para ver a prévia.
                      </p>
                    )
                  ) : (
                    <p className="mt-2 text-[11px] text-ink-500">
                      Este canal não envia DM. Escolha “Só DM” ou “Resposta pública + DM” para incluir.
                    </p>
                  )}
                  {form.shortLinkId && form.dmTemplates.includes('{{link}}') ? (
                    <p className="mt-3 text-[10px] leading-relaxed text-ink-500">
                      O envio real substitui {'{{link}}'} pelo link curto selecionado e conta os cliques.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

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
