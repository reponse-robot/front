import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  ChevronDown,
  CreditCard,
  Download,
  Instagram,
  LayoutDashboard,
  Link2,
  ListChecks,
  Lock,
  LogOut,
  Menu,
  Moon,
  Send,
  Settings,
  ShieldCheck,
  Store,
  Sun,
  X,
  Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/format'
import { useAuth } from '@/stores/auth'
import { useTheme } from '@/stores/theme'
import { canAccessResource, formatQuota, hasActivePlan, planLabel } from '@/lib/catalog'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import type { PlanResource } from '@/types'
import { Avatar, Badge, Button, Modal } from '@/components/ui'
import { Logo } from '@/components/Logo'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  resource?: PlanResource
  premium?: boolean
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const baseGroups: NavGroup[] = [
  {
    label: 'Automação',
    items: [
      { to: '/', label: 'Painel', icon: LayoutDashboard, end: true },
      { to: '/automacoes', label: 'Automações', icon: Bot, resource: 'automations' },
      { to: '/contas', label: 'Contas conectadas', icon: Instagram, resource: 'socialAccounts' },
      { to: '/links', label: 'Links curtos', icon: Link2, resource: 'shortLinks' },
      { to: '/disparos', label: 'Disparos em lote', icon: Send, resource: 'broadcasts' },
      { to: '/atividade', label: 'Atividade', icon: Activity },
    ],
  },
  {
    label: 'DMGo',
    items: [
      { to: '/planos', label: 'Meu plano', icon: CreditCard },
      { to: '/loja', label: 'Loja de serviços', icon: Store, resource: 'store' },
      { to: '/exportar', label: 'Exportar dados', icon: Download, resource: 'exportData' },
    ],
  },
]

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenu, setUserMenu] = useState(false)
  const [dismissedExpiryKey, setDismissedExpiryKey] = useState<string | null>(null)
  const { user, logout } = useAuth()
  const { theme, toggle: toggleTheme } = useTheme()
  const { data: planAccess } = usePlanAccess()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()

  // Modal global de plano vencido (Gift expirado ou assinatura vencida/ausente):
  // todos os recursos já estão bloqueados pela API; a ação leva a /planos.
  const expiryModalKey =
    planAccess?.expired && !planAccess.isAdmin
      ? `${planAccess.billingPlan}:${planAccess.expiresAt ?? ''}`
      : null
  // Chegou em /planos redirecionado pela raiz (HomePage) com o plano vencido:
  // mostra o modal de alerta também nessa primeira entrada. Navegações normais
  // para /planos não exibem o modal (a própria página já mostra a renovação).
  const planExpiredRedirect = Boolean(
    (location.state as { planExpired?: boolean } | null)?.planExpired,
  )
  const showExpiredModal = Boolean(
    expiryModalKey &&
      (location.pathname !== '/planos' || planExpiredRedirect) &&
      dismissedExpiryKey !== expiryModalKey,
  )
  const dismissExpiredModal = () => setDismissedExpiryKey(expiryModalKey)

  const adminGroup: NavGroup | null =
    user?.type === 'admin'
      ? {
          label: 'Administração',
          items: [{ to: '/gestao', label: 'Gestão', icon: ShieldCheck }],
        }
      : null

  const groups = adminGroup ? [...baseGroups, adminGroup] : baseGroups

  useEffect(() => {
    setMobileOpen(false)
    setUserMenu(false)
  }, [location.pathname])

  useEffect(() => {
    if (!userMenu && !mobileOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setUserMenu(false)
        setMobileOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [userMenu, mobileOpen])

  const allGroups = useMemo(() => groups, [groups])

  const current = useMemo(() => {
    const flat = allGroups.flatMap((group) =>
      group.items.map((item) => ({ ...item, group: group.label })),
    )
    return (
      flat.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))) ??
      null
    )
  }, [allGroups, location.pathname])

  const planCode = planAccess?.plan ?? user?.plan ?? 'free'
  const activePlan = hasActivePlan(planAccess)
  const quotaPercent =
    planAccess && planAccess.monthlyQuota > 0
      ? planAccess.monthlyUsagePercent ??
        Math.min(100, Math.round((planAccess.monthlyActionsUsed / planAccess.monthlyQuota) * 100))
      : 0

  const quotaBanner =
    activePlan && planAccess && (planAccess.quotaState === 'warning' || planAccess.quotaState === 'critical' || planAccess.quotaState === 'exceeded') ? (
      <div
        role="status"
        className={cn(
          'mb-4 flex flex-col gap-2 rounded-xl border px-3.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:text-sm',
          planAccess.quotaState === 'warning'
            ? 'border-amber-200 bg-amber-50 text-amber-800'
            : 'border-red-200 bg-red-50 text-red-700',
        )}
      >
        <p className="flex items-start gap-2 leading-relaxed">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          {planAccess.quotaState === 'exceeded' ? (
            <span>
              <strong>Cota mensal atingida:</strong> novas respostas estão pausadas até o próximo ciclo. Faça upgrade
              para continuar agora.
            </span>
          ) : planAccess.quotaState === 'critical' ? (
            <span>
              <strong>Você já usou {quotaPercent}% das execuções do mês.</strong> Restam{' '}
              {formatQuota(planAccess.monthlyActionsRemaining)} — considere fazer upgrade para não perder comentários.
            </span>
          ) : (
            <span>
              <strong>Você já usou {quotaPercent}% das execuções do mês.</strong> Restam{' '}
              {formatQuota(planAccess.monthlyActionsRemaining)} antes do limite do seu plano.
            </span>
          )}
        </p>
        <NavLink
          to="/planos"
          className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1 rounded-lg bg-surface px-3 py-1.5 text-xs font-semibold text-ink-800 shadow-sm hover:bg-canvas"
        >
          Ver planos <ChevronDown size={13} className="-rotate-90" />
        </NavLink>
      </div>
    ) : null

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>

      <nav className="scrollbar-thin mt-2 flex-1 space-y-4 overflow-y-auto px-3 pb-4">
        {allGroups.map((group) => (
          <div key={group.label}>
            <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-ink-500">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-brand-100 text-brand-800'
                        : 'text-ink-600 hover:bg-ink-300/20 hover:text-ink-900',
                    )
                  }
                >
                  <item.icon size={17} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.resource && planAccess && !canAccessResource(planAccess, item.resource) ? (
                    <Lock size={12} className="text-ink-400" aria-label="Bloqueado no seu plano" />
                  ) : null}
                </NavLink>
              ))}
            </div>
          </div>
        ))}

        <div>
          <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-ink-500">Conta</p>
          <NavLink
            to="/configuracoes"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                isActive ? 'bg-brand-100 text-brand-800' : 'text-ink-600 hover:bg-ink-300/20 hover:text-ink-900',
              )
            }
          >
            <Settings size={17} />
            Configurações
          </NavLink>
        </div>
      </nav>

      <div className="border-t border-ink-300/70 p-3">
        {planAccess ? (
          planAccess.isAdmin ? (
            <div className="rounded-lg border border-brand-200 bg-brand-50 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-800">
                <Zap size={12} /> Admin · acesso total
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-brand-800/80">
                Todos os recursos liberados, sem cobrança e sem limite de uso.
              </p>
              <NavLink to="/gestao" className="mt-2 inline-block text-[11px] font-semibold text-brand-700">
                Ir para a gestão →
              </NavLink>
            </div>
          ) : activePlan ? (
            <div className="rounded-lg bg-brand-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-800">
                  <Zap size={12} /> Plano {planLabel(planCode)}
                  {planAccess.isGift ? (
                    <span className="rounded-full bg-accent-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-accent-800">
                      Gift
                    </span>
                  ) : null}
                </p>
                <span className="text-[11px] font-medium tabular-nums text-brand-800">
                  {quotaPercent}%
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-200/60">
                <div className="h-full rounded-full brand-gradient" style={{ width: `${Math.min(100, quotaPercent)}%` }} />
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-brand-800/75">
                {formatQuota(planAccess.monthlyActionsUsed)} de {formatQuota(planAccess.monthlyQuota)} execuções neste mês
                {planAccess.isGift
                  ? planAccess.expiresAt
                    ? ` · Gift válido até ${formatDate(planAccess.expiresAt)}`
                    : ' · cortesia'
                  : ''}
              </p>
              <NavLink to="/planos" className="mt-1 inline-block text-[11px] font-semibold text-brand-700">
                Ver planos →
              </NavLink>
            </div>
          ) : (
            <div className="rounded-lg border border-brand-200 bg-brand-50 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-800">
                <Zap size={12} /> {planAccess.expired ? 'Plano vencido' : 'Sem plano ativo'}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-brand-800/80">
                {planAccess.expired
                  ? 'Seu acesso foi bloqueado e as automações foram desativadas. Renove para voltar a usar e reative as automações após pagar.'
                  : 'Assine para liberar automações, contas e links.'}
              </p>
              <NavLink to="/planos" className="mt-2 inline-block text-[11px] font-semibold text-brand-700">
                {planAccess.expired ? 'Renovar plano →' : 'Escolher plano →'}
              </NavLink>
            </div>
          )
        ) : null}
        <NavLink
          to="/privacidade"
          className="mt-2 block rounded-lg px-2 py-1.5 text-[11px] font-medium text-ink-500 hover:text-brand-700"
        >
          Privacidade e LGPD →
        </NavLink>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-full bg-canvas">
      <aside className="hidden w-60 shrink-0 border-r border-ink-300/70 bg-surface lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            className="absolute inset-0 bg-ink-900/40"
            onClick={() => setMobileOpen(false)}
            aria-label="Fechar menu"
          />
          <div className="relative h-full w-72 border-r border-ink-300/70 bg-surface shadow-float">
            <button
              className="absolute right-3 top-4 rounded-lg p-1.5 text-ink-500 hover:bg-canvas"
              onClick={() => setMobileOpen(false)}
              aria-label="Fechar menu"
            >
              <X size={18} />
            </button>
            {sidebar}
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-ink-300/70 bg-surface/90 px-4 backdrop-blur lg:px-6">
          <button
            className="rounded-lg p-2 text-ink-600 hover:bg-canvas lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
          >
            <Menu size={20} />
          </button>

          <div className="hidden items-center gap-2 text-sm text-ink-500 md:flex">
            <span>
              {current?.group ?? (location.pathname.startsWith('/configuracoes') ? 'Conta' : 'DMGo')}
            </span>
            <span className="text-ink-400">/</span>
            <span className="font-medium text-ink-800">
              {current?.label ?? (location.pathname.startsWith('/configuracoes') ? 'Configurações' : 'Painel')}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Badge tone="brand" className="hidden sm:inline-flex">
              {planAccess?.isAdmin
                ? 'Admin'
                : planLabel(planAccess?.expired ? planAccess.billingPlan : planCode)}
              {planAccess?.isGift ? (planAccess.expired ? ' · Gift vencido' : ' · Gift') : ''}
            </Badge>
            {planAccess?.expired && !planAccess.isGift ? (
              <Badge tone="warning" className="hidden sm:inline-flex">
                Plano vencido
              </Badge>
            ) : null}

            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Desativar modo escuro' : 'Ativar modo escuro'}
              title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
              onClick={toggleTheme}
              className={cn(
                'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-200',
                theme === 'dark'
                  ? 'border-accent-700 bg-accent-600'
                  : 'border-ink-300 bg-ink-300/50 hover:bg-ink-300/70',
              )}
            >
              <span
                className={cn(
                  'pointer-events-none absolute left-1 grid h-5 w-5 place-items-center rounded-full bg-surface text-ink-700 shadow-sm transition-transform duration-200',
                  theme === 'dark' ? 'translate-x-5 text-brand-300' : 'translate-x-0 text-orange-500',
                )}
              >
                {theme === 'dark' ? <Moon size={12} /> : <Sun size={12} />}
              </span>
            </button>

            <Button
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => navigate(activePlan ? '/automacoes?nova=1' : '/planos')}
            >
              {activePlan ? (
                <>
                  <Bot size={15} /> Nova automação
                </>
              ) : (
                <>
                  <Zap size={15} /> Escolher plano
                </>
              )}
            </Button>

            <div className="relative">
              <button
                onClick={() => setUserMenu((open) => !open)}
                className="flex items-center gap-2 rounded-lg p-1 hover:bg-canvas"
                aria-haspopup="menu"
                aria-expanded={userMenu}
              >
                <Avatar name={user?.name ?? 'Conta'} size={28} />
                <ChevronDown size={14} className="text-ink-400" />
              </button>

              {userMenu ? (
                <>
                  <button
                    className="fixed inset-0 z-10 cursor-default"
                    aria-label="Fechar menu"
                    onClick={() => setUserMenu(false)}
                  />
                  <div
                    role="menu"
                    aria-label="Menu do usuário"
                    className="absolute right-0 top-11 z-20 w-60 rounded-xl border border-ink-300/70 bg-surface p-1.5 shadow-float"
                  >
                    <div className="px-2 py-1.5">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">{user?.name}</p>
                        <Badge tone="neutral">{planLabel(planCode)}</Badge>
                      </div>
                      <p className="truncate text-xs text-ink-500">{user?.email}</p>
                    </div>
                    <button
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink-600 hover:bg-canvas"
                      onClick={() => navigate('/configuracoes')}
                    >
                      <Settings size={15} /> Configurações
                    </button>
                    <button
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink-600 hover:bg-canvas"
                      onClick={() => navigate('/atividade')}
                    >
                      <ListChecks size={15} /> Atividade
                    </button>
                    <button
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink-600 hover:bg-canvas"
                      onClick={() => {
                        queryClient.clear()
                        logout()
                        navigate('/login')
                      }}
                    >
                      <LogOut size={15} /> Sair
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 lg:px-8 lg:py-8">
            {quotaBanner}
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-ink-300/50 px-4 py-3 text-center text-[11px] text-ink-400">
          Comentou, chegou na DM.{' '}
          <NavLink to="/privacidade" className="font-medium text-brand-700 underline">
            Privacidade
          </NavLink>
        </footer>
      </div>

      <Modal
        open={showExpiredModal}
        onClose={dismissExpiredModal}
        title={planAccess?.isGift ? 'Seu Gift venceu' : 'Seu plano venceu'}
        description={
          planAccess?.expired
            ? `Plano ${planLabel(planAccess.billingPlan)}${
                planAccess.expiresAt ? ` · venceu em ${formatDate(planAccess.expiresAt)}` : ''
              }`
            : undefined
        }
        width="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={dismissExpiredModal}>
              Agora não
            </Button>
            <Button
              onClick={() => {
                dismissExpiredModal()
                navigate('/planos')
              }}
            >
              Renovar plano <ArrowRight size={14} />
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm leading-relaxed text-ink-600">
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
            Seu acesso está bloqueado: automações, contas sociais, links, loja, disparos e exportação ficaram
            indisponíveis, e <strong>todas as automações foram desativadas</strong>.
          </p>
          <p>
            Renove para voltar a usar o DMGo. Depois que o pagamento for confirmado, o plano é reativado
            automaticamente, mas <strong>as automações precisam ser reativadas manualmente</strong> em{' '}
            <strong>Automações</strong>.
          </p>
        </div>
      </Modal>
    </div>
  )
}
