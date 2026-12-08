import { adsCapabilities, AdsSchemaRequired, json, readAds, saveAd } from '../../homepage-ads/service'
import { requireAdsAdmin } from '../../homepage-ads/admin-auth'
import type { AdsEnv } from '../../homepage-ads/service'
export async function onRequest({ request, env }: { request: Request; env: AdsEnv }) {
  if (!['GET', 'PUT'].includes(request.method)) return json({ error: 'method_not_allowed' }, 405)
  const auth = await requireAdsAdmin(request, env)
  if (auth.response) return auth.response
  if (request.method === 'GET') {
    try { return json({ ads: await readAds(env), capabilities: await adsCapabilities(env), mode: 'preview-only' }) } catch { return json({ error: '資料庫尚未就緒' }, 503) }
  }
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'forbidden_origin' }, 403)
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({ error: 'json_required' }, 415)
  // Bound streaming input before JSON parsing, including chunked requests.
  const reader = request.body?.getReader()
  if (!reader) return json({ error: 'body_required' }, 400)
  let text = '', size = 0
  const decoder = new TextDecoder()
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > 16000) { await reader.cancel(); return json({ error: 'body_too_large' }, 413) }
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
    const input: unknown = JSON.parse(text)
    // Validate separately so infrastructure errors never leak SQL or configuration.
    const { parseAd } = await import('../../../src/public-site/homepage-ads')
    parseAd(input)
    try {
      if (!await saveAd(env, input)) return json({ error: '資料已被另一視窗修改，請重新載入再編輯' }, 409)
      return json({ ads: await readAds(env), capabilities: await adsCapabilities(env), mode: 'preview-only' })
    } catch (error) { return json({ error: error instanceof AdsSchemaRequired ? error.message : '儲存失敗，請重新載入確認狀態' }, 503) }
  } catch { return json({ error: '資料無效：請檢查網址、必填欄位與排程' }, 422) }
}
