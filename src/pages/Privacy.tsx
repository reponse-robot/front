import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Database,
  Download,
  Eye,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
  Workflow,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { planLabel } from '@/lib/catalog'
import { formatNumber } from '@/lib/format'
import { useAuth } from '@/stores/auth'
import { Badge, Button, Card, Skeleton } from '@/components/ui'
import { Logo } from '@/components/Logo'
import { PrivacySeal } from '@/components/PrivacySeal'
import { WhatsAppIcon } from '@/components/SupportWhatsApp'
import { SUPPORT_WHATSAPP_DISPLAY, supportWhatsAppUrl } from '@/lib/support'

export function Privacy() {
  const navigate = useNavigate()
  const { token, user } = useAuth()
  const [showSummary, setShowSummary] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const summaryQuery = useQuery({
    queryKey: ['users', 'privacy'],
    queryFn: api.users.privacy,
    enabled: Boolean(token) && showSummary,
  })

  async function downloadData() {
    if (!token) {
      navigate('/login')
      return
    }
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

  const summary = summaryQuery.data
  const counts = summary?.counts

  return (
    <div className="min-h-full bg-canvas">
      <header className="border-b border-ink-300/70 bg-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link to={token ? '/' : '/login'} aria-label="DMGo">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            {token ? (
              <Link to="/">
                <Button variant="secondary" size="sm">
                  <ArrowLeft size={14} /> Voltar ao painel
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="secondary" size="sm">
                    Entrar
                  </Button>
                </Link>
                <Link to="/assinar">
                  <Button size="sm">Conhecer os planos</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6">
        <div>
          <Badge tone="brand" className="mb-2">
            <ShieldCheck size={12} /> Privacidade em linguagem simples
          </Badge>
          <h1 className="font-display text-2xl font-semibold sm:text-3xl">
            O que o DMGo guarda sobre você
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-600">
            O DMGo responde comentários no Instagram e no Facebook usando apenas as APIs oficiais da Meta. Nunca
            pedimos sua senha do Instagram/Facebook, nunca acessamos sua conta por fora da API oficial e não vendemos
            dados. Abaixo está exatamente o que fica no seu navegador e o que vai para a API.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="p-5">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-100 text-brand-700">
              <Workflow size={19} />
            </span>
            <h2 className="mt-3 text-base font-semibold">1. O que fica no seu navegador</h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li>
                • Sessão de login em <code>dmgo.auth</code>: token JWT, nome, e-mail, tipo e plano do usuário.
              </li>
              <li>
                • Tema claro/escuro em <code>dmgo.theme</code>, salvo somente quando você escolhe (na primeira
                visita seguimos a preferência do sistema).
              </li>
              <li>• Exportações em PDF, CSV e Excel são montadas no seu navegador.</li>
              <li>• Nenhum token de rede social é salvo no navegador.</li>
              <li>
                • As fontes Inter e Sora são carregadas do Google Fonts, o que envia seu IP e user-agent ao Google;
                o DMGo não usa cookies nem rastreadores.
              </li>
            </ul>
            <div className="mt-3 rounded-lg bg-canvas p-3 text-xs text-ink-600">
              <Lock size={13} className="mr-1 inline" /> Chaves locais: <code>dmgo.auth</code> e{' '}
              <code>dmgo.theme</code>.
            </div>
          </Card>

          <Card className="p-5">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
              <Database size={19} />
            </span>
            <h2 className="mt-3 text-base font-semibold">2. O que vai para a API</h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li>• Nome, e-mail e senha (criptografada com hash) da sua conta.</li>
              <li>• Contas sociais conectadas: ID externo, @usuário e token criptografado.</li>
              <li>• Automações, links curtos, cliques e histórico de interações.</li>
              <li>• Plano atual, cota mensal e status da assinatura.</li>
            </ul>
            <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">
              <KeyRound size={13} className="mr-1 inline" /> Tokens das contas sociais são criptografados com
              AES-256-GCM e nunca são devolvidos pela API.
            </div>
          </Card>

          <Card className="p-5">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-red-100 text-red-700">
              <Trash2 size={19} />
            </span>
            <h2 className="mt-3 text-base font-semibold">3. Como apagar tudo</h2>
            <p className="mt-3 text-sm text-ink-600">
              Na página de configurações você exclui sua conta e todos os dados vinculados de uma vez, sem desfazer.
            </p>
            <p className="mt-2 text-sm text-ink-600">
              Para limpar só o que está no navegador, saia da conta e limpe os dados do site nas configurações do
              navegador.
            </p>
            <div className="mt-3">
              {token ? (
                <Button variant="danger" size="sm" onClick={() => navigate('/configuracoes?tab=account')}>
                  <Trash2 size={14} /> Ir para excluir conta
                </Button>
              ) : (
                <Link to="/login" className="text-sm font-medium text-brand-700 underline">
                  Entrar na conta
                </Link>
              )}
            </div>
          </Card>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card className="p-5">
            <h2 className="text-base font-semibold">Conexão oficial com a Meta</h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li>• Webhooks assinados (HMAC-SHA256) validados com o segredo do app da Meta.</li>
              <li>• Respostas públicas e DMs enviadas somente via Graph API oficial.</li>
              <li>• Um bloqueio de loop evita que a automação responda a si mesma.</li>
              <li>• Cada conta tem cooldown configurável para evitar respostas repetidas.</li>
            </ul>
          </Card>
          <Card className="p-5">
            <h2 className="text-base font-semibold">Cliques e IP</h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li>• Cada acesso a um link curto é contado para gerar estatísticas.</li>
              <li>• O IP do visitante nunca é armazenado: guardamos apenas um hash com salt.</li>
              <li>• Guardamos o navegador (user-agent) e a origem (referer), quando enviados.</li>
              <li>• Você pode apagar um link e seus cliques a qualquer momento.</li>
            </ul>
          </Card>
        </div>

        <PrivacySeal variant="full" />

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Seus dados são seus (LGPD)</h2>
              <p className="mt-1 text-sm text-ink-600">
                Baixe uma cópia completa em JSON ou veja a contagem do que está guardado na sua conta.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => void downloadData()} disabled={downloading}>
                <Download size={14} /> {downloading ? 'Preparando…' : 'Baixar meus dados'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (!token) {
                    navigate('/login')
                    return
                  }
                  setShowSummary((current) => !current)
                }}
              >
                <Eye size={14} /> {showSummary ? 'Ocultar o que você guarda' : 'Ver o que você guarda sobre mim'}
              </Button>
            </div>
          </div>

          {showSummary && token ? (
            <div className="mt-4">
              {summaryQuery.isLoading ? (
                <Skeleton className="h-36" />
              ) : summary ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-ink-600">
                    <span className="font-medium text-ink-900">{summary.user?.name}</span>
                    <span>· {summary.user?.email}</span>
                    <Badge tone="neutral">{planLabel(summary.user?.plan ?? user?.plan)}</Badge>
                  </div>
                  {counts ? (
                    <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                      {[
                        ['Contas sociais', counts.socialAccounts],
                        ['Automações', counts.automations],
                        ['Links curtos', counts.shortLinks],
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
                  ) : null}
                  <div className="grid gap-4 text-xs sm:grid-cols-2">
                    <div className="rounded-lg border border-ink-300/70 p-3">
                      <p className="mb-1 font-semibold text-ink-800">Guardamos na API</p>
                      <ul className="space-y-1 text-ink-600">
                        {(summary.stored ?? []).map((item) => (
                          <li key={item}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-ink-300/70 p-3">
                      <p className="mb-1 font-semibold text-ink-800">Não guardamos</p>
                      <ul className="space-y-1 text-ink-600">
                        {(summary.notStored ?? []).map((item) => (
                          <li key={item}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-ink-500">Não foi possível carregar o resumo agora.</p>
              )}
            </div>
          ) : null}
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">Termos em linguagem simples</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-600">
            <li>• O DMGo automatiza respostas a comentários e DMs no Instagram e Facebook usando APIs oficiais.</li>
            <li>• O TikTok está em beta e será liberado quando a integração oficial estiver disponível.</li>
            <li>• O uso está sujeito à cota mensal de execuções (comentários processados) do seu plano e às políticas da Meta.</li>
            <li>• Você pode pedir a exportação ou a exclusão dos seus dados a qualquer momento.</li>
            <li>
              • Dúvidas sobre privacidade:{' '}
              <a
                href={supportWhatsAppUrl('Olá! Tenho uma dúvida sobre privacidade e meus dados no DMGo.')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300"
              >
                <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp {SUPPORT_WHATSAPP_DISPLAY}
              </a>
              .
            </li>
          </ul>
        </Card>

        <p className="pb-6 text-center text-xs text-ink-400">
          DMGo · Comentou, chegou na DM. ·{' '}
          {user?.email ? `Sessão de ${user.email}` : 'Automação de comentários para criadores'}
        </p>
      </main>
    </div>
  )
}
