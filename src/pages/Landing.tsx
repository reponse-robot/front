import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  BarChart3,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  Heart,
  Instagram,
  Link2,
  Lock,
  MessageCircle,
  MessageCircleHeart,
  MousePointerClick,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react'
import { api } from '@/lib/api'
import { planCtaHref } from '@/lib/checkout'
import { formatCurrency } from '@/lib/format'
import { formatQuota } from '@/lib/catalog'
import { SUPPORT_WHATSAPP_DISPLAY, supportWhatsAppUrl } from '@/lib/support'
import { useAuth } from '@/stores/auth'
import type { Plan } from '@/types'
import { Logo } from '@/components/Logo'
import { WhatsAppFloatingButton, WhatsAppIcon } from '@/components/SupportWhatsApp'

const FALLBACK_PLANS: Plan[] = [
  {
    id: 'criador',
    code: 'criador',
    name: 'Criador',
    tagline: 'Para começar a responder todo comentário no automático.',
    priceMonthly: 29.9,
    monthlyQuota: 3_000,
    maxSocialAccounts: 1,
    highlight: false,
    active: true,
    position: 0,
    features: [
      '3.000 execuções por mês',
      '1 conta Instagram ou Facebook conectada',
      'Automações ilimitadas de comentário → resposta pública + DM',
      'Post específico por link ou seletor de posts recentes',
      'Links curtos com contagem de cliques',
      'Spintax, cooldown e loja de serviços incluídos',
    ],
    resources: {
      automations: true,
      socialAccounts: true,
      shortLinks: true,
      analytics: false,
      tiktokBeta: false,
      store: true,
      broadcasts: false,
      exportData: false,
    },
  },
  {
    id: 'pro',
    code: 'pro',
    name: 'Pro',
    tagline: 'Para criadores e negócios que já vivem de Instagram.',
    priceMonthly: 69.9,
    monthlyQuota: 15_000,
    maxSocialAccounts: 3,
    highlight: true,
    active: true,
    position: 1,
    features: [
      'Tudo do Criador',
      '15.000 execuções por mês',
      'Até 3 contas sociais conectadas',
      'Relatórios avançados e exportação completa',
      'Disparos em lote em ritmo seguro (lotes de até 100, intervalo estimado de 15 a 30 min)',
      'Ideal para criadores em crescimento',
    ],
    resources: {
      automations: true,
      socialAccounts: true,
      shortLinks: true,
      analytics: true,
      tiktokBeta: false,
      store: true,
      broadcasts: true,
      exportData: true,
    },
  },
  {
    id: 'agencia',
    code: 'agencia',
    name: 'Agência',
    tagline: 'Para quem gerencia várias contas e lançamentos.',
    priceMonthly: 149.9,
    monthlyQuota: 100_000,
    maxSocialAccounts: 5,
    highlight: false,
    active: true,
    position: 2,
    features: [
      'Tudo do Pro',
      '100.000 execuções por mês',
      'Até 5 contas de clientes em um só painel',
      'Relatórios avançados e exportação completa',
      'Disparos em lote em ritmo seguro (lotes de até 100, intervalo estimado de 15 a 30 min)',
      'Ideal para agências e gestão de múltiplas contas',
    ],
    resources: {
      automations: true,
      socialAccounts: true,
      shortLinks: true,
      analytics: true,
      tiktokBeta: false,
      store: true,
      broadcasts: true,
      exportData: true,
    },
  },
]

const PAINS = [
  {
    quote: '“Quero o link!” — e você respondendo um por um enquanto o Reel viraliza.',
    detail: 'Cada minuto sem resposta é alguém que esquece o que pediu e sai do perfil.',
  },
  {
    quote: '“Comentei de madrugada…” — quando você abre o direct, a vontade já passou.',
    detail: 'A DM chega tarde e o link que era para ser clique vira só um “depois eu vejo”.',
  },
  {
    quote: '“O link está na bio.” — e a maioria nunca volta ao perfil para procurar.',
    detail: 'Quem comentou queria o conteúdo ali, na conversa. Não em mais um passo.',
  },
  {
    quote: 'Muito comentário, pouca conversa — engajamento que não vira venda.',
    detail: 'Sem uma resposta rápida no direct, o comentário fica só no feed.',
  },
]

