import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthSession, User } from '@/types'

const STORAGE_KEY = 'dmgo.auth'
const LEGACY_KEYS = ['comentou.auth', 'kalisto.auth', 'orbesaldo.auth']

// Migra a sessão salva antes da troca de marca, para ninguém precisar entrar de novo.
try {
  if (typeof localStorage !== 'undefined' && !localStorage.getItem(STORAGE_KEY)) {
    for (const legacyKey of LEGACY_KEYS) {
      const legacy = localStorage.getItem(legacyKey)
      if (!legacy) continue
      localStorage.setItem(STORAGE_KEY, legacy)
      for (const key of LEGACY_KEYS) localStorage.removeItem(key)
      break
    }
  }
} catch {
  // Sem localStorage (modo privado): a sessão apenas não persiste.
}

interface AuthState {
  user: User | null
  token: string | null
  setSession: (session: AuthSession) => void
  updateUser: (user: User) => void
  logout: () => void
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      setSession: (session) => set({ user: session.user, token: session.token }),
      updateUser: (user) => set({ user }),
      logout: () => set({ user: null, token: null }),
    }),
    { name: STORAGE_KEY },
  ),
)
