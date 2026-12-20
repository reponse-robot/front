import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { AuthLayout } from '@/components/AuthLayout'
import { Button, Field, PasswordInput } from '@/components/ui'

export function ResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    if (!token) {
      setError('Link inválido. Solicite um novo e-mail de recuperação.')
      return
    }
    if (password.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.')
      return
    }
    if (password !== confirm) {
      setError('As senhas não conferem.')
      return
    }

    setLoading(true)
    try {
      await api.auth.resetPassword({ token, password })
      toast.success('Senha redefinida. Faça login com a nova senha.')
      navigate('/login', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível redefinir a senha.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-semibold">Nova senha</h1>
      <p className="mt-1 text-sm text-ink-500">
        Escolha uma senha nova para sua conta. O link de recuperação é de uso único e é invalidado
        assim que a senha for alterada.
      </p>

      {!token ? (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Link inválido ou incompleto. Solicite um novo e-mail em “Esqueci a senha”.
        </p>
      ) : null}

      <form className="mt-7 space-y-4" onSubmit={onSubmit}>
        <Field label="Nova senha" htmlFor="password" hint="Mínimo de 8 caracteres.">
          <PasswordInput
            id="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            required
          />
        </Field>
        <Field label="Confirmar senha" htmlFor="confirm">
          <PasswordInput
            id="confirm"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            minLength={8}
            required
          />
        </Field>

        {error ? (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            <p>{error}</p>
            <Link to="/esqueci-senha" className="mt-1 inline-block text-xs font-medium underline">
              Pedir um novo link de recuperação
            </Link>
          </div>
        ) : null}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Salvando…' : 'Redefinir senha'}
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
