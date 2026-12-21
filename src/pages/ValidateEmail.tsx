import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { api, ApiError } from '@/lib/api'
import { useAuth } from '@/stores/auth'
import { AuthLayout } from '@/components/AuthLayout'
import { Button, Field, Input } from '@/components/ui'

type State = 'loading' | 'success' | 'error'

export function ValidateEmail() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [params] = useSearchParams()
  const setSession = useAuth((state) => state.setSession)
  const token = params.get('token') ?? params.get('code') ?? ''
  const submitted = useRef(false)

  const [state, setState] = useState<State>('loading')
  const [message, setMessage] = useState('')
  const [passwordEmailDelivered, setPasswordEmailDelivered] = useState(true)
  const [email, setEmail] = useState('')
  const [resending, setResending] = useState(false)
  const [resendInfo, setResendInfo] = useState('')
  const [devUrl, setDevUrl] = useState<string | null>(null)

  useEffect(() => {
    if (submitted.current) return
    submitted.current = true

    if (!token) {
      setState('error')
      setMessage('O link de confirmação está incompleto. Peça um novo link para ativar sua conta.')
      return
    }

    api.auth
      .verifyEmail(token)
      .then((session) => {
        queryClient.clear()
        setSession(session)
        const delivered = session.passwordEmailDelivered !== false
        setPasswordEmailDelivered(delivered)
        setState('success')
        toast.success(
          delivered
            ? 'E-mail confirmado. Sua conta está ativa e a nova senha foi enviada por e-mail!'
            : 'E-mail confirmado. Sua conta está ativa!',
        )
        window.setTimeout(() => navigate('/', { replace: true }), 2200)
      })
      .catch((cause: unknown) => {
        setState('error')
        // Erros com código (conta bloqueada, por exemplo) trazem um texto próprio.
        // Falha de rede/servidor é temporária e não deve ser confundida com link vencido.
        if (cause instanceof ApiError && cause.code) {
          setMessage(cause.message)
        } else if (
          !(cause instanceof ApiError) ||
          cause.status === 0 ||
          cause.status === 429 ||
          cause.status >= 500
        ) {
          setMessage(
            'Não foi possível confirmar seu e-mail agora por uma falha temporária. Verifique sua conexão e tente novamente.',
          )
        } else {
          setMessage('Este link expirou ou já foi usado. Peça um novo link abaixo.')
        }
      })
  }, [token, setSession, navigate, queryClient])

  async function onResend() {
    if (!email.trim()) {
      setResendInfo('Informe o e-mail usado no cadastro.')
      return
    }
    setResending(true)
    setResendInfo('')
    try {
      const resent = await api.auth.resendVerification(email.trim())
      setResendInfo(resent.message)
      if (resent.verificationUrl) setDevUrl(resent.verificationUrl)
      toast.success('Se houver uma conta pendente, um novo link foi enviado.')
    } catch (cause) {
      setResendInfo(cause instanceof Error ? cause.message : 'Não foi possível reenviar agora.')
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthLayout>
      {state === 'loading' ? (
        <div className="flex flex-col items-center py-6 text-center">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
          <h1 className="mt-4 text-2xl font-semibold">Confirmando seu e-mail…</h1>
          <p className="mt-1 text-sm text-ink-500">Só um instante.</p>
        </div>
      ) : null}

      {state === 'success' ? (
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={26} />
          </div>
          <h1 className="mt-4 text-2xl font-semibold">E-mail confirmado</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">
            Sua conta está ativa.{' '}
            {passwordEmailDelivered
              ? 'Enviamos uma nova senha forte para o seu e-mail — use-a nas próximas vezes que entrar.'
              : 'Se o e-mail com a senha não chegar, use “Esqueci a senha” na tela de login para criar uma nova.'}{' '}
            Estamos levando você para o painel…
          </p>
          <Button type="button" className="mt-6 w-full" onClick={() => navigate('/', { replace: true })}>
            Ir para o painel
          </Button>
        </div>
      ) : null}

      {state === 'error' ? (
        <div>
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <ShieldAlert size={24} />
          </div>
          <h1 className="mt-4 text-2xl font-semibold">Não foi possível ativar</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">{message}</p>

          <div className="mt-5 rounded-card border border-ink-300/70 bg-canvas/60 p-4">
            <p className="text-sm font-medium text-ink-800">Receber um novo link</p>
            <p className="mt-1 text-xs text-ink-500">
              Informe o e-mail do cadastro. O novo link também vale por 30 minutos.
            </p>
            <div className="mt-3 space-y-3">
              <Field label="E-mail" htmlFor="validate-email">
                <Input
                  id="validate-email"
                  type="email"
                  autoComplete="email"
                  placeholder="voce@exemplo.com"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    setResendInfo('')
                    setDevUrl(null)
                  }}
                />
              </Field>
              <Button type="button" className="w-full" onClick={onResend} disabled={resending}>
                {resending ? 'Reenviando…' : 'Reenviar confirmação'}
                {!resending ? <RefreshCw size={16} /> : null}
              </Button>
            </div>
            {resendInfo ? <p className="mt-3 text-xs text-ink-600">{resendInfo}</p> : null}
            {devUrl ? (
              <a
                href={devUrl}
                className="mt-3 flex items-center justify-center gap-2 rounded-lg border border-dashed border-brand-500/60 bg-brand-50/50 px-3 py-2 text-xs font-medium text-brand-700"
              >
                Abrir link de teste (desenvolvimento) <ExternalLink size={12} />
              </a>
            ) : null}
          </div>

          <p className="mt-6 text-center text-sm text-ink-500">
            <Link to="/login" className="font-medium text-brand-700 hover:underline">
              Voltar para o login
            </Link>
          </p>
        </div>
      ) : null}
    </AuthLayout>
  )
}
