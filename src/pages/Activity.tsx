import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity as ActivityIcon, ChevronDown, ChevronUp, Download, MessageCircle, Send } from 'lucide-react'
import { api } from '@/lib/api'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import {
  INTERACTION_STATUS_LABELS,
  INTERACTION_STATUS_TONES,
  PLATFORM_LABELS,
} from '@/lib/catalog'
import { formatDateTime } from '@/lib/format'
import type { InteractionLog, InteractionStatus } from '@/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadError,
  PageHeader,
  Select,
  Skeleton,
} from '@/components/ui'

const PAGE_SIZE = 25

const STATUS_OPTIONS: Array<{ value: '' | InteractionStatus; label: string }> = [
  { value: '', label: 'Todos os status' },
  { value: 'SENT', label: INTERACTION_STATUS_LABELS.SENT },
  { value: 'SKIPPED_COOLDOWN', label: INTERACTION_STATUS_LABELS.SKIPPED_COOLDOWN },
  { value: 'SKIPPED_QUOTA', label: INTERACTION_STATUS_LABELS.SKIPPED_QUOTA },
  { value: 'FAILED', label: INTERACTION_STATUS_LABELS.FAILED },
]

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  // Neutraliza fórmulas (=, +, -, @, tab, CR) em conteúdos vindos de terceiros.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""').replaceAll('\n', ' ')}"`
}

