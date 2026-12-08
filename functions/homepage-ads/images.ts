import { adStatus, managedAdImage } from '../../src/public-site/homepage-ads'
import { json, readAds } from './service'
import { requireAdsAdmin } from './admin-auth'
import type { AdsEnv } from './service'

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export function imageType(bytes: Uint8Array): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (bytes.length < 16) return null
  if ([137,80,78,71,13,10,26,10].every((n,i) => bytes[i] === n)) return 'image/png'
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
  const text = (a: number,b: number) => String.fromCharCode(...bytes.slice(a,b))
  if (text(0,4) === 'RIFF' && text(8,12) === 'WEBP' && ['VP8 ', 'VP8L', 'VP8X'].includes(text(12,16))) return 'image/webp'
  return null
}
export async function uploadAdImage(request: Request, env: AdsEnv) {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
  const auth = await requireAdsAdmin(request, env)
  if (auth.response) return auth.response
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'forbidden_origin' }, 403)
  if (!env.SITE_ADS_IMAGES) return json({ error: '圖片儲存尚未啟用，需另行核准 R2 設定' }, 503)
  const mime = request.headers.get('Content-Type')
  if (!['image/png','image/jpeg','image/webp'].includes(mime || '')) return json({ error: '僅支援 PNG、JPEG、WebP 圖片' }, 415)
  if (Number(request.headers.get('Content-Length')) > MAX_IMAGE_BYTES) return json({ error: '圖片不可超過 5 MB' }, 413)
  const reader = request.body?.getReader()
  if (!reader) return json({ error: 'image_required' }, 400)
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_IMAGE_BYTES) { await reader.cancel(); return json({ error: '圖片不可超過 5 MB' }, 413) }
      chunks.push(value)
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
    if (imageType(bytes) !== mime) return json({ error: '圖片內容與格式不符' }, 415)
    const ext = { 'image/png':'png', 'image/jpeg':'jpg', 'image/webp':'webp' }[mime!]
    const key = `${crypto.randomUUID()}.${ext}`
    await env.SITE_ADS_IMAGES.put(key, bytes.buffer, { httpMetadata: { contentType: mime! } })
    return json({ imageUrl: `/api/ad-images/${key}` }, 201)
  } catch { return json({ error: '上傳失敗，原圖片未變更' }, 503) }
}
export async function serveAdImage(request: Request, env: AdsEnv) {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)
  const path = new URL(request.url).pathname
  if (!managedAdImage(path) || !env.SITE_ADS_IMAGES || !env.SITE_ADS_DB) return json({ error: 'not_found' }, 404)
  try {
    // This public route never serves drafts, even when supplied with a valid identity.
    const rows = await readAds(env)
    if (!rows.some(ad => adStatus(ad) === 'Active' && [ad.imageUrl,ad.mobileImageUrl].includes(path))) return json({ error: 'not_found' }, 404)
    return await imageResponse(path, env)
  } catch { return json({ error: 'image_unavailable' }, 503) }
}
export async function serveOwnerAdImage(request: Request, env: AdsEnv) {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)
  const auth = await requireAdsAdmin(request, env)
  if (auth.response) return auth.response
  const params = new URL(request.url).searchParams, path = params.get('path') || ''
  if (params.getAll('path').length !== 1 || !managedAdImage(path) || !env.SITE_ADS_IMAGES) return json({ error: 'not_found' }, 404)
  try { return await imageResponse(path, env) } catch { return json({ error: 'image_unavailable' }, 503) }
}
async function imageResponse(path: string, env: AdsEnv) {
    const object = await env.SITE_ADS_IMAGES!.get(path.split('/').at(-1)!)
    if (!object || !['image/png','image/jpeg','image/webp'].includes(object.httpMetadata?.contentType || '')) return json({ error: 'not_found' }, 404)
    return new Response(object.body, { headers: { 'Content-Type': object.httpMetadata!.contentType!, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin' } })
}
