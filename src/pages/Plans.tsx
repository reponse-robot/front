import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Clock, ShoppingBag, Sparkles, Users, X, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  PLAN_RESOURCE_LABELS,
  formatQuota,
  hasActivePlan,
  normalizePlan,
  planLabel,
  productTypeLabel,
} from '@/lib/catalog'
import { planCtaHref } from '@/lib/checkout'
import { formatCurrency, formatDate } from '@/lib/format'
import { SUPPORT_WHATSAPP_DISPLAY, supportWhatsAppUrl } from '@/lib/support'
import { useAuth } from '@/stores/auth'
import type { Plan, PlanResource } from '@/types'
import { Badge, Button, Card, EmptyState, LoadError, PageHeader, Progress, Skeleton } from '@/components/ui'
import { WhatsAppIcon } from '@/components/SupportWhatsApp'

const RESOURCE_ORDER: PlanResource[] = [
  'automations',
  'socialAccounts',
  'shortLinks',
  'analytics',
  'broadcasts',
  'store',
  'exportData',
]

function upgradeWhatsApp(plan: { name: string; monthlyQuota?: number; maxSocialAccounts?: number }): string {
  const details = [
    typeof plan.monthlyQuota === 'number' ? `${formatQuota(plan.monthlyQuota)} execuções/mês` : null,
    typeof plan.maxSocialAccounts === 'number' ? `${plan.maxSocialAccounts} conta(s)` : null,
  ].filter(Boolean)
  const body = `Olá! Uso o DMGo e gostaria de saber como mudar para o plano ${plan.name}${
    details.length > 0 ? ` (${details.join(', ')})` : ''
  }.`
  return supportWhatsAppUrl(body)
}

