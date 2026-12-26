import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Lock, Sparkles } from 'lucide-react'
import { canAccessResource, hasActivePlan, PLAN_RESOURCE_LABELS, planLabel } from '@/lib/catalog'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import type { PlanAccess, PlanResource } from '@/types'
import { Badge, Button, Card, LoadError } from '@/components/ui'

export function PlanUpgradeGate({
  resource,
  access,
}: {
  resource: PlanResource
  access?: PlanAccess
}) {
  const label = PLAN_RESOURCE_LABELS[resource]
  const withoutPlan = Boolean(access && !hasActivePlan(access))

  if (withoutPlan) {
    return (
      <div className="mx-auto max-w-xl py-6">
        <Card className="p-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-brand-700">
            <Sparkles size={22} />
          </span>
          <Badge tone="warning" className="mt-4">
            Sem plano ativo
          </Badge>
          <h1 className="mt-3 text-lg font-semibold">Escolha um plano para liberar o painel</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">
            {access?.expired
              ? access.isGift
                ? 'Seu Gift venceu. Renove com um plano pago para voltar a usar automações, contas e links. Após pagar, reative suas automações manualmente.'
                : 'Sua assinatura está vencida e o acesso foi bloqueado. Renove para voltar a usar automações, contas e links. Após pagar, reative suas automações manualmente.'
              : 'Você ainda não tem uma assinatura ativa. São 3 planos pagos, sem fidelidade: Criador, Pro e Agência.'}
          </p>
          <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row">
            <Link to="/planos">
              <Button>
                {access?.expired ? 'Renovar plano' : 'Ver planos e assinar'} <ArrowRight size={14} />
              </Button>
            </Link>
            <Link to="/configuracoes">
              <Button variant="secondary">Configurações da conta</Button>
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl py-6">
      <Card className="p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <Lock size={22} />
        </span>
        <Badge tone="warning" className="mt-4">
          Plano {planLabel(access?.plan)}
        </Badge>
        <h1 className="mt-3 text-lg font-semibold">{label} não está incluído no seu plano</h1>
        <p className="mt-2 text-sm text-ink-500">
          Esse recurso faz parte de um plano superior do DMGo. Faça upgrade para liberar {label.toLowerCase()} e
          continuar de onde parou.
        </p>
        <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row">
          <Link to="/planos">
            <Button>
              Ver planos e fazer upgrade <ArrowRight size={14} />
            </Button>
          </Link>
          <Link to="/">
            <Button variant="secondary">Voltar ao painel</Button>
          </Link>
        </div>
        <p className="mt-4 flex items-center justify-center gap-1 text-[11px] text-ink-400">
          <Sparkles size={12} /> Seu plano atual pode ser ajustado pelo administrador da conta.
        </p>
      </Card>
    </div>
  )
}

/**
 * Protege uma página/rota pelo recurso do plano. Enquanto o acesso carrega,
 * não bloqueia (evita “piscar” a tela); a API também valida o recurso.
 */
export function RequirePlanResource({
  resource,
  children,
}: {
  resource: PlanResource
  children: ReactNode
}) {
  const { data, isLoading, isFetching, refetch } = usePlanAccess()
  // Só durante o primeiro carregamento renderiza os filhos (evita piscar);
  // se a checagem falhar, não abre a página: mostra erro com retry.
  if (isLoading) return <>{children}</>
  if (!data) {
    return (
      <div className="py-6">
        <LoadError
          title="Não foi possível verificar seu plano"
          description="Não conseguimos confirmar quais recursos estão liberados. Tente novamente para acessar esta página."
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      </div>
    )
  }
  if (canAccessResource(data, resource)) return <>{children}</>
  return <PlanUpgradeGate resource={resource} access={data} />
}
