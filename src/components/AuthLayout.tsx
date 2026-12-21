import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, MessageCircleHeart, ShieldCheck, Sparkles, Zap } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { SupportWhatsAppCard } from '@/components/SupportWhatsApp'

const highlights = [
  {
    icon: MessageCircleHeart,
    title: 'Comentou, chegou na DM.',
    text: 'Quem comentar a palavra-chave recebe resposta pública e DM automaticamente.',
  },
  {
    icon: Zap,
    title: 'Fila FIFO em lotes de 100',
    text: 'Cada evento da Meta entra numa fila em MongoDB, processada em ordem com idempotência.',
  },
  {
    icon: Sparkles,
    title: 'Spintax + links rastreados',
    text: 'Variações de mensagem para não parecer robô e cliques medidos em tempo real.',
  },
]

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="flex min-h-full flex-col bg-surface">
        <div className="flex items-center px-6 py-5">
          <Logo animated />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center px-6 pb-4">
          <div className="w-full max-w-sm">{children}</div>
          <SupportWhatsAppCard
            compact
            className="mt-6 w-full max-w-sm"
            message="Olá! Preciso de ajuda para acessar minha conta no DMGo."
          />
        </div>
        <div className="px-6 pb-6 text-center">
          <Link
            to="/privacidade"
            className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-800 hover:bg-brand-100"
          >
            <ShieldCheck size={13} /> Tokens criptografados e conexão só pelas APIs oficiais da Meta.
          </Link>
          <p className="mt-2 text-[11px] text-ink-400">
            Nunca pedimos a senha do seu Instagram ou Facebook.
          </p>
        </div>
      </div>

      <div className="brand-gradient relative hidden overflow-hidden p-10 text-white lg:flex lg:flex-col">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-orange-300/20 blur-3xl" />

        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
            <Sparkles size={14} className="text-orange-200" /> Automação oficial para Instagram e Facebook
          </span>
          <h2 className="mt-6 max-w-md font-display text-3xl font-semibold leading-tight text-balance">
            Transforme comentários em DM, conversas e vendas.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/80">
            O DMGo escuta os comentários dos seus posts, responde em público e envia a mensagem certa
            na DM — com cotas mensais transparentes e fila em MongoDB.
          </p>
        </div>

        <div className="relative my-4 flex min-h-0 flex-1 items-center justify-center">
          <img
            src="/mascote-dmgo.webp"
            alt="Mascote robô do DMGo respondendo comentários e enviando DMs"
            className="aspect-square h-auto max-h-[330px] w-full max-w-[330px] select-none rounded-[28px] border border-white/20 object-cover shadow-float"
            draggable={false}
          />
        </div>

        <div className="relative space-y-3">
          {highlights.map((item) => (
            <div key={item.title} className="flex items-start gap-3 rounded-xl bg-white/12 p-3 backdrop-blur">
              <item.icon size={18} className="mt-0.5 shrink-0 text-orange-200" />
              <div>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-white/75">{item.text}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="relative mt-6 flex items-center gap-3 text-xs text-white/65">
          <span className="h-px flex-1 bg-white/25" />
          <CheckCircle2 size={14} /> APIs oficiais · LGPD por padrão
          <span className="h-px flex-1 bg-white/25" />
        </div>
      </div>
    </div>
  )
}
