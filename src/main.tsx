import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initializeAudioCoordination } from './audio-coordination'
import PublicWebsite from './public-site/PublicWebsite'
import { getLocale } from './i18n/translations'
import { initializeTheme } from './theme/theme'

void initializeAudioCoordination().catch(() => {
  // Native notification audio is optional; scheduling remains available if coordination cannot start.
})

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const baseUrl = import.meta.env.BASE_URL || '/'
    const swPath = `${baseUrl.endsWith('/') ? baseUrl : baseUrl + '/'}sw.js`
    void navigator.serviceWorker.register(swPath)
      .then((registration) => registration.update())
      .catch(() => {
        // The app remains usable online when service-worker registration is unavailable.
      })
  })
}

document.documentElement.lang = getLocale()
initializeTheme()
const basePath = new URL(import.meta.env.BASE_URL || '/', window.location.origin).pathname.replace(/\/$/, '')
const currentPath = window.location.pathname.replace(/\/$/, '')
const relativePath = basePath && currentPath.startsWith(basePath) ? currentPath.slice(basePath.length) : currentPath
const isPublicWebsite = relativePath === '/website'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isPublicWebsite ? <PublicWebsite /> : <App />}
  </StrictMode>,
)
