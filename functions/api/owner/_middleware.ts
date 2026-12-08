import { requireAdsAdmin } from '../../homepage-ads/admin-auth'
import type { AdsEnv } from '../../homepage-ads/service'

// Login/callback must be reachable without a session; their handlers enforce OAuth state/PKCE/nonce.
// Every other current or future /api/owner/* route is denied before its handler unless authorized.
export async function onRequest(context: { request: Request; env: AdsEnv; next(): Promise<Response> }) {
  const { request, env } = context
  const path = new URL(request.url).pathname
  const oauthEntry = request.method === 'GET' && ['/api/owner/login', '/api/owner/callback'].includes(path)
  if (!oauthEntry) {
    const auth = await requireAdsAdmin(request, env)
    if (auth.response) return auth.response
  }
  const response = await context.next()
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'no-store')
  headers.set('Referrer-Policy', 'no-referrer')
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}
