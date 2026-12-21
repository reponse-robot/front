import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Clock,
  Package,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { planCtaHref } from '@/lib/checkout'
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  PRODUCT_TYPE_PLURALS,
  formatQuota,
  productTypeLabel,
} from '@/lib/catalog'
import { formatCurrency, formatDate } from '@/lib/format'
import { SUPPORT_WHATSAPP_DISPLAY, supportWhatsAppUrl } from '@/lib/support'
import type { Product, ProductType } from '@/types'
import { Badge, Button, Card, EmptyState, LoadError, Modal, PageHeader, Skeleton } from '@/components/ui'
import { WhatsAppIcon } from '@/components/SupportWhatsApp'

const TYPE_ORDER: ProductType[] = ['course', 'orientation', 'mentorship', 'consulting']

export function Store() {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<Product | null>(null)
  const [typeFilter, setTypeFilter] = useState<'' | ProductType>('')

  const productsQuery = useQuery({ queryKey: ['catalog', 'products'], queryFn: () => api.catalog.products() })
  const ordersQuery = useQuery({ queryKey: ['orders', 'mine'], queryFn: api.orders.mine })
  const plansQuery = useQuery({ queryKey: ['catalog', 'plans'], queryFn: () => api.catalog.plans() })

  const products = useMemo(() => {
    const list = productsQuery.data ?? []
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured) || a.price - b.price)
  }, [productsQuery.data])

  const filteredProducts = useMemo(() => {
    const list = typeFilter ? products.filter((product) => product.type === typeFilter) : products
    const sorted = [...list]
    sorted.sort((a, b) => {
      const diff = TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type)
      return diff !== 0 ? diff : a.price - b.price
    })
    return sorted
  }, [products, typeFilter])

  const orders = ordersQuery.data ?? []
  const activePlans = plansQuery.data ?? []

  const productQuery = useQuery({
    queryKey: ['catalog', 'product', selected?.slug],
    queryFn: () => api.catalog.product(selected?.slug ?? ''),
    enabled: Boolean(selected?.slug),
  })

  const createOrder = useMutation({
    mutationFn: (productId: string) => api.orders.create(productId),
    onSuccess: (order) => {
      toast.success(
        `Pedido de "${order.productTitle}" registrado. Envie o comprovante pelo WhatsApp (${SUPPORT_WHATSAPP_DISPLAY}) para liberar.`,
      )
      setSelected(null)
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const cancelOrder = useMutation({
    mutationFn: (id: string) => api.orders.cancel(id),
    onSuccess: () => {
      toast.success('Pedido cancelado.')
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  function orderWhatsApp(product: Product): string {
    const body = `Olá! Acabei de pedir "${product.title}" (${formatCurrency(product.price)}) na loja do DMGo. Vou enviar o comprovante de pagamento.`
    return supportWhatsAppUrl(body)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Loja de serviços"
        description="Cursos, orientações, acompanhamentos e consultorias para acelerar seus resultados com o DMGo."
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button variant={typeFilter === '' ? 'primary' : 'secondary'} size="sm" onClick={() => setTypeFilter('')}>
          Todos
        </Button>
        {TYPE_ORDER.map((type) => (
          <Button
            key={type}
            variant={typeFilter === type ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setTypeFilter(type)}
          >
            {PRODUCT_TYPE_PLURALS[type]}
          </Button>
        ))}
      </div>

      {productsQuery.isError ? (
        <LoadError
          title="Não foi possível carregar a loja"
          description="Verifique sua conexão e tente novamente para ver os serviços disponíveis."
          onRetry={() => void productsQuery.refetch()}
          retrying={productsQuery.isFetching}
        />
      ) : productsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : filteredProducts.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<ShoppingBag size={22} />}
            title="Nenhum serviço disponível no momento"
            description="Assinaturas e serviços são combinados diretamente com o suporte. Fale com a gente ou veja os planos do DMGo."
            action={
              <Link to="/planos">
                <Button size="sm">
                  Ver planos <ArrowRight size={14} />
                </Button>
              </Link>
            }
            secondaryAction={
              <a
                href={supportWhatsAppUrl('Olá! Preciso de ajuda com os serviços da loja do DMGo.')}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="secondary" size="sm">
                  <WhatsAppIcon className="h-4 w-4 text-emerald-600" /> Falar com o suporte
                </Button>
              </a>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => (
            <Card
              key={product.id}
              className={
                product.featured
                  ? 'relative flex flex-col border-2 border-brand-500 p-5'
                  : 'relative flex flex-col p-5'
              }
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge tone="info">{productTypeLabel(product.type)}</Badge>
                  <h2 className="mt-2 text-base font-semibold">{product.title}</h2>
                </div>
                {product.featured ? (
                  <Badge tone="accent">
                    <Sparkles size={11} /> Destaque
                  </Badge>
                ) : null}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-500">{product.summary}</p>

              <p className="mt-4 flex items-baseline gap-2">
                <span className="text-xl font-semibold tabular-nums">{formatCurrency(product.price)}</span>
                {product.compareAtPrice && product.compareAtPrice > product.price ? (
                  <span className="text-xs text-ink-400 line-through tabular-nums">
                    {formatCurrency(product.compareAtPrice)}
                  </span>
                ) : null}
              </p>

              {product.includes.length > 0 ? (
                <ul className="mt-3 flex-1 space-y-1.5">
                  {product.includes.slice(0, 5).map((item) => (
                    <li key={item} className="flex items-start gap-1.5 text-xs text-ink-600">
                      <Check size={13} className="mt-0.5 shrink-0 text-brand-600" /> {item}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex-1" />
              )}

              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-ink-500">
                {product.durationLabel ? <Badge tone="neutral">{product.durationLabel}</Badge> : null}
                {product.formatLabel ? <Badge tone="neutral">{product.formatLabel}</Badge> : null}
              </div>

              <Button
                className="mt-4 w-full justify-center"
                variant={product.featured ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setSelected(product)}
              >
                <ShoppingBag size={14} /> Quero este serviço
              </Button>
            </Card>
          ))}
        </div>
      )}

      {plansQuery.isError ? (
        <LoadError
          title="Não foi possível carregar os planos"
          description="Os serviços continuam disponíveis acima; tente novamente para ver os planos."
          onRetry={() => void plansQuery.refetch()}
          retrying={plansQuery.isFetching}
        />
      ) : activePlans.length > 0 ? (
        <div>
          <h2 className="text-sm font-semibold">Planos do DMGo</h2>
          <p className="mt-1 text-xs text-ink-500">
            Assinatura mensal com cota de execuções, contas conectadas e recursos conforme o plano.
          </p>
          <div className="mt-3 grid gap-4 md:grid-cols-3">
            {[...activePlans]
              .filter((plan) => plan.code !== 'free')
              .sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || a.priceMonthly - b.priceMonthly)
              .map((plan) => (
                <Card
                  key={plan.id}
                  className={plan.highlight ? 'flex flex-col border-2 border-brand-500 p-4' : 'flex flex-col p-4'}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display text-base font-semibold">{plan.name}</p>
                    {plan.highlight ? <Badge tone="accent">Mais escolhido</Badge> : null}
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{plan.tagline}</p>
                  <p className="mt-3 text-lg font-semibold tabular-nums">
                    {plan.priceMonthly > 0 ? `${formatCurrency(plan.priceMonthly)}/mês` : 'Sob consulta'}
                  </p>
                  <p className="mt-2 text-xs text-ink-600">
                    {formatQuota(plan.monthlyQuota)} execuções/mês · {plan.maxSocialAccounts} conta(s)
                  </p>
                  <ul className="mt-2 flex-1 space-y-1">
                    {plan.features.slice(0, 4).map((feature) => (
                      <li key={feature} className="flex items-start gap-1.5 text-[11px] text-ink-600">
                        <Check size={12} className="mt-0.5 shrink-0 text-brand-600" /> {feature}
                      </li>
                    ))}
                  </ul>
                  <a href={planCtaHref(plan)} className="mt-3">
                    <Button
                      variant={plan.highlight ? 'primary' : 'secondary'}
                      size="sm"
                      className="w-full justify-center"
                    >
                      <ArrowRight size={13} /> Quero este plano
                    </Button>
                  </a>
                </Card>
              ))}
          </div>
        </div>
      ) : null}

      <div>
        <h2 className="text-sm font-semibold">Meus pedidos</h2>
        <p className="mt-1 text-xs text-ink-500">
          Pedidos aguardando confirmação de pagamento e serviços já liberados na sua conta.
        </p>
        <div className="mt-3">
          {ordersQuery.isError ? (
            <LoadError
              title="Não foi possível carregar seus pedidos"
              description="Verifique sua conexão e tente novamente para acompanhar seus pedidos."
              onRetry={() => void ordersQuery.refetch()}
              retrying={ordersQuery.isFetching}
            />
          ) : orders.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon={<Package size={22} />}
                title="Nenhum pedido ainda"
                description="Ao solicitar um serviço da loja, o pedido aparece aqui. A liberação acontece após a confirmação do pagamento."
              />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-ink-300/40">
                {orders.map((order) => (
                  <div key={order.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{order.productTitle}</p>
                      <p className="text-xs text-ink-500">
                        {productTypeLabel(order.productType)} · pedido em {formatDate(order.createdAt)}
                        {order.paidAt ? ` · pago em ${formatDate(order.paidAt)}` : ''}
                      </p>
                    </div>
                    <span className="text-sm font-medium tabular-nums">{formatCurrency(order.amount)}</span>
                    <Badge tone={ORDER_STATUS_TONES[order.status]}>
                      {order.status === 'pending' ? <Clock size={11} /> : null}
                      {ORDER_STATUS_LABELS[order.status]}
                    </Badge>
                    {order.status === 'pending' ? (
                      <>
                        <a
                          href={supportWhatsAppUrl(
                            `Olá! Vou enviar o comprovante do pedido ${order.id} (${order.productTitle}) do DMGo.`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button variant="secondary" size="sm">
                            <WhatsAppIcon className="h-4 w-4 text-emerald-600" /> Enviar comprovante
                          </Button>
                        </a>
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
                      </>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      <Card className="flex items-start gap-3 p-4">
        <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-700" />
        <p className="text-xs leading-relaxed text-ink-600">
          A compra é registrada como pedido pendente e confirmada pelo suporte após o pagamento. Serviços liberados
          ficam disponíveis na sua conta e o suporte envia os próximos passos pelo{' '}
          <a
            href={supportWhatsAppUrl('Olá! Quero acompanhar meu pedido na loja do DMGo.')}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300"
          >
            WhatsApp {SUPPORT_WHATSAPP_DISPLAY}
          </a>
          .
        </p>
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title ?? 'Serviço'}
        description={selected ? `${productTypeLabel(selected.type)} · ${formatCurrency(selected.price)}` : undefined}
        width="max-w-lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelected(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => selected && createOrder.mutate(selected.id)}
              disabled={createOrder.isPending}
            >
              <ShoppingBag size={15} />
              {createOrder.isPending ? 'Registrando pedido…' : 'Fazer pedido'}
            </Button>
          </>
        }
      >
        {selected ? (
          <div className="space-y-3 text-sm text-ink-600">
            <p>{productQuery.data?.description ?? selected.summary}</p>
            {selected.includes.length > 0 ? (
              <ul className="space-y-1.5">
                {selected.includes.map((item) => (
                  <li key={item} className="flex items-start gap-1.5 text-xs">
                    <Check size={13} className="mt-0.5 shrink-0 text-brand-600" /> {item}
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {selected.durationLabel ? <Badge tone="neutral">{selected.durationLabel}</Badge> : null}
              {selected.formatLabel ? <Badge tone="neutral">{selected.formatLabel}</Badge> : null}
            </div>
            <div className="rounded-lg bg-canvas p-3 text-xs">
              <p className="font-semibold text-ink-800">Como funciona</p>
              <p className="mt-1">
                Ao confirmar, o pedido fica como <strong>Aguardando confirmação</strong>. Envie o comprovante pelo{' '}
                <a
                  href={orderWhatsApp(selected)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-emerald-700 underline underline-offset-2 dark:text-emerald-300"
                >
                  WhatsApp {SUPPORT_WHATSAPP_DISPLAY}
                </a>{' '}
                e o acesso será liberado após a confirmação do pagamento.
              </p>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
