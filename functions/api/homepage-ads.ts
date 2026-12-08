import { json, readAds } from '../homepage-ads/service'
import type { AdsEnv } from '../homepage-ads/service'
import { parseAdAudience } from '../../src/public-site/homepage-ads'
export async function onRequest({ request, env }: { request: Request; env: AdsEnv }) {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)
  const locale = new URL(request.url).searchParams.get('locale') || 'zh-TW'
  if (!['zh-TW', 'en-US'].includes(locale)) return json({ error: 'invalid_locale' }, 400)
  const params = new URL(request.url).searchParams
  let audience
  try {
    if (['country', 'city', 'locale'].some(key => params.getAll(key).length > 1)) throw Error()
    audience = parseAdAudience(params.get('country') ?? 'TW', params.get('city') ?? '')
  } catch { return json({ ads: [], error: 'invalid_ad_region' }, 400) }
  try { return json({ ads: await readAds(env, locale, audience) }) } catch { return json({ ads: [], error: 'ads_unavailable' }, 503) }
}
