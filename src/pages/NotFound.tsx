import { Link } from 'react-router-dom'
import { MessageCircleQuestion } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui'

export function NotFound() {
  return (
    <div className="grid min-h-full place-items-center bg-canvas px-6 py-16">
      <div className="w-full max-w-md text-center">
        <div className="flex justify-center">
          <Logo />
        </div>
        <div className="mx-auto mt-8 grid h-16 w-16 place-items-center rounded-2xl bg-brand-100 text-brand-700">
          <MessageCircleQuestion size={28} />
        </div>
        <h1 className="mt-5 font-display text-2xl font-semibold">Página não encontrada</h1>
        <p className="mt-2 text-sm text-ink-500">
          O endereço que você tentou abrir não existe ou foi movido. Volte para o painel e continue de onde parou.
        </p>
        <Link to="/" className="mt-6 inline-block">
          <Button>Voltar ao painel</Button>
        </Link>
      </div>
    </div>
  )
}
