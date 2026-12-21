import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  Download,
  FileJson,
  Lock,
  Mail,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { formatNumber, formatPercent } from '@/lib/format'
import { planLabel } from '@/lib/catalog'
import { useAuth } from '@/stores/auth'
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  PasswordInput,
  Segmented,
  Switch,
} from '@/components/ui'
import { PrivacySeal } from '@/components/PrivacySeal'
import { SupportWhatsAppCard } from '@/components/SupportWhatsApp'
import { SUPPORT_WHATSAPP_DISPLAY, supportWhatsAppUrl } from '@/lib/support'

type Tab = 'profile' | 'security' | 'notifications' | 'privacy' | 'account'
const TABS: Tab[] = ['profile', 'security', 'notifications', 'privacy', 'account']

export function Settings() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const { user, updateUser, logout } = useAuth()
  const requestedTab = searchParams.get('tab')
  const [tab, setTab] = useState<Tab>(
    requestedTab && TABS.includes(requestedTab as Tab) ? (requestedTab as Tab) : 'profile',
  )
  const [downloading, setDownloading] = useState(false)
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')

  const weeklyPreview = useQuery({
    queryKey: ['notifications', 'weekly-summary'],
    queryFn: api.notifications.weeklySummary,
    enabled: Boolean(user) && tab === 'notifications',
    retry: 0,
  })

  const privacyQuery = useQuery({
    queryKey: ['users', 'privacy'],
    queryFn: api.users.privacy,
    enabled: Boolean(user) && tab === 'privacy',
    retry: 0,
  })

  const preferencesMutation = useMutation({
    mutationFn: api.users.updatePreferences,
    onSuccess: (updated) => {
      updateUser(updated)
      toast.success('Preferências atualizadas.')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const sendWeeklyMutation = useMutation({
    mutationFn: api.notifications.sendWeeklySummary,
    onSuccess: (result) => {
      if (result.delivered) toast.success('Resumo semanal enviado para o seu e-mail.')
      else
        toast.success(
          result.skipped
            ? 'Envio ignorado: o resumo semanal está desativado nas suas preferências.'
            : 'Resumo gerado! O envio de e-mails ainda não está ativo neste ambiente.',
        )
    },
    onError: (error: Error) => toast.error(error.message),
  })

  async function downloadMyData() {
    setDownloading(true)
    try {
      const bundle = await api.users.myData()
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `dmgo-meus-dados-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      toast.success('Cópia dos seus dados baixada em JSON.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível baixar seus dados agora.')
    } finally {
      setDownloading(false)
    }
  }

  const [name, setName] = useState(user?.name ?? '')
  const [profileError, setProfileError] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')

  useEffect(() => {
    setName(user?.name ?? '')
  }, [user?.name])

  const profileMutation = useMutation({
    mutationFn: () => api.users.updateMe({ name: name.trim() }),
    onSuccess: (updated) => {
      updateUser(updated)
      toast.success('Perfil atualizado.')
      setProfileError('')
    },
    onError: (error: Error) => setProfileError(error.message),
  })

  const passwordMutation = useMutation({
    mutationFn: () => api.users.updatePassword({ currentPassword, newPassword }),
    onSuccess: () => {
      toast.success('Senha atualizada.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordError('')
    },
    onError: (error: Error) => setPasswordError(error.message),
  })

  const deleteAccount = useMutation({
    mutationFn: api.users.deleteMe,
    onSuccess: () => {
      toast.success('Conta removida. Até logo!')
      queryClient.clear()
      logout()
      navigate('/login', { replace: true })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const counts = privacyQuery.data?.counts

  return (
    <div className="space-y-5">
      <PageHeader
        title="Configurações"
        description="Sua conta, segurança, resumo semanal e privacidade dos dados."
      />

      <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Avatar name={user?.name ?? 'Conta'} size={44} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">{user?.name}</p>
              <Badge tone="neutral">{planLabel(user?.plan)}</Badge>
              {user?.type === 'admin' ? <Badge tone="accent">Admin</Badge> : null}
            </div>
            <p className="text-sm text-ink-500">{user?.email}</p>
          </div>
        </div>
        <Segmented
          className="flex-wrap"
          value={tab}
          onChange={(value) => {
            setTab(value)
            void queryClient.invalidateQueries({ queryKey: ['notifications', 'weekly-summary'] })
          }}
          options={[
            { value: 'profile', label: 'Perfil' },
            { value: 'security', label: 'Segurança' },
            { value: 'notifications', label: 'Notificações' },
            { value: 'privacy', label: 'Privacidade' },
            { value: 'account', label: 'Conta' },
          ]}
        />
      </Card>

      {tab === 'profile' ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <div className="flex items-center gap-2">
              <UserRound size={18} className="text-brand-600" />
              <h2 className="text-base font-semibold">Dados pessoais</h2>
            </div>
            <form
              className="mt-4 space-y-4"
              onSubmit={(event: FormEvent) => {
                event.preventDefault()
                setProfileError('')
                if (name.trim().length < 2) {
                  setProfileError('Informe seu nome completo.')
                  return
                }
                profileMutation.mutate()
              }}
            >
              <Field label="Nome" htmlFor="settings-name">
                <Input id="settings-name" value={name} onChange={(event) => setName(event.target.value)} required />
              </Field>
              <Field label="E-mail" hint="O e-mail é usado para login e não pode ser alterado aqui.">
                <Input value={user?.email ?? ''} disabled />
              </Field>
              {profileError ? (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{profileError}</p>
              ) : null}
              <Button type="submit" disabled={profileMutation.isPending}>
                {profileMutation.isPending ? 'Salvando…' : 'Salvar alterações'}
              </Button>
            </form>
          </Card>

          <div className="space-y-4">
            <Card className="h-fit p-5">
              <h2 className="text-base font-semibold">Sua conta</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-500">Plano</dt>
                  <dd className="font-medium">{planLabel(user?.plan)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-500">E-mail verificado</dt>
                  <dd className="font-medium">{user?.emailVerified ? 'Sim' : 'Pendente'}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-500">Tipo</dt>
                  <dd className="font-medium">{user?.type === 'admin' ? 'Administrador' : 'Usuário'}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to="/planos">
                  <Button variant="secondary" size="sm">
                    Ver meu plano
                  </Button>
                </Link>
                <Link to="/privacidade">
                  <Button variant="ghost" size="sm">
                    <ShieldCheck size={14} /> Privacidade
                  </Button>
                </Link>
              </div>
            </Card>

            <SupportWhatsAppCard
              message={`Olá! Sou ${user?.name ?? 'cliente'} e preciso de ajuda com minha conta no DMGo.`}
            />
          </div>
        </div>
      ) : null}

      {tab === 'security' ? (
        <Card className="max-w-xl p-5">
          <div className="flex items-center gap-2">
            <Lock size={18} className="text-brand-600" />
            <h2 className="text-base font-semibold">Alterar senha</h2>
          </div>
          <form
            className="mt-4 space-y-4"
            onSubmit={(event: FormEvent) => {
              event.preventDefault()
              setPasswordError('')
              if (!currentPassword) {
                setPasswordError('Informe sua senha atual.')
                return
              }
              if (newPassword.length < 8) {
                setPasswordError('A nova senha deve ter pelo menos 8 caracteres.')
                return
              }
              if (newPassword !== confirmPassword) {
                setPasswordError('As senhas não conferem.')
                return
              }
              passwordMutation.mutate()
            }}
          >
            <Field label="Senha atual" htmlFor="current-password">
              <PasswordInput
                id="current-password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
              />
            </Field>
            <Field label="Nova senha" htmlFor="new-password" hint="Mínimo de 8 caracteres.">
              <PasswordInput
                id="new-password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                minLength={8}
                required
              />
            </Field>
            <Field label="Confirmar nova senha" htmlFor="confirm-password">
              <PasswordInput
                id="confirm-password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={8}
                required
              />
            </Field>
            {passwordError ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{passwordError}</p>
            ) : null}
            <Button type="submit" disabled={passwordMutation.isPending}>
              {passwordMutation.isPending ? 'Salvando…' : 'Atualizar senha'}
            </Button>
          </form>
          <p className="mt-4 text-xs leading-relaxed text-ink-500">
            Os tokens das contas sociais conectadas ficam criptografados separadamente com AES-256-GCM e nunca são
            exibidos pela API.
          </p>
        </Card>
      ) : null}

      {tab === 'notifications' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Bell size={18} className="text-brand-600" />
              <h2 className="text-base font-semibold">Resumo semanal por e-mail</h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-ink-500">
              Um e-mail curto com as interações da semana, cliques nos links, uso da cota de DMs e a automação que
              mais respondeu. Sem marketing.
            </p>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-ink-300/70 px-3 py-2.5">
              <div>
                <p className="text-sm font-medium text-ink-800">Receber resumo semanal</p>
                <p className="text-xs text-ink-500">Enviado para {user?.email}.</p>
              </div>
              <Switch
                checked={user?.weeklyEmailEnabled === true}
                onChange={(checked) => preferencesMutation.mutate({ weeklyEmailEnabled: checked })}
                disabled={preferencesMutation.isPending}
                label="Receber resumo semanal por e-mail"
              />
            </div>
            {weeklyPreview.data ? (
              <div className="mt-3 rounded-lg bg-canvas p-3 text-xs leading-relaxed text-ink-600">
                <p className="font-semibold text-ink-800">Prévia de agora</p>
                <p className="mt-1">
                  <strong>{formatNumber(weeklyPreview.data.weekInteractions)}</strong> interação(ões) e{' '}
                  <strong>{formatNumber(weeklyPreview.data.weekClicks)}</strong> clique(s) nesta semana.
                </p>
                <p className="mt-1">
                  Cota mensal: <strong>{formatQuotaSafe(weeklyPreview.data.quotaUsed)}</strong> de{' '}
                  <strong>{formatQuotaSafe(weeklyPreview.data.quotaTotal)}</strong> DMs (
                  {formatPercent(weeklyPreview.data.quotaPercent, 0)}).
                </p>
                <p className="mt-1">
                  {weeklyPreview.data.topAutomation
                    ? `Automação destaque: ${weeklyPreview.data.topAutomation.name} (${weeklyPreview.data.topAutomation.count}).`
                    : 'Nenhuma automação com respostas nesta semana.'}
                </p>
              </div>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => sendWeeklyMutation.mutate()}
              disabled={sendWeeklyMutation.isPending}
            >
              <Mail size={14} /> {sendWeeklyMutation.isPending ? 'Enviando…' : 'Enviar resumo agora'}
            </Button>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Mail size={18} className="text-brand-600" />
              <h2 className="text-base font-semibold">Avisos por e-mail</h2>
            </div>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li className="flex gap-2">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-brand-600" /> Confirmação de cadastro e
                redefinição de senha.
              </li>
              <li className="flex gap-2">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-brand-600" /> Aviso quando a conta social
                precisar ser reconectada.
              </li>
              <li className="flex gap-2">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-brand-600" /> Aviso quando a cota mensal de
                DMs estiver perto do limite.
              </li>
            </ul>
            <p className="mt-4 text-[11px] leading-relaxed text-ink-500">
              Enviamos sempre de no-reply@dmgo.com.br. Para suporte, fale com o nosso{' '}
              <a
                href={supportWhatsAppUrl('Olá! Preciso de ajuda com o DMGo.')}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300"
              >
                WhatsApp {SUPPORT_WHATSAPP_DISPLAY}
              </a>
              .
            </p>
          </Card>
        </div>
      ) : null}

      {tab === 'privacy' ? (
        <div className="space-y-4">
          <PrivacySeal variant="full" />

          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">O que guardamos sobre você</h2>
                <p className="mt-1 text-xs text-ink-500">
                  Resumo em tempo real dos dados vinculados à sua conta.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => void downloadMyData()} disabled={downloading}>
                  <FileJson size={14} /> {downloading ? 'Preparando…' : 'Baixar meus dados (JSON)'}
                </Button>
                <Link to="/privacidade">
                  <Button variant="ghost" size="sm">
                    <ShieldCheck size={14} /> Página de privacidade
                  </Button>
                </Link>
              </div>
            </div>

            {privacyQuery.isLoading ? (
              <p className="mt-4 text-xs text-ink-500">Carregando resumo…</p>
            ) : counts ? (
              <>
                <div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    ['Contas', counts.socialAccounts],
                    ['Automações', counts.automations],
                    ['Links', counts.shortLinks],
                    ['Cliques', counts.linkClicks],
                    ['Interações', counts.interactions],
                    ['Logs', counts.logs],
                  ].map(([label, value]) => (
                    <div key={String(label)} className="rounded-lg bg-canvas p-3">
                      <p className="text-[11px] uppercase tracking-wide text-ink-500">{label}</p>
                      <p className="text-lg font-semibold tabular-nums">{formatNumber(Number(value))}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
                  <div className="rounded-lg border border-ink-300/70 p-3">
                    <p className="mb-1 font-semibold text-ink-800">Guardamos na API</p>
                    <ul className="space-y-1 text-ink-600">
                      {(privacyQuery.data?.stored ?? []).map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-ink-300/70 p-3">
                    <p className="mb-1 font-semibold text-ink-800">Não guardamos</p>
                    <ul className="space-y-1 text-ink-600">
                      {(privacyQuery.data?.notStored ?? []).map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </>
            ) : (
              <p className="mt-4 text-xs text-ink-500">Não foi possível carregar o resumo agora.</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-ink-500">
              <Download size={12} /> O JSON inclui conta, contas sociais sem tokens, automações, links, cliques,
              interações, cotas e pedidos.
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'account' ? (
        <div className="space-y-4">
          <Card className="border-red-200 p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle size={18} className="text-red-600" />
              <h2 className="text-base font-semibold text-red-700">Excluir conta</h2>
            </div>
            <p className="mt-2 text-sm text-ink-600">
              Remove seu usuário, contas sociais conectadas, automações, links curtos, cliques, histórico de
              interações e pedidos. Não é possível desfazer.
            </p>
            <Button variant="danger" className="mt-4" onClick={() => setDeleteAccountOpen(true)}>
              <Trash2 size={15} /> Excluir minha conta
            </Button>
          </Card>
        </div>
      ) : null}

      <Modal
        open={deleteAccountOpen}
        onClose={() => {
          setDeleteAccountOpen(false)
          setDeleteConfirm('')
        }}
        title="Excluir conta"
        description="Todos os seus dados serão apagados permanentemente."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setDeleteAccountOpen(false)
                setDeleteConfirm('')
              }}
            >
              Manter conta
            </Button>
            <Button
              variant="danger"
              onClick={() => deleteAccount.mutate()}
              disabled={deleteAccount.isPending || deleteConfirm.trim().toUpperCase() !== 'EXCLUIR'}
            >
              {deleteAccount.isPending ? 'Excluindo…' : 'Confirmar exclusão'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Esta ação é definitiva. Se você tiver acesso à exportação (planos Criador, Pro ou Agência), baixe seus
          dados em <strong className="text-ink-800">Exportar dados</strong> antes de continuar. Você também pode
          baixar uma cópia em JSON na aba Privacidade.
        </p>
        <Field
          label="Confirmação"
          htmlFor="delete-confirm"
          hint="Digite EXCLUIR para liberar o botão de confirmação."
          className="mt-4"
        >
          <Input
            id="delete-confirm"
            autoComplete="off"
            value={deleteConfirm}
            onChange={(event) => setDeleteConfirm(event.target.value)}
            placeholder="EXCLUIR"
          />
        </Field>
      </Modal>
    </div>
  )
}

function formatQuotaSafe(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(Number.isFinite(value) ? value : 0)
}