const STEPS = [
  {
    icon: Instagram,
    title: 'Conecte sua conta',
    text: 'Entre com o login oficial da Meta e conecte seu Instagram profissional ou Página do Facebook. Sem senha do Instagram e com token criptografado.',
  },
  {
    icon: Bot,
    title: 'Monte a automação em minutos',
    text: 'Escolha a conta, o post específico (colando o link ou selecionando dos recentes) ou todos os posts. Defina a palavra-chave e escreva a resposta pública e a DM — com variações e link rastreado.',
  },
  {
    icon: Send,
    title: 'Comentou, chegou na DM',
    text: 'Quem comentar recebe resposta pública e a mensagem privada com o seu link em segundos. Acompanhe execuções, respostas e cliques no painel, 24 horas por dia.',
  },
]

const FEATURES = [
  {
    icon: MessageCircleHeart,
    title: 'Resposta pública + DM',
    text: 'Responda no comentário e envie a mensagem privada com o seu link. Escolha os dois ou só um deles.',
  },
  {
    icon: Zap,
    title: 'Palavra-chave ou qualquer comentário',
    text: 'Dispare só quando o comentário contiver uma das palavras escolhidas — ou responda todos os comentários de um post.',
  },
  {
    icon: Link2,
    title: 'Post específico sem caçar ID',
    text: 'Cole o link do post ou Reel e a gente identifica o post. Ou selecione direto dos últimos posts da conta.',
  },
  {
    icon: Sparkles,
    title: 'Spintax humanizado',
    text: 'Use variações como {Oi|Olá} para não repetir sempre a mesma frase e manter a conversa natural.',
  },
  {
    icon: MousePointerClick,
    title: 'Links curtos rastreados',
    text: 'Crie links curtos e veja quantas pessoas clicaram em cada um. Ideal para medir o que converte.',
  },
  {
    icon: Send,
    title: 'Disparos em lote com ritmo seguro',
    text: 'Pro e Agência: envie uma mensagem para os contatos que já interagiram com sua conta em lotes de até 100, com intervalo estimado de 15 a 30 minutos conforme o fluxo da sua conta, fila FIFO e pausa automática se a cota acabar.',
  },
  {
    icon: Clock,
    title: 'Cooldown por pessoa',
    text: 'Evite mandar a mesma DM várias vezes para quem comenta repetido dentro de uma janela de tempo.',
  },
  {
    icon: BarChart3,
    title: 'Relatórios que mostram o que funciona',
    text: 'Pro e Agência: séries diárias, ranking de automações, links com mais cliques e desempenho por plataforma.',
  },
  {
    icon: Download,
    title: 'Exportação completa',
    text: 'Pro e Agência: baixe seus dados e resultados em PDF, CSV e Excel quando quiser.',
  },
  {
    icon: ShieldCheck,
    title: 'Segurança e LGPD',
    text: 'APIs oficiais da Meta, tokens criptografados, IP dos cliques só em hash e exclusão da conta quando você quiser.',
  },
]

const INCLUDED_ALL_PLANS = [
  'Automações ilimitadas',
  'Resposta pública + DM',
  'Palavras-chave ou qualquer comentário',
  'Post específico por link ou seletor',
  'Spintax e cooldown por pessoa',
  'Links curtos com cliques',
  'Loja de serviços',
]

