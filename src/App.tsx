import { lazy, Suspense, useEffect } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppShell } from '@/components/AppShell'
import { RequirePlanResource } from '@/components/PlanGate'
import { useAuth } from '@/stores/auth'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import { hasActivePlan } from '@/lib/catalog'
import { api, ApiError } from '@/lib/api'
import { Login } from '@/pages/Login'
import { ForgotPassword } from '@/pages/ForgotPassword'
import { ResetPassword } from '@/pages/ResetPassword'
import { ValidateEmail } from '@/pages/ValidateEmail'

const Landing = lazy(() => import('@/pages/Landing').then((module) => ({ default: module.Landing })))
const Dashboard = lazy(() => import('@/pages/Dashboard').then((module) => ({ default: module.Dashboard })))
const Automations = lazy(() => import('@/pages/Automations').then((module) => ({ default: module.Automations })))
const Accounts = lazy(() => import('@/pages/Accounts').then((module) => ({ default: module.Accounts })))
const Links = lazy(() => import('@/pages/Links').then((module) => ({ default: module.Links })))
const Broadcasts = lazy(() => import('@/pages/Broadcasts').then((module) => ({ default: module.Broadcasts })))
const ActivityPage = lazy(() => import('@/pages/Activity').then((module) => ({ default: module.ActivityPage })))
const Plans = lazy(() => import('@/pages/Plans').then((module) => ({ default: module.Plans })))
const Store = lazy(() => import('@/pages/Store').then((module) => ({ default: module.Store })))
const Export = lazy(() => import('@/pages/Export').then((module) => ({ default: module.Export })))
const Admin = lazy(() => import('@/pages/Admin').then((module) => ({ default: module.Admin })))
const Settings = lazy(() => import('@/pages/Settings').then((module) => ({ default: module.Settings })))
const NotFound = lazy(() => import('@/pages/NotFound').then((module) => ({ default: module.NotFound })))
const Privacy = lazy(() => import('@/pages/Privacy').then((module) => ({ default: module.Privacy })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
})

function PageLoader() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <div className="flex flex-col items-center gap-3 text-sm text-ink-500">
        <span className="h-9 w-9 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
        Carregando…
      </div>
    </div>
  )
}

function SessionBootstrap() {
  const token = useAuth((state) => state.token)
  const updateUser = useAuth((state) => state.updateUser)
  const logout = useAuth((state) => state.logout)
  const navigate = useNavigate()

  // Sessão expirada/bloqueada em qualquer chamada (401): limpa o cache do
  // usuário anterior e volta ao login sem depender de recarregar a página.
  useEffect(() => {
    const onUnauthorized = () => {
      queryClient.clear()
      logout()
      if (window.location.pathname !== '/login') navigate('/login', { replace: true })
    }
    window.addEventListener('dmgo:unauthorized', onUnauthorized)
    return () => window.removeEventListener('dmgo:unauthorized', onUnauthorized)
  }, [logout, navigate])

  useEffect(() => {
    if (!token) return
    api.users
      .me()
      .then(updateUser)
      .catch((error: unknown) => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          queryClient.clear()
          logout()
        }
      })
  }, [token, updateUser, logout])

  return null
}

function RequireAuth() {
  const token = useAuth((state) => state.token)
  const location = useLocation()
  if (!token) {
    // A raiz do domínio é a página de vendas para quem ainda não entrou.
    return <Navigate to={location.pathname === '/' ? '/assinar' : '/login'} replace />
  }
  return <Outlet />
}

/**
 * A raiz (`/`) é o painel para quem tem plano ativo e o paywall para quem
 * está autenticado sem assinatura (novo cadastro, assinatura vencida/revogada).
 */
function HomePage() {
  const { data: access, isLoading } = usePlanAccess()
  if (isLoading) return <PageLoader />
  if (access && !hasActivePlan(access)) return <Navigate to="/planos" replace state={{ planExpired: true }} />
  return <Dashboard />
}

function RequireAdmin() {
  const user = useAuth((state) => state.user)
  if (user?.type !== 'admin') return <Navigate to="/" replace />
  return <Outlet />
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SessionBootstrap />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/cadastro" element={<Navigate to="/login" replace />} />
            <Route path="/esqueci-senha" element={<ForgotPassword />} />
            <Route path="/redefinir-senha" element={<ResetPassword />} />
            <Route path="/validate" element={<ValidateEmail />} />
            <Route path="/privacidade" element={<Privacy />} />
            {/* Página de vendas pública (mobile-first) */}
            <Route path="/assinar" element={<Landing />} />

            <Route element={<RequireAuth />}>
              <Route element={<AppShell />}>
                <Route index element={<HomePage />} />
                <Route
                  path="automacoes"
                  element={
                    <RequirePlanResource resource="automations">
                      <Automations />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="contas"
                  element={
                    <RequirePlanResource resource="socialAccounts">
                      <Accounts />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="links"
                  element={
                    <RequirePlanResource resource="shortLinks">
                      <Links />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="disparos"
                  element={
                    <RequirePlanResource resource="broadcasts">
                      <Broadcasts />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="atividade"
                  element={
                    <RequirePlanResource resource="automations">
                      <ActivityPage />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="loja"
                  element={
                    <RequirePlanResource resource="store">
                      <Store />
                    </RequirePlanResource>
                  }
                />
                <Route path="planos" element={<Plans />} />
                <Route
                  path="exportar"
                  element={
                    <RequirePlanResource resource="exportData">
                      <Export />
                    </RequirePlanResource>
                  }
                />
                <Route path="configuracoes" element={<Settings />} />
                <Route element={<RequireAdmin />}>
                  <Route path="gestao" element={<Admin />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster position="bottom-right" richColors closeButton />
    </QueryClientProvider>
  )
}
