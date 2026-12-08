import { countryConfigs } from './location-contract'
import { regions } from './search-contract'

export interface AdAudience { country: string; city: string }
export function parseAdAudience(countryInput: unknown = '', cityInput: unknown = ''): AdAudience {
  if (typeof countryInput !== 'string' || typeof cityInput !== 'string') throw Error('廣告地區格式錯誤')
  const country = countryInput.trim().toUpperCase()
  let city = cityInput.normalize('NFKC').trim()
  if (country && !countryConfigs.some(item => item.code === country)) throw Error('不支援的廣告國家')
  if (city.length > 100 || /[\u0000-\u001f\u007f]/.test(city) || (city && !country)) throw Error('城市需搭配國家')
  if (country === 'TW') {
    city = city.replaceAll('台', '臺')
    if (city && !regions.some(item => item.id === city)) throw Error('請選擇有效縣市')
  }
  return { country, city }
}
export const managedAdImage = (value: string) => /^\/api\/ad-images\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|webp)$/.test(value)
export const adImageUrl = (value: string) => managedAdImage(value) || httpUrl(value)
export interface HomepageAd {
  id: string; slot: string; adType: 'banner' | 'product'; label: string; title: string; subtitle: string;
  imageUrl: string; mobileImageUrl: string; ctaLabel: string; targetUrl: string; youtubeUrl: string;
  sponsoredLabel: '精選好物' | '合作推薦' | '毛孩好物'; locale: 'zh-TW' | 'en-US'; enabled: boolean;
  order: number; startAt: string; endAt: string; createdAt?: string; updatedAt?: string;
  targetCountry?: string; targetCity?: string;
}
export const defaultAds: HomepageAd[] = ['hero-2', 'hero-3', 'product-1'].map((id, i) => ({
  id, slot: id, adType: i === 2 ? 'product' : 'banner', label: i === 2 ? '魚膠原＋魚油' : `廣告 ${i + 2}`,
  title: i === 2 ? '魚膠原＋魚油' : '', subtitle: '', imageUrl: '', mobileImageUrl: '', ctaLabel: '', targetUrl: '',
  youtubeUrl: '', sponsoredLabel: '毛孩好物', locale: 'zh-TW', enabled: false, order: i + 1, startAt: '', endAt: '',
}))
export function httpUrl(value: string): boolean {
  try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password && !/[\s\\]/.test(value) } catch { return false }
}
export function youtubeId(value: string): string | null {
  if (/^[\w-]{11}$/.test(value)) return value
  if (!httpUrl(value)) return null
  const u = new URL(value)
  if (u.port) return null
  let id: string | null = null
  if (u.hostname === 'youtu.be' && /^\/[\w-]{11}\/?$/.test(u.pathname)) id = u.pathname.split('/')[1]
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(u.hostname)) {
    if (u.pathname === '/watch') id = u.searchParams.get('v')
    else if (/^\/(embed|shorts)\/[\w-]{11}\/?$/.test(u.pathname)) id = u.pathname.split('/')[2]
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null
}
function ready(ad: HomepageAd) { return !!ad.title.trim() && adImageUrl(ad.imageUrl) && httpUrl(ad.targetUrl) && !!ad.ctaLabel.trim() }
export function adStatus(ad: HomepageAd, now = Date.now()): 'Draft' | 'Scheduled' | 'Active' | 'Expired' | 'Disabled' {
  if (!ready(ad)) return 'Draft'
  if (!ad.enabled) return 'Disabled'
  if (ad.endAt && Date.parse(ad.endAt) <= now) return 'Expired'
  if (ad.startAt && Date.parse(ad.startAt) > now) return 'Scheduled'
  return 'Active'
}
export function parseAd(input: unknown): HomepageAd {
  if (!input || typeof input !== 'object') throw Error('廣告資料格式錯誤')
  const row = input as Record<string, unknown>
  const base = defaultAds.find(ad => ad.id === row.id)
  if (!base || row.slot !== base.slot || row.adType !== base.adType) throw Error('不可修改品牌主圖或廣告 slot')
  const ad = { ...base }
  for (const key of ['label', 'title', 'subtitle', 'imageUrl', 'mobileImageUrl', 'ctaLabel', 'targetUrl', 'youtubeUrl', 'startAt', 'endAt'] as const) {
    if (typeof row[key] !== 'string' || (row[key] as string).length > (key.endsWith('Url') ? 2048 : 400)) throw Error(`${key} 格式或長度錯誤`)
    ad[key] = (row[key] as string).trim()
  }
  for (const key of ['imageUrl', 'mobileImageUrl'] as const) if (ad[key] && !adImageUrl(ad[key])) throw Error(`${key} 只接受圖片上傳或 http/https 網址`)
  if (ad.targetUrl && !httpUrl(ad.targetUrl)) throw Error('targetUrl 只接受 http/https 網址')
  const audience = parseAdAudience(row.targetCountry ?? '', row.targetCity ?? '')
  if (audience.country || row.targetCountry !== undefined) ad.targetCountry = audience.country
  if (audience.city || row.targetCity !== undefined) ad.targetCity = audience.city
  if (ad.youtubeUrl && !youtubeId(ad.youtubeUrl)) throw Error('YouTube 網址或 videoId 無效')
  if (ad.youtubeUrl) ad.youtubeUrl = `https://www.youtube.com/watch?v=${youtubeId(ad.youtubeUrl)}`
  for (const key of ['startAt', 'endAt'] as const) {
    if (ad[key] && (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?(?:Z|[+-]\d\d:\d\d)$/.test(ad[key]) || !Number.isFinite(Date.parse(ad[key])))) throw Error('日期需包含時區')
    if (ad[key]) ad[key] = new Date(ad[key]).toISOString()
  }
  if (ad.startAt && ad.endAt && Date.parse(ad.startAt) >= Date.parse(ad.endAt)) throw Error('結束時間需晚於開始時間')
  if (typeof row.enabled !== 'boolean' || !Number.isInteger(row.order) || Number(row.order) < 0 || Number(row.order) > 99) throw Error('開關或順序無效')
  if (!['zh-TW', 'en-US'].includes(String(row.locale)) || !['精選好物', '合作推薦', '毛孩好物'].includes(String(row.sponsoredLabel))) throw Error('語系或廣告標示無效')
  ad.enabled = row.enabled; ad.order = Number(row.order); ad.locale = row.locale as HomepageAd['locale']; ad.sponsoredLabel = row.sponsoredLabel as HomepageAd['sponsoredLabel']
  if (ad.enabled && !ready(ad)) throw Error('啟用前請填入標題、Banner 圖、CTA 及正式目標網址')
  return ad
}
export function publicAds(rows: HomepageAd[], locale: string, now = Date.now(), audience: AdAudience = { country: '', city: '' }) {
  return rows.filter(ad => ad.locale === locale && adStatus(ad, now) === 'Active'
    && (!ad.targetCountry || ad.targetCountry === audience.country)
    && (!ad.targetCity || ad.targetCity.toLocaleLowerCase() === audience.city.toLocaleLowerCase()))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}