const FAQ = [
  {
    q: 'O que conta como uma execução?',
    a: 'Cada comentário processado pelo DMGo conta como 1 execução, seja para enviar só a resposta pública, só a DM ou os dois. O limite do seu plano é a quantidade de comentários respondidos por mês.',
  },
  {
    q: 'O que acontece se eu passar do limite mensal?',
    a: 'As automações pausam novas respostas quando a cota chega a 100% e voltam a funcionar no próximo ciclo. Nada é cobrado por excesso: você nunca recebe uma fatura surpresa. Se precisar continuar no mesmo mês, é só fazer upgrade.',
  },
  {
    q: 'É assinatura? Tem fidelidade?',
    a: 'Sim, é uma assinatura mensal processada pela Cakto. Não há fidelidade: para cancelar ou trocar de plano, fale com o suporte. O acesso continua liberado até o fim do período já pago.',
  },
  {
    q: 'Preciso ter muitos seguidores para começar?',
    a: 'Não. O DMGo funciona em qualquer fase da conta. Ele costuma dar mais resultado quando você já publica posts ou Reels com uma chamada do tipo “comente QUERO para receber o link”.',
  },
  {
    q: 'É seguro para minha conta do Instagram?',
    a: 'Usamos apenas as APIs oficiais da Meta (Graph API), com login oficial e tokens criptografados. Não pedimos sua senha do Instagram e não usamos bots de navegador. Nenhuma ferramenta consegue prometer imunidade a decisões da Meta; por isso seguimos os limites e boas práticas da plataforma.',
  },
  {
    q: 'Funciona em anúncios e posts impulsionados?',
    a: 'Sim, para posts e Reels da conta — inclusive os que você impulsionar. Criativos “dark”, que existem apenas dentro do Gerenciador de Anúncios, podem não aparecer no seletor de posts; nesse caso crie uma automação sem post específico para valer em todos os posts.',
  },
  {
    q: 'Posso conectar mais de uma conta?',
    a: 'Sim. O plano Criador inclui 1 conta, o Pro até 3 contas e a Agência até 5 contas no mesmo painel — ideal para quem gerencia clientes ou vários perfis.',
  },
  {
    q: 'Dá para disparar uma mensagem para todos os seguidores?',
    a: 'A API oficial da Meta não entrega a lista completa de seguidores nem permite enviar DM para quem nunca interagiu. O disparo em lote (planos Pro e Agência) envia para os contatos elegíveis que já interagiram com a sua conta — comentaram e receberam resposta/DM. Os envios saem em lotes de até 100 contatos, com intervalo estimado de 15 a 30 minutos conforme o fluxo da sua conta (não tudo de uma vez). Cada DM consome 1 execução da cota e você pode pausar ou cancelar. Use apenas para quem espera receber.',
  },
  {
    q: 'Como funcionam meus dados e a privacidade?',
    a: 'Seus dados ficam vinculados à sua conta e nunca são vendidos. Você pode exportar as informações (nos planos Pro e Agência), consultar o resumo de privacidade e excluir sua conta quando quiser, conforme a LGPD.',
  },
  {
    q: 'Como faço para começar?',
    a: 'Escolha um plano e finalize a contratação no checkout da Cakto. Após a compra, sua conta é criada automaticamente e os dados de acesso são enviados para o seu e-mail. Depois é só conectar seu Instagram ou Facebook no painel e criar sua primeira automação — você pode começar por um modelo pronto e ajustar o texto.',
  },
]

function formatHours(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: value >= 100 ? 0 : 1,
  }).format(value)
}

