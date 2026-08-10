const CACHE_VERSION = 'maohai-life-center-v20260809-1'
const SCOPE_URL = new URL(self.registration.scope)
const scopeAsset = (path) => new URL(path.replace(/^\//, ''), SCOPE_URL).toString()
const NAVIGATION_FALLBACK = scopeAsset('./')
const APP_SHELL = ['./', 'manifest.webmanifest', 'app-icon-192.png', 'app-icon-512.png', 'favicon.svg'].map(scopeAsset)
const OFFLINE_MUSIC = [
  '/music/PLC-001-Crystal-Forest-Drift.mp3',
  '/music/PLC-002-Forest-Drift.mp3',
  '/music/PLC-003-Ocean-Whisper.mp3',
].map(scopeAsset)

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.addAll([...APP_SHELL, ...OFFLINE_MUSIC])))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          void caches.open(CACHE_VERSION).then((cache) => cache.put(NAVIGATION_FALLBACK, copy))
          return response
        })
        .catch(() => caches.match(NAVIGATION_FALLBACK)),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone()
          void caches.open(CACHE_VERSION).then((cache) => {
            cache.put(request, copy)
            cleanupOldHashedAssets(cache, request.url)
          })
        }
        return response
      })
      return cached || network
    }),
  )
})

function cleanupOldHashedAssets(cache, newUrlString) {
  try {
    const newUrl = new URL(newUrlString)
    const path = newUrl.pathname
    if (!path.includes('/assets/')) return

    let prefix = ''
    let extension = ''
    if (path.endsWith('.js')) {
      extension = '.js'
      const match = path.match(/(.*\/assets\/[a-zA-Z0-9_-]+)-[a-zA-Z0-9_-]+\.js$/)
      if (match) prefix = match[1]
    } else if (path.endsWith('.css')) {
      extension = '.css'
      const match = path.match(/(.*\/assets\/[a-zA-Z0-9_-]+)-[a-zA-Z0-9_-]+\.css$/)
      if (match) prefix = match[1]
    }

    if (!prefix) return

    cache.keys().then((requests) => {
      requests.forEach((req) => {
        const cachedUrl = new URL(req.url)
        const cachedPath = cachedUrl.pathname
        if (cachedPath === path) return // Keep the new one
        if (cachedPath.startsWith(prefix) && cachedPath.endsWith(extension)) {
          console.log('[SW] Cleaning up old hashed asset:', cachedPath)
          cache.delete(req)
        }
      })
    })
  } catch (e) {
    console.error('[SW] Error during asset cleanup:', e)
  }
}
