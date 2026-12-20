import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useAuth } from '@/stores/auth'

/**
 * Acesso efetivo do plano do usuário (recursos liberados). A fonte é a API,
 * não o localStorage — assim uma mudança feita pelo admin vale no próximo
 * carregamento.
 */
export function usePlanAccess() {
  const token = useAuth((state) => state.token)
  return useQuery({
    queryKey: ['plan', 'access'],
    queryFn: api.plan.access,
    enabled: Boolean(token),
    staleTime: 60_000,
  })
}
