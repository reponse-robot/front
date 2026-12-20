import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/globals.css'
import App from '@/App'
import { applyTheme, resolveTheme } from '@/stores/theme'

// Aplica o tema antes do primeiro render para evitar piscar a tela clara.
applyTheme(resolveTheme(), false)

// PWA opcional: registra o service worker do app shell (sem cache de API).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