export function Landing() {
  const token = useAuth((state) => state.token)
  const [comments, setComments] = useState(800)
  const [simulatorTouched, setSimulatorTouched] = useState(false)

  const plansQuery = useQuery({
    queryKey: ['catalog', 'plans'],
    queryFn: () => api.catalog.plans(),
    staleTime: 60_000,
  })

  const plans = useMemo(() => {
    const list = plansQuery.data && plansQuery.data.length > 0 ? plansQuery.data : FALLBACK_PLANS
    return [...list]
      .filter((plan) => plan.code !== 'free')
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || a.priceMonthly - b.priceMonthly)
      .slice(0, 3)
  }, [plansQuery.data])

  const minPrice = useMemo(() => Math.min(...plans.map((plan) => plan.priceMonthly)), [plans])
  const maxQuota = useMemo(() => Math.max(...plans.map((plan) => plan.monthlyQuota)), [plans])

  const recommendedPlan = useMemo(
    () =>
      [...plans]
        .sort((a, b) => a.monthlyQuota - b.monthlyQuota)
        .find((plan) => comments <= plan.monthlyQuota) ?? null,
    [plans, comments],
  )

  const savedHours = (comments * 2) / 60

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'DMGo — Comentou, chegou na DM. | Automação de comentários para Instagram e Facebook'
    const description = document.querySelector('meta[name="description"]')
    const previousDescription = description?.getAttribute('content') ?? null
    description?.setAttribute(
      'content',
      'Transforme comentários em DMs automaticamente: resposta pública e mensagem privada com seu link no Instagram e Facebook. Planos a partir de R$ 39,90/mês, sem fidelidade.',
    )
    return () => {
      document.title = previousTitle
      if (description && previousDescription !== null) description.setAttribute('content', previousDescription)
    }
  }, [])

  function planHref(plan: Plan): string {
    if (token) return '/planos'
    return planCtaHref(plan)
  }

  function planCtaLabel(plan: Plan): string {
    if (token) return 'Ver meu plano'
    if (plan.highlight) return `Assinar o ${plan.name}`
    return `Começar no ${plan.name}`
  }

  return (
    <div className="min-h-screen scroll-smooth bg-canvas pb-24 text-ink-900 md:pb-0">
      {/* Cabeçalho fixo */}
      <header className="sticky top-0 z-40 border-b border-ink-300/60 bg-canvas/85 backdrop-blur supports-[backdrop-filter]:bg-canvas/75">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/assinar" aria-label="DMGo — página inicial" className="shrink-0">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-ink-600 md:flex" aria-label="Navegação principal">
            <a className="transition-colors hover:text-ink-900" href="#problema">
              O problema
            </a>
            <a className="transition-colors hover:text-ink-900" href="#como-funciona">
              Como funciona
            </a>
            <a className="transition-colors hover:text-ink-900" href="#recursos">
              Recursos
            </a>
            <a className="transition-colors hover:text-ink-900" href="#planos">
              Planos
            </a>
            <a className="transition-colors hover:text-ink-900" href="#duvidas">
              Dúvidas
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {token ? (
              <Link
                to="/"
                className="inline-flex h-10 items-center rounded-lg px-3 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-300/20 hover:text-ink-900"
              >
                Ir para o painel
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-10 items-center rounded-lg px-3 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-300/20 hover:text-ink-900"
              >
                Entrar
              </Link>
            )}
            <a
              href="#planos"
              className="inline-flex h-10 items-center rounded-lg bg-brand-600 px-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 sm:px-4"
            >
              Ver planos
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(65%_60%_at_88%_0%,rgba(13,148,136,0.16),transparent_70%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-accent-200/40 blur-3xl"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-10 sm:px-6 sm:pb-16 sm:pt-14 lg:grid-cols-[1.03fr_0.97fr] lg:gap-12 lg:pb-24 lg:pt-20">
          <div className="text-center lg:text-left">
            <p className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-800 sm:text-xs">
              <Sparkles size={13} /> Comentou, chegou na DM.
            </p>

            <h1 className="mt-5 font-display text-[2rem] font-bold leading-[1.1] tracking-tight text-ink-900 sm:text-5xl lg:text-[3.4rem]">
              Seu comentário vira <span className="brand-gradient-text">resposta pública</span> e{' '}
              <span className="brand-gradient-text">DM com o link</span> no automático.
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-ink-600 sm:text-lg lg:mx-0">
              O DMGo escuta os comentários dos seus posts e Reels, responde em público e envia a DM certa em
              segundos. Funciona 24h com as APIs oficiais da Meta — sem pedir a senha do seu Instagram.
            </p>

            <div className="mt-7 grid gap-3 sm:flex sm:flex-wrap sm:items-center">
              <a
                href="#planos"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 py-3.5 text-base font-semibold text-white shadow-card transition-colors hover:bg-brand-700 sm:w-auto"
              >
                Quero vender no automático <ArrowRight size={18} />
              </a>
              <a
                href="#como-funciona"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-ink-300 bg-surface px-6 py-3.5 text-base font-semibold text-ink-800 transition-colors hover:bg-ink-300/20 sm:w-auto"
              >
                Ver como funciona
              </a>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-ink-500 sm:text-sm lg:justify-start">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={15} className="text-brand-600" /> API oficial da Meta
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CreditCard size={15} className="text-brand-600" /> Planos a partir de {formatCurrency(minPrice)}/mês
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-brand-600" /> Sem fidelidade
              </span>
            </div>
          </div>

          {/* Ilustração principal */}
          <div className="relative mx-auto w-full max-w-[420px] lg:max-w-none">
            <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#071a2b] shadow-float">
              <img
                src="/vendas/hero-dmgo.webp"
                alt="Robô do DMGo segurando um celular com respostas e DMs automáticas"
                className="aspect-[4/5] w-full object-cover"
                width={1280}
                height={1600}
                fetchPriority="high"
                draggable={false}
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#071a2b]/70 to-transparent" />
            </div>

            <div className="absolute -left-2 top-5 hidden items-center gap-2 rounded-xl border border-white/15 bg-[#0e2a3d]/90 px-3 py-2 text-xs font-medium text-white shadow-lg backdrop-blur sm:flex">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-500/25 text-brand-300">
                <Heart size={14} />
              </span>
              Resposta pública enviada
            </div>
            <div className="absolute -right-2 bottom-6 hidden items-center gap-2 rounded-xl border border-white/15 bg-[#0e2a3d]/90 px-3 py-2 text-xs font-medium text-white shadow-lg backdrop-blur sm:flex">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-orange-400/25 text-orange-300">
                <Send size={14} />
              </span>
              DM entregue com o link
            </div>
          </div>
        </div>
      </section>

      {/* Problema */}
      <section id="problema" className="scroll-mt-20 bg-[#071a2b] py-14 text-brand-50 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-300">O problema</p>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold leading-tight text-white sm:text-4xl">
            Todo comentário sem resposta é uma venda que esfria.
          </h2>

          <div className="mt-8 grid gap-3 sm:mt-10 sm:grid-cols-2 sm:gap-4">
            {PAINS.map((pain) => (
              <blockquote
                key={pain.quote}
                className="rounded-2xl border border-white/10 bg-white/[0.05] p-4 sm:p-5"
              >
                <p className="text-sm font-medium leading-relaxed text-white sm:text-base">{pain.quote}</p>
                <p className="mt-2 text-xs leading-relaxed text-brand-100/75 sm:text-sm">{pain.detail}</p>
              </blockquote>
            ))}
          </div>

          <p className="mt-8 max-w-3xl text-base leading-relaxed text-brand-100 sm:text-lg">
            O DMGo entra exatamente nesse intervalo: quem comentou recebe uma resposta pública na hora e a DM
            com o conteúdo que pediu — com a sua voz, o seu link e o seu ritmo.
          </p>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="scroll-mt-20 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">Como funciona</p>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
            Do comentário à DM em três passos.
          </h2>

          <div className="mt-8 grid gap-4 md:mt-10 md:grid-cols-3 md:gap-6">
            {STEPS.map((step, index) => (
              <div key={step.title} className="relative rounded-2xl border border-ink-300/60 bg-surface p-5 sm:p-6">
                <span className="absolute right-5 top-4 font-display text-4xl font-bold text-ink-300/70">
                  {index + 1}
                </span>
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <step.icon size={21} />
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold text-ink-900">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{step.text}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid items-center gap-6 rounded-3xl border border-ink-300/60 bg-surface p-4 sm:p-6 lg:mt-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8 lg:p-8">
            <div className="overflow-hidden rounded-2xl bg-[#071a2b]">
              <img
                src="/vendas/fluxo-dmgo.webp"
                alt="Fluxo do DMGo: comentário com coração, robô respondendo e celular com DM e link"
                className="aspect-[16/9] w-full object-cover"
                width={1600}
                height={900}
                loading="lazy"
                draggable={false}
              />
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-ink-900">
                Comentou → resposta pública → DM com link.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                A fila do DMGo processa cada comentário em ordem e com idempotência: o mesmo evento não gera
                resposta duplicada, e falhas temporárias da Meta têm retentativa automática.
              </p>
              <ul className="mt-4 space-y-2.5">
                {[
                  'Use palavras-chave como “quero”, “link” ou “cupom”',
                  'Escolha responder só em público, só na DM ou os dois',
                  'Personalize com {{nome}}, {{username}} e {{link}}',
                  'Ative um cooldown para não repetir DM para a mesma pessoa',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-ink-700">
                    <Check size={16} className="mt-0.5 shrink-0 text-brand-600" /> {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Recursos */}
      <section id="recursos" className="scroll-mt-20 border-y border-ink-300/60 bg-surface/60 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">Recursos</p>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
            Tudo o que você precisa para vender no direct.
          </h2>

          <div className="mt-8 grid gap-5 sm:mt-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-8">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="flex gap-3.5">
                <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <feature.icon size={18} />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-ink-900 sm:text-base">{feature.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-600">{feature.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 rounded-2xl border border-brand-200 bg-brand-50 p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Sparkles size={17} className="text-brand-700" />
              <h3 className="font-display text-base font-semibold text-brand-900">Incluído em todos os planos</h3>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {INCLUDED_ALL_PLANS.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-surface px-3 py-1.5 text-xs font-medium text-brand-900"
                >
                  <Check size={13} className="text-brand-600" /> {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Simulador */}
      <section id="simulador" className="scroll-mt-20 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">Simulador</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
              Quantas respostas você deixa na mesa?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-600 sm:text-base">
              Arraste para estimar o volume de comentários com a sua palavra-chave por mês e veja o plano indicado.
            </p>
          </div>

          <div className="mt-8 grid overflow-hidden rounded-3xl border border-ink-300/60 bg-surface shadow-card lg:grid-cols-[1.1fr_0.9fr]">
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <label htmlFor="simulator-comments" className="text-sm font-semibold text-ink-800">
                  Comentários com a palavra-chave por mês
                </label>
                <span className="rounded-lg bg-brand-50 px-2.5 py-1 font-display text-lg font-semibold tabular-nums text-brand-800">
                  {formatQuota(comments)}
                </span>
              </div>

              <input
                id="simulator-comments"
                type="range"
                min={100}
                max={20000}
                step={100}
                value={comments}
                onChange={(event) => {
                  setSimulatorTouched(true)
                  setComments(Number(event.target.value))
                }}
                className="mt-4 h-11 w-full cursor-pointer accent-brand-600"
                aria-valuetext={`${formatQuota(comments)} comentários por mês`}
              />
              <div className="flex justify-between text-[11px] text-ink-500">
                <span>100</span>
                <span>10.000</span>
                <span>20.000</span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {[300, 800, 2500, 10000].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setSimulatorTouched(true)
                      setComments(value)
                    }}
                    className={
                      comments === value
                        ? 'min-h-10 rounded-lg border border-brand-500 bg-brand-50 px-3 text-xs font-semibold text-brand-800'
                        : 'min-h-10 rounded-lg border border-ink-300 bg-canvas px-3 text-xs font-medium text-ink-600 transition-colors hover:border-brand-300 hover:text-brand-800'
                    }
                  >
                    {formatQuota(value)}/mês
                  </button>
                ))}
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-canvas p-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                    <MessageCircle size={13} className="text-brand-600" /> Respostas automáticas
                  </p>
                  <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink-900">
                    {formatQuota(comments)}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-500">comentários respondidos por mês</p>
                </div>
                <div className="rounded-xl bg-canvas p-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                    <Clock size={13} className="text-brand-600" /> Tempo poupado
                  </p>
                  <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink-900">
                    ~{formatHours(savedHours)} h
                  </p>
                  <p className="mt-0.5 text-xs text-ink-500">estimando 2 min por resposta manual</p>
                </div>
              </div>
            </div>

            <div className="relative flex flex-col justify-between overflow-hidden bg-[#071a2b] p-5 text-white sm:p-7">
              <div
                aria-hidden
                className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-500/30 blur-3xl"
              />
              <div className="relative">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-300">
                  Plano indicado
                </p>
                {recommendedPlan ? (
                  <>
                    <p className="mt-2 font-display text-3xl font-semibold">{recommendedPlan.name}</p>
                    <p className="mt-1 text-sm text-brand-100/85">{recommendedPlan.tagline}</p>
                    <p className="mt-4 flex items-baseline gap-1">
                      <span className="font-display text-3xl font-bold">{formatCurrency(recommendedPlan.priceMonthly)}</span>
                      <span className="text-sm text-brand-100/70">/mês</span>
                    </p>
                    <div className="mt-4 space-y-2 text-sm text-brand-50/90">
                      <p className="flex items-center gap-2">
                        <Zap size={15} className="text-orange-300" /> {formatQuota(recommendedPlan.monthlyQuota)} execuções/mês
                      </p>
                      <p className="flex items-center gap-2">
                        <Users size={15} className="text-orange-300" /> Até {recommendedPlan.maxSocialAccounts} conta(s) conectada(s)
                      </p>
                      <p className="flex items-center gap-2">
                        <CheckCircle2 size={15} className="text-orange-300" /> Seu volume de {formatQuota(comments)} comentários cabe neste plano
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-2 font-display text-2xl font-semibold">Volume acima de {formatQuota(maxQuota)}</p>
                    <p className="mt-2 text-sm leading-relaxed text-brand-100/85">
                      Para volumes acima do plano Agência, fale com a gente no WhatsApp{' '}
                      <a
                        href={supportWhatsAppUrl('Olá! Quero automatizar mais de 100.000 comentários por mês no DMGo.')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-white underline"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5" /> {SUPPORT_WHATSAPP_DISPLAY}
                      </a>{' '}
                      e montamos uma condição sob medida.
                    </p>
                  </>
                )}
              </div>

              <div className="relative mt-6">
                {recommendedPlan ? (
                  <a
                    href="#planos"
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#071a2b] transition-colors hover:bg-brand-50"
                  >
                    Ver o plano {recommendedPlan.name} <ArrowRight size={16} />
                  </a>
                ) : (
                  <a
                    href={supportWhatsAppUrl('Quero automatizar mais de 100.000 comentários por mês no DMGo.')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#071a2b] transition-colors hover:bg-brand-50"
                  >
                    <WhatsAppIcon className="h-4 w-4 text-[#128C7E]" /> Falar com o suporte <ArrowRight size={16} />
                  </a>
                )}
                <p className="mt-3 text-[11px] leading-relaxed text-brand-100/60">
                  Simulação simples para estimar volume. 1 execução = 1 comentário processado (resposta pública e/ou DM).
                  Não é garantia de vendas.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Planos */}
      <section id="planos" className="scroll-mt-20 border-y border-ink-300/60 bg-surface/70 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">Planos</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
              Três planos simples. Todos pagos, todos completos para operar.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-600 sm:text-base">
              Sem plano gratuito e sem pegadinha: você escolhe o volume que precisa, paga em reais e pode mudar de
              plano quando quiser.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:mt-12 lg:grid-cols-3 lg:gap-5">
            {plans.map((plan) => {
              const isRecommended = simulatorTouched && recommendedPlan?.code === plan.code
              return (
                <div
                  key={plan.id}
                  className={
                    plan.highlight
                      ? 'relative flex flex-col rounded-3xl border-2 border-brand-500 bg-surface p-5 shadow-float sm:p-6'
                      : 'relative flex flex-col rounded-3xl border border-ink-300/70 bg-surface p-5 sm:p-6'
                  }
                >
                  {plan.highlight ? (
                    <span className="absolute -top-3 left-5 rounded-full bg-brand-600 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                      Mais escolhido
                    </span>
                  ) : null}
                  {isRecommended && !plan.highlight ? (
                    <span className="absolute -top-3 left-5 rounded-full bg-ink-900 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                      Indicado para você
                    </span>
                  ) : null}

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-ink-900">{plan.name}</h3>
                      <p className="mt-1 text-sm text-ink-500">{plan.tagline}</p>
                    </div>
                    {isRecommended && plan.highlight ? (
                      <span className="rounded-full bg-ink-900 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
                        Indicado
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-5 flex items-baseline gap-1">
                    <span className="font-display text-4xl font-bold tracking-tight text-ink-900">
                      {formatCurrency(plan.priceMonthly)}
                    </span>
                    <span className="text-sm text-ink-500">/mês</span>
                  </p>
                  <p className="mt-1 text-xs text-ink-500">Assinatura mensal · cancele quando quiser</p>

                  <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 font-semibold text-brand-800">
                      <Zap size={11} /> {formatQuota(plan.monthlyQuota)} execuções/mês
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2.5 py-1 font-semibold text-accent-800">
                      <Users size={11} /> {plan.maxSocialAccounts} conta(s)
                    </span>
                  </div>

                  <a
                    href={planHref(plan)}
                    className={
                      plan.highlight
                        ? 'mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700'
                        : 'mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-ink-300 bg-surface px-4 py-3 text-sm font-semibold text-ink-800 transition-colors hover:bg-ink-300/20'
                    }
                  >
                    {planCtaLabel(plan)} <ArrowRight size={16} />
                  </a>

                  <ul className="mt-5 flex-1 space-y-2.5">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-sm leading-snug text-ink-700">
                        <Check size={16} className="mt-0.5 shrink-0 text-brand-600" /> {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-ink-300/60 bg-surface p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink-900">
                <Zap size={16} className="text-brand-600" /> Cota transparente
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
                1 execução = 1 comentário processado (resposta pública e/ou DM). Você acompanha o uso no painel.
              </p>
            </div>
            <div className="rounded-2xl border border-ink-300/60 bg-surface p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink-900">
                <Lock size={16} className="text-brand-600" /> Sem cobrança surpresa
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
                Ao atingir o limite, novas respostas pausam até o próximo ciclo ou upgrade. Sem fatura por excesso.
              </p>
            </div>
            <div className="rounded-2xl border border-ink-300/60 bg-surface p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink-900">
                <CreditCard size={16} className="text-brand-600" /> Pagamento pela Cakto
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
                Assinatura mensal em reais, sem fidelidade. Cartão ou Pix conforme as opções do checkout.
              </p>
            </div>
          </div>

          <p className="mt-4 text-center text-xs leading-relaxed text-ink-500">
            Já tem uma conta?{' '}
            <Link to={token ? '/planos' : '/login'} className="font-semibold text-brand-700 underline-offset-2 hover:underline">
              {token ? 'Acesse “Meu plano”' : 'Entre para assinar'}
            </Link>
            . Dúvidas antes de assinar? Fale com{' '}
            <a
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300"
              href={supportWhatsAppUrl('Olá! Tenho uma dúvida antes de assinar o DMGo.')}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon className="h-3.5 w-3.5" /> {SUPPORT_WHATSAPP_DISPLAY}
            </a>
            .
          </p>
        </div>
      </section>

      {/* Dúvidas */}
      <section id="duvidas" className="scroll-mt-20 py-14 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">Dúvidas</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
              O que costumam perguntar antes de assinar.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-600">
              Ficou algo de fora? Chame a gente no{' '}
              <a
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300"
                href={supportWhatsAppUrl('Olá! Fiquei com uma dúvida sobre o DMGo.')}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp {SUPPORT_WHATSAPP_DISPLAY}
              </a>{' '}
              — respondemos em português.
            </p>
          </div>

          <div className="divide-y divide-ink-300/60 overflow-hidden rounded-2xl border border-ink-300/60 bg-surface">
            {FAQ.map((item) => (
              <details key={item.q} className="group">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 text-sm font-semibold text-ink-900 sm:px-5">
                  <span>{item.q}</span>
                  <span className="shrink-0 text-xl font-normal leading-none text-ink-400 transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="px-4 pb-4 text-sm leading-relaxed text-ink-600 sm:px-5">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Fechamento */}
      <section className="relative overflow-hidden bg-[#071a2b] py-14 text-brand-50 sm:py-20">
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-0 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-brand-500/25 blur-3xl"
        />
        <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-brand-100">
            <Sparkles size={13} className="text-orange-300" /> Comentou, chegou na DM.
          </p>
          <h2 className="mt-5 font-display text-3xl font-semibold leading-tight text-white sm:text-4xl">
            Seu próximo comentário pode virar uma conversa no direct.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-brand-100/85 sm:text-base">
            Escolha seu plano, conecte sua conta e deixe o DMGo responder por você — inclusive enquanto você grava
            o próximo Reel.
          </p>
          <div className="mt-7 grid gap-3 sm:flex sm:flex-wrap sm:justify-center">
            <a
              href="#planos"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-base font-semibold text-[#071a2b] transition-colors hover:bg-brand-50 sm:w-auto"
            >
              Escolher meu plano <ArrowRight size={18} />
            </a>
            <Link
              to={token ? '/' : '/login'}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/25 px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-white/10 sm:w-auto"
            >
              {token ? 'Ir para o painel' : 'Já tenho conta'}
            </Link>
          </div>
        </div>
      </section>

      {/* Rodapé */}
      <footer className="border-t border-ink-300/60 bg-surface py-8 sm:py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 text-center sm:px-6 lg:flex-row lg:justify-between lg:text-left">
          <div className="flex flex-col items-center gap-2 lg:items-start">
            <Logo />
            <p className="max-w-xs text-xs leading-relaxed text-ink-500">
              Automação de comentário → DM para Instagram e Facebook com as APIs oficiais da Meta.
            </p>
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-ink-500" aria-label="Links do rodapé">
            <a className="min-h-10 inline-flex items-center hover:text-ink-900" href="#planos">
              Planos
            </a>
            <Link className="min-h-10 inline-flex items-center hover:text-ink-900" to={token ? '/' : '/login'}>
              {token ? 'Painel' : 'Entrar'}
            </Link>
            <Link className="min-h-10 inline-flex items-center hover:text-ink-900" to="/privacidade">
              Privacidade
            </Link>
            <a
              className="min-h-10 inline-flex items-center gap-1.5 hover:text-emerald-700 dark:hover:text-emerald-300"
              href={supportWhatsAppUrl('Olá! Preciso de ajuda com o DMGo.')}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon className="h-3.5 w-3.5 text-emerald-600" /> Suporte no WhatsApp
            </a>
          </nav>
          <div className="flex items-center gap-2 text-[11px] text-ink-400">
            <FileText size={13} /> © {new Date().getFullYear()} DMGo
          </div>
        </div>
      </footer>

      {/* Suporte flutuante pelo WhatsApp */}
      <WhatsAppFloatingButton />

      {/* CTA fixo no mobile (as vendas saem daqui) */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-300/60 bg-surface/95 px-4 pt-3 shadow-[0_-8px_30px_-12px_rgba(7,26,43,0.25)] backdrop-blur md:hidden"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-medium text-ink-500">Planos a partir de</p>
            <p className="truncate text-sm font-semibold text-ink-900">
              {formatCurrency(minPrice)}
              <span className="font-normal text-ink-500">/mês</span>
            </p>
          </div>
          <a
            href="#planos"
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
          >
            Ver planos <ArrowRight size={16} />
          </a>
        </div>
      </div>
    </div>
  )
}
