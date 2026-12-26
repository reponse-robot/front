import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Instagram,
  Link2,
  MessageCircleHeart,
  MousePointerClick,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '@/lib/api'
import { useAuth } from '@/stores/auth'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import {
  INTERACTION_STATUS_LABELS,
  INTERACTION_STATUS_TONES,
  PLAN_RESOURCE_LABELS,
  formatQuota,
  planLabel,
  quotaStateFromPercent,
} from '@/lib/catalog'
import { formatDateTime, formatNumber, formatRelative } from '@/lib/format'
import { Badge, Button, Card, EmptyState, LoadError, PageHeader, Progress, Skeleton, StatCard } from '@/components/ui'

const chartGrid = 'var(--chart-grid)'
const chartTick = { fontSize: 11, fill: 'var(--chart-tick)' }

export function Dashboard() {
  const user = useAuth((state) => state.user)
  const {
    data: access,
    isError: accessError,
    isFetching: accessFetching,
    refetch: refetchAccess,
  } = usePlanAccess()

  const summaryQuery = useQuery({ queryKey: ['dashboard', 'summary'], queryFn: api.dashboard.summary })
  const canSeeAnalytics = access?.resources.analytics === true
  const analyticsQuery = useQuery({
    queryKey: ['dashboard', 'analytics', 30],
    queryFn: () => api.dashboard.analytics(30),
    enabled: canSeeAnalytics,
    retry: 0,
  })
  const activityQuery = useQuery({
    queryKey: ['activity', 'recent'],
    queryFn: () => api.activity.list({ limit: 8 }),
  })

  const summary = summaryQuery.data
  const analytics = analyticsQuery.data
  const recent = activityQuery.data?.items ?? []

  if (summaryQuery.isError && !summary) {
    return (
      <div className="space-y-5">
        <PageHeader title="Painel" description="Comentou, chegou na DM." />
        <LoadError
          title="Não foi possível carregar o painel"
          description="Verifique sua conexão e tente novamente para ver sua cota, respostas e cliques."
          onRetry={() => void summaryQuery.refetch()}
          retrying={summaryQuery.isFetching}
        />
      </div>
    )
  }

  if (summaryQuery.isLoading && !summary) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-20" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-72" />
      </div>
    )
  }

  const quotaPercent = summary?.quota.percent ?? 0
  const quotaState = quotaStateFromPercent(quotaPercent, summary?.quota.monthlyQuota ?? 0)
  const quotaTone =
    quotaState === 'exceeded' || quotaState === 'critical'
      ? 'danger'
      : quotaState === 'warning'
        ? 'warning'
        : 'brand'
  const hasAccounts = (summary?.counts.socialAccounts ?? 0) > 0
  const hasAutomations = (summary?.counts.automations ?? 0) > 0

  const onboarding = [
    {
      done: hasAccounts,
      title: 'Conecte sua conta do Instagram ou Facebook',
      text: 'Use um token oficial da Meta. O token fica criptografado no banco.',
      to: '/contas',
      cta: 'Conectar conta',
    },
    {
      done: hasAutomations,
      title: 'Crie sua primeira automação',
      text: 'Escolha a palavra-chave, a resposta pública e a mensagem da DM.',
      to: '/automacoes?nova=1',
      cta: 'Nova automação',
    },
    {
      done: (summary?.counts.shortLinks ?? 0) > 0,
      title: 'Crie um link curto rastreado',
      text: 'Coloque na DM para saber exatamente quantas pessoas clicaram.',
      to: '/links',
      cta: 'Criar link',
    },
  ]
  const showOnboarding = !hasAccounts || !hasAutomations

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Olá, ${user?.name?.split(' ')[0] ?? 'criador'}!`}
        description="Comentou, chegou na DM. Acompanhe cotas, respostas e cliques em tempo real."
        actions={
          <>
            <Link to="/automacoes?nova=1">
              <Button size="sm">
                <Bot size={15} /> Nova automação
              </Button>
            </Link>
            <Link to="/links">
              <Button variant="secondary" size="sm">
                <Link2 size={15} /> Novo link
              </Button>
            </Link>
          </>
        }
      />

      <Card className="overflow-hidden p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brand">
                <Sparkles size={11} /> Plano {summary?.plan.planName ?? planLabel(summary?.plan.plan ?? user?.plan)}
              </Badge>
              {summary?.plan.isAdmin ? <Badge tone="accent">Admin</Badge> : null}
              {summary?.plan.isGift ? (
                <Badge tone={summary.plan.expired ? 'warning' : 'accent'}>
                  {summary.plan.expired ? 'Gift vencido' : 'Gift (cortesia)'}
                </Badge>
              ) : null}
              {summary?.plan.expired && !summary.plan.isGift ? (
                <Badge tone="warning">Plano vencido</Badge>
              ) : null}
              {summary?.plan.expiresAt || summary?.plan.currentPeriodEnd ? (
                <span className="text-[11px] text-ink-500">
                  {summary?.plan.expired ? 'Venceu em' : summary?.plan.isGift ? 'Gift válido até' : 'Válido até'}{' '}
                  {formatDateTime(summary?.plan.expiresAt ?? summary?.plan.currentPeriodEnd)}
                </span>
              ) : null}
            </div>
            <p className="mt-2 font-display text-2xl font-semibold tabular-nums">
              {formatQuota(summary?.quota.used ?? 0)}{' '}
              <span className="text-base font-normal text-ink-500">/ {formatQuota(summary?.quota.monthlyQuota ?? 0)} execuções neste mês</span>
            </p>
            <p className="mt-1 text-xs text-ink-500">
              Período {summary?.quota.periodKey ?? '—'} · restam {formatQuota(summary?.quota.remaining ?? 0)} execuções antes do limite mensal.
            </p>
          </div>
          <div className="w-full max-w-sm">
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-ink-600">
              <span className="flex items-center gap-1.5">
                <Zap size={13} className="text-brand-600" /> Uso da cota mensal
              </span>
              <span className="tabular-nums">{quotaPercent}%</span>
            </div>
            <Progress value={quotaPercent} tone={quotaTone} className="h-2.5" markers />
            {quotaState === 'exceeded' ? (
              <p className="mt-2 text-[11px] font-medium text-red-700">
                Cota mensal atingida: novas execuções ficam pausadas até o próximo ciclo. Faça upgrade para continuar
                agora.
              </p>
            ) : quotaState === 'critical' ? (
              <p className="mt-2 text-[11px] font-medium text-red-700">
                Você já usou {quotaPercent}% da cota. Restam {formatQuota(summary?.quota.remaining ?? 0)} execuções —
                considere fazer upgrade para não perder comentários.
              </p>
            ) : quotaState === 'warning' ? (
              <p className="mt-2 text-[11px] text-amber-700">
                Você já usou {quotaPercent}% da cota. Considere fazer upgrade para não perder comentários.
              </p>
            ) : null}
            <Link to="/planos" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
              Comparar planos <ArrowRight size={12} />
            </Link>
          </div>
        </div>
      </Card>

      {showOnboarding ? (
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <MessageCircleHeart size={18} className="text-brand-600" />
            <h2 className="text-base font-semibold">Comece em 3 passos</h2>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {onboarding.map((step, index) => (
              <div
                key={step.title}
                className={
                  step.done
                    ? 'rounded-xl border border-emerald-200 bg-emerald-50/60 p-4'
                    : 'rounded-xl border border-ink-300/70 bg-canvas/60 p-4'
                }
              >
                <div className="flex items-center justify-between">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800">
                    {index + 1}
                  </span>
                  {step.done ? <CheckCircle2 size={18} className="text-emerald-600" /> : null}
                </div>
                <p className="mt-2 text-sm font-semibold text-ink-900">{step.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-500">{step.text}</p>
                {!step.done ? (
                  <Link to={step.to} className="mt-3 inline-block">
                    <Button size="sm" variant="secondary">
                      {step.cta} <ArrowRight size={13} />
                    </Button>
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Respostas enviadas"
          value={formatNumber(summary?.interactions.month ?? 0)}
          hint={`${formatNumber(summary?.interactions.week ?? 0)} nesta semana · ${formatNumber(summary?.interactions.today ?? 0)} hoje`}
          icon={<MessageCircleHeart size={16} />}
          tone="brand"
          highlight
        />
        <StatCard
          label="Cliques nos links"
          value={formatNumber(summary?.clicks.month ?? 0)}
          hint={`${formatNumber(summary?.clicks.week ?? 0)} nesta semana · ${formatNumber(summary?.clicks.total ?? 0)} no total`}
          icon={<MousePointerClick size={16} />}
          tone="success"
        />
        <StatCard
          label="Automações ativas"
          value={`${formatNumber(summary?.counts.activeAutomations ?? 0)}/${formatNumber(summary?.counts.automations ?? 0)}`}
          hint={`${formatNumber(summary?.counts.activeSocialAccounts ?? 0)} conta(s) conectada(s)`}
          icon={<Bot size={16} />}
          tone="brand"
        />
        <StatCard
          label="Ignoradas / falhas no mês"
          value={`${formatNumber(summary?.interactions.skippedMonth ?? 0)} / ${formatNumber(summary?.interactions.failedMonth ?? 0)}`}
          hint="Cooldown, cota esgotada ou erro na Graph API"
          icon={<Clock size={16} />}
          tone={(summary?.interactions.failedMonth ?? 0) > 0 ? 'danger' : 'neutral'}
        />
      </div>

      {accessError && !access ? (
        <LoadError
          title="Não foi possível verificar seu plano"
          description="Tente novamente para ver os relatórios e recursos liberados."
          onRetry={() => void refetchAccess()}
          retrying={accessFetching}
        />
      ) : !access ? (
        <Skeleton className="h-56" />
      ) : canSeeAnalytics ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <TrendingUp size={17} className="text-brand-600" /> Respostas e cliques (30 dias)
                </h2>
                <p className="mt-0.5 text-xs text-ink-500">
                  {analyticsQuery.isError
                    ? 'Não foi possível carregar a série.'
                    : analytics
                      ? `${analytics.period.from} até ${analytics.period.to}`
                      : 'Carregando série…'}
                </p>
              </div>
              <Badge tone="success">Analytics</Badge>
            </div>
            <div className="mt-4 h-64">
              {analyticsQuery.isError ? (
                <LoadError
                  title="Série indisponível"
                  description="Tente novamente para carregar as respostas e cliques dos últimos 30 dias."
                  onRetry={() => void analyticsQuery.refetch()}
                  retrying={analyticsQuery.isFetching}
                />
              ) : analytics ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.daily} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="sentGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0d9488" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#0d9488" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="clickGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563eb" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} vertical={false} />
                    <XAxis dataKey="date" tick={chartTick} tickFormatter={(value: string) => value.slice(5)} interval="preserveStartEnd" />
                    <YAxis tick={chartTick} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: '1px solid var(--chart-grid)', fontSize: 12 }}
                      labelFormatter={(label) => `Dia ${label}`}
                    />
                    <Area type="monotone" dataKey="sent" name="Respostas" stroke="#0d9488" strokeWidth={2} fill="url(#sentGradient)" />
                    <Area type="monotone" dataKey="clicks" name="Cliques" stroke="#2563eb" strokeWidth={2} fill="url(#clickGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : null}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold">Top automações</h2>
            <p className="mt-0.5 text-xs text-ink-500">Quem mais converteu comentários em DM nos últimos 30 dias.</p>
            {analytics && analytics.byAutomation.length > 0 ? (
              <div className="mt-4 space-y-3">
                {analytics.byAutomation.map((item) => (
                  <div key={item.automationId}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-ink-800">{item.name}</span>
                      <span className="tabular-nums text-ink-500">{item.sent}</span>
                    </div>
                    <Progress
                      value={item.total > 0 ? (item.sent / item.total) * 100 : 0}
                      className="mt-1.5"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-lg bg-canvas px-3 py-6 text-center text-xs text-ink-500">
                Sem dados no período. Assim que as automações rodarem, o ranking aparece aqui.
              </p>
            )}
            {analytics && analytics.byLink.length > 0 ? (
              <div className="mt-5 border-t border-ink-300/60 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Links com mais cliques</p>
                <div className="mt-2 space-y-1.5">
                  {analytics.byLink.map((item) => (
                    <div key={item.linkId} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-ink-700">{item.title || `/r/${item.slug}`}</span>
                      <span className="tabular-nums font-medium text-ink-800">{item.clicks}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>
        </div>
      ) : (
        <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent-100 text-accent-700">
              <TrendingUp size={18} />
            </span>
            <div>
              <p className="text-sm font-semibold">Relatórios avançados</p>
              <p className="mt-0.5 text-xs text-ink-500">
                {PLAN_RESOURCE_LABELS.analytics} está disponível nos planos Pro e Agência: séries diárias, ranking
                de automações, links com mais cliques e desempenho por plataforma.
              </p>
            </div>
          </div>
          <Link to="/planos">
            <Button size="sm" variant="secondary">
              Fazer upgrade <ArrowRight size={14} />
            </Button>
          </Link>
        </Card>
      )}

      {analytics && analytics.byPlatform.length > 0 ? (
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Instagram size={17} className="text-brand-600" /> Interações por plataforma
          </h2>
          <div className="mt-4 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.byPlatform} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} vertical={false} />
                <XAxis dataKey="platform" tick={chartTick} />
                <YAxis tick={chartTick} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--chart-grid)', fontSize: 12 }} />
                <Bar dataKey="sent" name="Enviadas" fill="#0d9488" radius={[6, 6, 0, 0]} />
                <Bar dataKey="total" name="Total" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-ink-300/50 px-4 py-3">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-brand-600" />
            <div>
              <p className="text-sm font-semibold">Atividade recente</p>
              <p className="text-xs text-ink-500">Últimas respostas e DMs processadas pela fila.</p>
            </div>
          </div>
          <Link to="/atividade" className="text-xs font-medium text-brand-700 hover:underline">
            Ver tudo →
          </Link>
        </div>
        {activityQuery.isError ? (
          <div className="p-4">
            <LoadError
              title="Não foi possível carregar a atividade recente"
              description="Tente novamente para ver as últimas respostas e DMs processadas."
              onRetry={() => void activityQuery.refetch()}
              retrying={activityQuery.isFetching}
            />
          </div>
        ) : recent.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Activity size={22} />}
              title="Nenhuma interação registrada ainda"
              description="Quando alguém comentar nos seus posts, a fila FIFO processa o evento e registra aqui."
              action={
                <Link to="/automacoes?nova=1">
                  <Button size="sm">Criar automação</Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-ink-300/40">
            {recent.map((log) => (
              <div key={log.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                  <MessageCircleHeart size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-medium text-ink-800">
                      {log.automationName ?? 'Automação'}
                    </p>
                    <Badge tone={INTERACTION_STATUS_TONES[log.status]}>
                      {INTERACTION_STATUS_LABELS[log.status]}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-ink-500">
                    {log.commentText ? `“${log.commentText}”` : 'Sem texto do comentário'}
                    {log.accountLabel ? ` · ${log.accountLabel}` : ''}
                  </p>
                </div>
                <span className="whitespace-nowrap text-[11px] text-ink-400">{formatRelative(log.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
