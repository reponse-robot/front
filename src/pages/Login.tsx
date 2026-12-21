import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { api, ApiError } from '@/lib/api'
import { useAuth } from '@/stores/auth'
import { AuthLayout } from '@/components/AuthLayout'
import { Button, Field, Input, PasswordInput } from '@/components/ui'

export function Login() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const setSession = useAuth((state) => state.setSession)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [needsVerification, setNeedsVerification] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendInfo, setResendInfo] = useState('')

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setResendInfo('')
    setNeedsVerification(false)
    try {
      const session = await api.auth.login({ email, password })
      // Nunca reaproveitar dados em cache de uma sessão anterior no mesmo navegador.
      queryClient.clear()
      setSession(session)
      toast.success(`Bem-vindo, ${session.user.name.split(' ')[0]}!`)
      navigate('/', { replace: true })
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true)
        // O login não envia e-mail sozinho: o texto convida a pedir um novo link abaixo.
        setError('Confirme seu e-mail para entrar. Você pode pedir um novo link abaixo.')
      } else {
        setError(cause instanceof Error && cause.message ? cause.message : 'Falha no login. Tente novamente.')
      }
    } finally {
      setLoading(false)
    }
  }

  async function onResend() {
    if (!email) {
      setResendInfo('Informe o e-mail da conta para reenviar a confirmação.')
      return
    }
    setResending(true)
    setResendInfo('')
    try {
      const resent = await api.auth.resendVerification(email)
      setResendInfo(resent.message)
      toast.success('Se houver uma conta pendente, um novo link foi enviado.')
    } catch (cause) {
      setResendInfo(cause instanceof Error ? cause.message : 'Não foi possível reenviar agora.')
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-semibold">Entrar</h1>
      <p className="mt-1 text-sm text-ink-500">Acesse o painel e continue de onde parou.</p>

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
        <Field label="Senha" htmlFor="password">
          <PasswordInput
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </Field>

        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-xs text-ink-500">Esqueceu a senha?</span>
          <Link to="/esqueci-senha" className="font-medium text-brand-700 hover:underline">
            Esqueci a senha
          </Link>
        </div>

        {needsVerification ? (
          <div className="space-y-2 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
            <p>{error}</p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onResend}
              disabled={resending}
              className="w-full"
            >
              {resending ? 'Reenviando…' : 'Reenviar link de confirmação'}
              {!resending ? <RefreshCw size={14} /> : null}
            </Button>
            {resendInfo ? <p className="text-xs text-amber-700">{resendInfo}</p> : null}
          </div>
        ) : error ? (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        ) : null}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Entrando…' : 'Entrar'}
          {!loading ? <ArrowRight size={16} /> : null}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-500">
        Ainda não tem conta?{' '}
        <Link to="/assinar" className="font-medium text-brand-700 hover:underline">
          Assinar
        </Link>
      </p>
      <p className="mt-1 text-center text-xs leading-relaxed text-ink-400">
        Escolha um plano em /assinar. Sua conta é criada automaticamente após a compra; o admin também
        pode criar contas.
      </p>
    </AuthLayout>
  )
}