export function Plans() {
  const queryClient = useQueryClient()
  const user = useAuth((state) => state.user)
  const { data: access } = usePlanAccess()

  const {
    data: plans = [],
    isLoading,
    isError: plansError,
    isFetching: plansFetching,
    refetch: refetchPlans,
  } = useQuery({
    queryKey: ['catalog', 'plans'],
    queryFn: () => api.catalog.plans(),
  })

  const {
    data: orders = [],
    isError: ordersError,
    isFetching: ordersFetching,
    refetch: refetchOrders,
  } = useQuery({ queryKey: ['orders', 'mine'], queryFn: api.orders.mine })

  const currentCode = normalizePlan(access?.plan ?? user?.plan)
  const activePlan = hasActivePlan(access)
  const currentPlan = useMemo(
    () => plans.find((plan) => plan.code === currentCode) ?? null,
    [plans, currentCode],
  )

  const purchases = useMemo(() => orders.filter((order) => order.status !== 'canceled'), [orders])

  const cancelOrder = useMutation({
    mutationFn: (id: string) => api.orders.cancel(id),
    onSuccess: () => {
      toast.success('Pedido cancelado.')
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const quota = access && !access.isAdmin && access.monthlyQuota > 0
    ? {
        used: access.monthlyActionsUsed,
        total: access.monthlyQuota,
        percent: access.monthlyUsagePercent ?? Math.min(100, Math.round((access.monthlyActionsUsed / access.monthlyQuota) * 100)),
      }
    : null

  if (plansError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Meu plano"
          description="Acompanhe sua cota mensal de execuções, compare os 3 planos e veja suas compras."
        />
        <LoadError
          title="Não foi possível carregar os planos"
          description="Verifique sua conexão e tente novamente para comparar os planos e ver sua cota."
          onRetry={() => void refetchPlans()}
          retrying={plansFetching}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meu plano"
        description="Acompanhe sua cota mensal de execuções, compare os 3 planos e veja suas compras."
      />

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="relative overflow-hidden border-brand-200 bg-brand-50/40 p-5 lg:col-span-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-800">Plano atual</p>
              <Sparkles size={16} className="text-brand-700" />
            </div>
            <p className="mt-3 font-display text-2xl font-semibold text-brand-900">
              {access?.expired && access.isGift
                ? planLabel(access.billingPlan)
                : (access?.planName ?? currentPlan?.name ?? planLabel(currentCode))}
            </p>
            <p className="mt-1 text-sm text-brand-900/80">
              {currentPlan?.tagline ??
                (activePlan ? 'Comentou, chegou na DM.' : 'Escolha um plano para liberar o painel.')}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {access?.isAdmin ? <Badge tone="accent">Admin</Badge> : null}
              {access?.isGift ? (
                <Badge tone={access.expired ? 'warning' : 'accent'}>
                  {access.expired ? 'Gift vencido' : 'Gift (cortesia)'}
                </Badge>
              ) : null}
              {access?.expired && !access.isGift ? (
                <Badge tone="warning">Assinatura vencida</Badge>
              ) : null}
              {activePlan ? (
                <Badge tone="success">
                  {access?.isAdmin
                    ? 'Acesso administrativo'
                    : access?.isGift
                      ? 'Plano Gift ativo'
                      : 'Assinatura ativa'}
                </Badge>
              ) : (
                <Badge tone="warning">{access?.expired ? 'Acesso bloqueado' : 'Sem plano ativo'}</Badge>
              )}
            </div>
            <p className="mt-4 text-sm font-medium text-brand-900">
              {access?.isAdmin
                ? 'Acesso administrativo · todos os recursos liberados, sem cobrança'
                : access?.isGift
                  ? access.expired
                    ? `Gift ${planLabel(access.billingPlan)} vencido${
                        access.expiresAt ? ` em ${formatDate(access.expiresAt)}` : ''
                      } — escolha um plano para renovar`
                    : `Plano Gift (${planLabel(access.billingPlan)}) · cortesia${
                        access.expiresAt ? ` válida até ${formatDate(access.expiresAt)}` : ''
                      }`
                  : currentPlan && currentPlan.priceMonthly > 0
                    ? `${formatCurrency(currentPlan.priceMonthly)} por mês`
                    : activePlan
                      ? 'Plano concedido pelo administrador'
                      : access?.expired
                        ? 'Assinatura vencida — renove para desbloquear o acesso'
                        : 'Nenhuma assinatura ativa'}
            </p>

            {quota ? (
              <div className="mt-4 rounded-lg border border-brand-200 bg-surface/70 p-3">
                <div className="flex items-center justify-between text-xs font-medium text-brand-900">
                  <span className="flex items-center gap-1.5">
                    <Zap size={13} /> Execuções neste mês
                  </span>
                  <span className="tabular-nums">{quota.percent}%</span>
                </div>
                <Progress value={quota.percent} className="mt-2" />
                <p className="mt-2 text-xs text-brand-900/75">
                  {formatQuota(quota.used)} de {formatQuota(quota.total)} usadas · restam{' '}
                  {formatQuota(access?.monthlyActionsRemaining ?? 0)}
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-brand-900/70">
                  1 execução = 1 comentário processado (resposta pública e/ou DM). Ao atingir 100%, novas respostas
                  pausam até o próximo ciclo.
                </p>
              </div>
            ) : null}

            {activePlan && access ? (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-brand-900/80">
                <Users size={13} /> Até {access.maxSocialAccounts} conta(s) conectada(s)
              </p>
            ) : null}

            {access?.expiresAt || access?.currentPeriodEnd ? (
              <p className="mt-2 text-[11px] text-brand-900/70">
                {access?.expired
                  ? 'Acesso venceu em'
                  : access?.isGift
                    ? 'Gift válido até'
                    : 'Assinatura válida até'}{' '}
                {formatDate(access?.expiresAt ?? access?.currentPeriodEnd)}.
              </p>
            ) : null}

            {activePlan ? (
              <a
                href={upgradeWhatsApp(currentPlan ?? ({ name: planLabel(currentCode) } as Plan))}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-block"
              >
                <Button variant="secondary" size="sm">
                  <WhatsAppIcon className="h-4 w-4 text-emerald-600" /> Falar sobre meu plano
                </Button>
              </a>
            ) : (
              <a href="#planos" className="mt-4 inline-block">
                <Button size="sm">
                  Escolher meu plano <ArrowRight size={14} />
                </Button>
              </a>
            )}
          </Card>

          <div id="planos" className="grid scroll-mt-24 gap-4 sm:grid-cols-2 lg:col-span-2">
            {plans
              .filter((plan) => plan.code !== currentCode)
              .map((plan) => (
                <Card
                  key={plan.id}
                  className={
                    plan.highlight
                      ? 'flex flex-col border-2 border-brand-500 p-5'
                      : 'flex flex-col p-5'
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-base font-semibold">{plan.name}</p>
                      <p className="mt-1 text-xs text-ink-500">{plan.tagline}</p>
                    </div>
                    {plan.highlight ? <Badge tone="accent">Recomendado</Badge> : null}
                  </div>
                  <p className="mt-3 text-lg font-semibold tabular-nums">
                    {plan.priceMonthly > 0 ? `${formatCurrency(plan.priceMonthly)}/mês` : 'Sob consulta'}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    <Badge tone="brand">
                      <Zap size={10} /> {formatQuota(plan.monthlyQuota)} execuções/mês
                    </Badge>
                    <Badge tone="info">
                      <Users size={10} /> {plan.maxSocialAccounts} conta(s)
                    </Badge>
                  </div>
                  <ul className="mt-3 flex-1 space-y-1.5">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-1.5 text-xs text-ink-600">
                        <Check size={13} className="mt-0.5 shrink-0 text-brand-600" /> {feature}
                      </li>
                    ))}
                  </ul>
                  {access?.isAdmin ? (
                    <p className="mt-4 rounded-lg bg-accent-50 px-3 py-2 text-center text-[11px] font-medium text-accent-800">
                      Você é admin: todos os recursos estão liberados e os planos são gerenciados em Gestão → Planos.
                    </p>
                  ) : (
                    <a href={planCtaHref(plan)} className="mt-4">
                      <Button
                        variant={plan.highlight ? 'primary' : 'secondary'}
                        size="sm"
                        className="w-full justify-center"
                      >
                        {activePlan ? `Mudar para ${plan.name}` : `Assinar o ${plan.name}`} <ArrowRight size={14} />
                      </Button>
                    </a>
                  )}
                </Card>
              ))}
          </div>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-ink-300/50 px-4 py-3">
          <h2 className="text-sm font-semibold">Comparativo de recursos</h2>
          <p className="mt-0.5 text-xs text-ink-500">
            Todos os planos incluem automações ilimitadas, contas conectadas, links curtos e loja. Pro e Agência
            liberam relatórios avançados, exportação completa e disparos em lote em ritmo seguro (lotes de até 100
            contatos, com intervalo estimado de 15 a 30 min conforme o fluxo da conta).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="bg-canvas text-[11px] uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Recurso</th>
                {plans.map((plan) => (
                  <th key={plan.id} className="px-4 py-2.5 text-center font-semibold">
                    {plan.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-300/40">
              <tr>
                <td className="px-4 py-2.5 text-ink-700">Execuções por mês</td>
                {plans.map((plan) => (
                  <td key={plan.id} className="px-4 py-2.5 text-center font-medium tabular-nums">
                    {formatQuota(plan.monthlyQuota)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-ink-700">Contas sociais</td>
                {plans.map((plan) => (
                  <td key={plan.id} className="px-4 py-2.5 text-center font-medium tabular-nums">
                    {plan.maxSocialAccounts}
                  </td>
                ))}
              </tr>
              {RESOURCE_ORDER.map((resource) => (
                <tr key={resource}>
                  <td className="px-4 py-2.5 text-ink-700">{PLAN_RESOURCE_LABELS[resource]}</td>
                  {plans.map((plan) => (
                    <td key={plan.id} className="px-4 py-2.5 text-center">
                      {plan.resources[resource] ? (
                        <Check size={15} className="mx-auto text-emerald-600" aria-label="Incluído" />
                      ) : (
                        <X size={15} className="mx-auto text-ink-300" aria-label="Não incluído" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="flex items-start gap-3 p-4">
        <ShoppingBag size={18} className="mt-0.5 shrink-0 text-brand-700" />
        <p className="text-xs leading-relaxed text-ink-600">
          O pagamento é processado pela Cakto (ou combinado pelo suporte no{' '}
          <a
            href={supportWhatsAppUrl('Olá! Preciso de ajuda com meu plano no DMGo.')}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300"
          >
            WhatsApp {SUPPORT_WHATSAPP_DISPLAY}
          </a>
          ). O acesso é liberado automaticamente pelo webhook assim que o pagamento é confirmado, e a assinatura vale até
          o fim do período pago. O limite mensal de execuções é renovado todo mês; ao atingir 100%, novas respostas
          pausam até o próximo ciclo ou upgrade, sem cobrança surpresa. Precisa de ajuda?{' '}
          <Link to="/loja" className="font-medium text-brand-700 underline">
            Ver loja
          </Link>
          .
        </p>
      </Card>

      <div>
        <h2 className="text-sm font-semibold">Minhas compras</h2>
        <p className="mt-1 text-xs text-ink-500">
          Serviços, orientações e consultorias adquiridos na loja do DMGo.
        </p>

        <div className="mt-3">
          {ordersError ? (
            <LoadError
              title="Não foi possível carregar suas compras"
              description="Tente novamente para ver o histórico de pedidos e assinaturas."
              onRetry={() => void refetchOrders()}
              retrying={ordersFetching}
            />
          ) : purchases.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon={<ShoppingBag size={22} />}
                title="Nenhuma compra ainda"
                description="Quando você adquirir um serviço ou produto da loja, o pedido aparece aqui com o status atualizado."
              />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-ink-300/40">
                {purchases.map((order) => (
                  <div key={order.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{order.productTitle}</p>
                      <p className="text-xs text-ink-500">
                        {productTypeLabel(order.productType)} · pedido em {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <span className="text-sm font-medium tabular-nums">{formatCurrency(order.amount)}</span>
                    <Badge tone={ORDER_STATUS_TONES[order.status]}>
                      {order.status === 'pending' ? <Clock size={11} /> : null}
                      {ORDER_STATUS_LABELS[order.status]}
                    </Badge>
                    {order.status === 'pending' ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (window.confirm(`Cancelar o pedido de "${order.productTitle}"?`)) {
                            cancelOrder.mutate(order.id)
                          }
                        }}
                        disabled={cancelOrder.isPending}
                      >
                        <X size={14} /> Cancelar
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
