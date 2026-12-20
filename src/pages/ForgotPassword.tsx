import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { api } from '@/lib/api'
import { AuthLayout } from '@/components/AuthLayout'
import { Button, Field, Input } from '@/components/ui'

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [devLink, setDevLink] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    setDevLink(null)

    try {
      const result = await api.auth.forgotPassword(email)
      setMessage(result.message)
      setDevLink(result.resetUrl)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível enviar o e-mail.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-semibold">Recuperar senha</h1>
      <p className="mt-1 text-sm text-ink-500">
        Informe seu e-mail. Enviaremos um link válido por 1 hora e de uso único; ao definir a nova
        senha, o token de recuperação é apagado automaticamente.
      </p>

      <form className="mt-7 space-y-4" onSubmit={onSubmit}>
        <Field label="E-mail" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </Field>

        {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
        {message ? <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800">{message}</p> : null}
        {devLink ? (
          <div className="rounded-lg border border-dashed border-brand-300 bg-brand-50/60 px-3 py-2 text-xs text-brand-800">
            <p className="font-medium">SMTP não configurado (modo desenvolvimento).</p>
            <a href={devLink} className="mt-1 block break-all underline">
              {devLink}
            </a>
          </div>
        ) : null}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Enviando…' : 'Enviar link'}
          {!loading ? <ArrowRight size={16} /> : null}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-500">
        <Link to="/login" className="font-medium text-brand-700 hover:underline">
          Voltar para o login
        </Link>
      </p>
    </AuthLayout>
  )
}