export function ActivityPage() {
  const { data: access } = usePlanAccess()
  const [status, setStatus] = useState<'' | InteractionStatus>('')
  const [automationId, setAutomationId] = useState('')
  const [socialAccountId, setSocialAccountId] = useState('')
  const [platform, setPlatform] = useState('')
  const [offset, setOffset] = useState(0)
  const [expanded, setExpanded] = useState<string | null>(null)

  const automationsQuery = useQuery({ queryKey: ['automations'], queryFn: api.automations.list })
  const accountsQuery = useQuery({ queryKey: ['social-accounts'], queryFn: api.socialAccounts.list })

  const activityQuery = useQuery({
    queryKey: ['activity', { status, automationId, socialAccountId, platform, offset }],
    queryFn: () =>
      api.activity.list({
        status: status || undefined,
        automationId: automationId || undefined,
        socialAccountId: socialAccountId || undefined,
        platform: platform || undefined,
        limit: PAGE_SIZE,
        offset,
      }),
  })

  const data = activityQuery.data
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const canExport = access?.canExport === true && access?.resources.exportData === true

  function exportCsv() {
    if (!canExport) return
    const header = [
      'data',
      'status',
      'automacao',
      'conta',
      'plataforma',
      'comentario',
      'resposta_publica',
      'dm',
      'erro',
    ]
    const rows = items.map((item) =>
      [
        item.createdAt,
        item.status,
        item.automationName ?? '',
        item.accountLabel ?? '',
        item.platform,
        item.commentText ?? '',
        item.replySent ?? '',
        item.dmSent ?? '',
        item.error ?? '',
      ]
        .map(csvCell)
        .join(','),
    )
    const csv = '\ufeff' + [header.join(','), ...rows].join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `comentou-atividade-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  function updateFilter(setter: (value: string) => void, value: string) {
    setter(value)
    setOffset(0)
    setExpanded(null)
  }

  const from = total === 0 ? 0 : offset + 1
  const to = Math.min(offset + PAGE_SIZE, total)

  return (
    <div className="space-y-5">
      <PageHeader
        title="Atividade"
        description="Histórico de comentários processados pela fila FIFO: respostas enviadas, DMs, cooldowns, cota e falhas."
        actions={
          canExport ? (
            <Button variant="secondary" onClick={exportCsv} disabled={items.length === 0}>
              <Download size={15} /> Exportar página CSV
            </Button>
          ) : null
        }
      />

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            aria-label="Filtrar por status"
            value={status}
            onChange={(event) => updateFilter((value) => setStatus(value as '' | InteractionStatus), event.target.value)}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filtrar por automação"
            value={automationId}
            onChange={(event) => updateFilter(setAutomationId, event.target.value)}
          >
            <option value="">Todas as automações</option>
            {(automationsQuery.data ?? []).map((automation) => (
              <option key={automation.id} value={automation.id}>
                {automation.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filtrar por conta"
            value={socialAccountId}
            onChange={(event) => updateFilter(setSocialAccountId, event.target.value)}
          >
            <option value="">Todas as contas</option>
            {(accountsQuery.data ?? []).map((account) => (
              <option key={account.id} value={account.id}>
                {PLATFORM_LABELS[account.platform]} @{account.username}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filtrar por plataforma"
            value={platform}
            onChange={(event) => updateFilter(setPlatform, event.target.value)}
          >
            <option value="">Todas as plataformas</option>
            <option value="INSTAGRAM">Instagram</option>
            <option value="FACEBOOK">Facebook</option>
            <option value="TIKTOK">TikTok</option>
          </Select>
        </div>
      </Card>

      {activityQuery.isError ? (
        <LoadError
          title="Não foi possível carregar a atividade"
          description="Verifique sua conexão e tente novamente para ver as interações processadas."
          onRetry={() => void activityQuery.refetch()}
          retrying={activityQuery.isFetching}
        />
      ) : activityQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<ActivityIcon size={22} />}
            title="Nenhuma atividade encontrada"
            description={
              status || automationId || socialAccountId || platform
                ? 'Tente ajustar os filtros para ver outros registros.'
                : 'Quando alguém comentar em um post com automação ativa, o processamento aparece aqui.'
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-ink-300/40">
            {items.map((log) => (
              <ActivityRow
                key={log.id}
                log={log}
                expanded={expanded === log.id}
                onToggle={() => setExpanded(expanded === log.id ? null : log.id)}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-300/50 px-4 py-3 text-xs text-ink-500">
            <span>
              Mostrando {from}–{to} de {total}
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={offset === 0}
                onClick={() => {
                  setOffset(Math.max(0, offset - PAGE_SIZE))
                  setExpanded(null)
                }}
              >
                Anterior
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => {
                  setOffset(offset + PAGE_SIZE)
                  setExpanded(null)
                }}
              >
                Próxima
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}

function ActivityRow({
  log,
  expanded,
  onToggle,
}: {
  log: InteractionLog
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <div className="px-4 py-3">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
          <MessageCircle size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={INTERACTION_STATUS_TONES[log.status]}>{INTERACTION_STATUS_LABELS[log.status]}</Badge>
            <span className="text-sm font-medium text-ink-800">{log.automationName ?? 'Automação'}</span>
            <span className="text-[11px] text-ink-400">
              {PLATFORM_LABELS[log.platform]}
              {log.accountLabel ? ` · ${log.accountLabel}` : ''}
            </span>
          </div>
          <p className="mt-1 text-sm text-ink-700">
            {log.commentText ? `“${log.commentText}”` : 'Sem texto do comentário'}
          </p>
          {log.replySent ? (
            <p className="mt-1 flex items-start gap-1 text-xs text-ink-500">
              <Send size={11} className="mt-0.5 shrink-0" /> Resposta: {log.replySent}
            </p>
          ) : null}
          {log.dmSent ? (
            <p className="mt-1 flex items-start gap-1 text-xs text-ink-500">
              <Send size={11} className="mt-0.5 shrink-0" /> DM: {log.dmSent}
            </p>
          ) : null}
          {log.error ? (
            <p className="mt-1 rounded-md bg-red-50 px-2 py-1 text-xs text-red-700">
              Não foi possível concluir o envio pela Meta. Se persistir, reconecte a conta em Contas conectadas.
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="whitespace-nowrap text-[11px] text-ink-400">{formatDateTime(log.createdAt)}</span>
          {log.rawContext ? (
            <Button variant="ghost" size="icon" onClick={onToggle} aria-label="Ver detalhes">
              {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </Button>
          ) : null}
        </div>
      </div>
      {expanded && log.rawContext ? (
        <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-canvas p-3 text-[11px] leading-relaxed text-ink-600">
          {JSON.stringify(log.rawContext, null, 2)}
        </pre>
      ) : null}
    </div>
  )
}
