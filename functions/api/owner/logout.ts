import { requireAdsAdmin } from '../../homepage-ads/admin-auth'
import { cookie, LOGIN_COOKIE, SESSION_COOKIE } from '../../homepage-ads/google-session'
import { json } from '../../homepage-ads/service'
import type { AdsEnv } from '../../homepage-ads/service'
export async function onRequest({ request, env }: { request: Request; env: AdsEnv }) {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
  const auth = await requireAdsAdmin(request, env)
  if (auth.response) return auth.response
  const response = json({ authenticated: false })
  response.headers.append('Set-Cookie', cookie(SESSION_COOKIE, '', 0))
  response.headers.append('Set-Cookie', cookie(LOGIN_COOKIE, '', 0))
  return response
}
