import { useCallback, useState } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'dmgo.theme'
const LEGACY_KEYS = ['comentou.theme', 'kalisto.theme']

function systemTheme(): Theme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function storedTheme(): Theme | null {
  try {
    let value = window.localStorage.getItem(STORAGE_KEY)
    if (value === null) {
      for (const legacyKey of LEGACY_KEYS) {
        const legacy = window.localStorage.getItem(legacyKey)
        if (legacy === null) continue
        value = legacy
        window.localStorage.setItem(STORAGE_KEY, legacy)
        break
      }
    }
    return value === 'dark' || value === 'light' ? value : null
  } catch {
    return null
  }
}

/** Preferência salva pelo usuário ou, na primeira visita, o tema do sistema. */
export function resolveTheme(): Theme {
  if (typeof window === 'undefined') return 'light'
  return storedTheme() ?? systemTheme()
}

export function applyTheme(theme: Theme, persist = true): void {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
  if (!persist) return
  try {
    window.localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Sem localStorage (modo privado): o tema vale só para esta sessão.
  }
}

export function useTheme() {
  // O tema só é persistido quando o usuário escolhe explicitamente: na
  // primeira visita continuamos seguindo a preferência do sistema.
  const [theme, setThemeState] = useState<Theme>(() => resolveTheme())

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next)
    applyTheme(next)
  }, [])

  const toggle = useCallback(() => {
    setThemeState((current) => {
      const next: Theme = current === 'dark' ? 'light' : 'dark'
      applyTheme(next)
      return next
    })
  }, [])

  return { theme, setTheme, toggle }
}
