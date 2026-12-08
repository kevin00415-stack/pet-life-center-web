import { requireAdsAdmin } from '../../homepage-ads/admin-auth'
import { json } from '../../homepage-ads/service'
import type { AdsEnv } from '../../homepage-ads/service'

export async function onRequest({ request, env }: { request: Request; env: AdsEnv }) {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)
  const auth = await requireAdsAdmin(request, env)
  return auth.response || json({ authenticated: true, user: auth.identity })
}
