import { googlePreviewOrigin } from './preview-origin'
import { defaultAds, parseAd, publicAds } from '../../src/public-site/homepage-ads'
import type { AdAudience, HomepageAd } from '../../src/public-site/homepage-ads'
interface Statement {
  bind(...values: unknown[]): Statement;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface AdsEnv {
  SITE_ADS_DB?: { prepare(sql: string): Statement };
  SITE_ADS_IMAGES?: {
    put(key: string, value: ArrayBuffer, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
    get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>;
  };
  ADS_ENV?: string; ADS_PREVIEW_WRITE_ENABLED?: string;
  /** Server-only Google OIDC configuration. Never expose these through VITE_ variables. */
  ADS_AUTH_MODE?: string; ADS_ADMIN_EMAILS?: string;
  ADS_GOOGLE_CLIENT_ID?: string; ADS_GOOGLE_CLIENT_SECRET?: string;
  ADS_GOOGLE_PREVIEW_ORIGIN?: string; ADS_GOOGLE_REDIRECT_URI?: string; ADS_SESSION_SECRET?: string;
  CF_PAGES_BRANCH?: string; CF_PAGES_URL?: string;
}
export function previewConfigured(request: Request, env: AdsEnv) {
  const origin = new URL(request.url).origin
  return env.ADS_ENV === 'preview' && env.ADS_PREVIEW_WRITE_ENABLED === 'true'
    && origin === googlePreviewOrigin(env)
    && !!env.SITE_ADS_DB
}
const columns = 'id,slot,ad_type,label,title,subtitle,image_url,mobile_image_url,cta_label,target_url,youtube_url,sponsored_label,locale,enabled,order_index,start_at,end_at,created_at,updated_at'
export class AdsSchemaRequired extends Error {}
export async function adsCapabilities(env: AdsEnv) {
  const { results } = await env.SITE_ADS_DB!.prepare('PRAGMA table_info(homepage_ads)').all<{ name: string }>()
  return { targeting: ['target_country', 'target_city'].every(name => results.some(row => row.name === name)), uploads: !!env.SITE_ADS_IMAGES }
}
function fromRow(row: Record<string, unknown>): HomepageAd {
  return { ...parseAd({ id: row.id, slot: row.slot, adType: row.ad_type, label: row.label, title: row.title, subtitle: row.subtitle, imageUrl: row.image_url, mobileImageUrl: row.mobile_image_url, ctaLabel: row.cta_label, targetUrl: row.target_url, youtubeUrl: row.youtube_url, sponsoredLabel: row.sponsored_label, locale: row.locale, enabled: row.enabled === 1, order: row.order_index, startAt: row.start_at || '', endAt: row.end_at || '', targetCountry: row.target_country, targetCity: row.target_city }), createdAt: String(row.created_at), updatedAt: String(row.updated_at) }
}
export async function readAds(env: AdsEnv, locale?: string, audience?: AdAudience): Promise<HomepageAd[]> {
  if (!env.SITE_ADS_DB) return locale ? [] : defaultAds.map(ad => ({ ...ad }))
  const now = new Date().toISOString()
  // SELECT * keeps the existing schema readable until the optional migration is approved.
  const statement = env.SITE_ADS_DB.prepare(`SELECT * FROM homepage_ads${locale ? ' WHERE enabled=1 AND locale=? AND (start_at IS NULL OR start_at<=?) AND (end_at IS NULL OR end_at>?)' : ''} ORDER BY order_index,id`)
  const { results } = await (locale ? statement.bind(locale, now, now) : statement).all<Record<string, unknown>>()
  const rows: HomepageAd[] = []
  for (const result of results) { try { rows.push(fromRow(result)) } catch { /* Invalid persisted data is never published. */ } }
  return locale ? publicAds(rows, locale, Date.now(), audience) : defaultAds.map(base => rows.find(ad => ad.id === base.id) || { ...base })
}
export async function saveAd(env: AdsEnv, input: unknown) {
  const ad = parseAd(input)
  const version = (input as Record<string, unknown>).updatedAt
  if (version !== undefined && (typeof version !== 'string' || version.length > 64)) throw Error('版本無效')
  const capabilities = await adsCapabilities(env)
  if (!capabilities.targeting && (ad.targetCountry || ad.targetCity)) throw new AdsSchemaRequired('地區欄位尚未啟用，請先核准資料庫更新')
  // Distinct versions even for two writes in the same millisecond.
  const now = new Date(Math.max(Date.now(), (Date.parse(String(version)) || 0) + 1)).toISOString()
  const values = [ad.id, ad.slot, ad.adType, ad.label, ad.title, ad.subtitle, ad.imageUrl, ad.mobileImageUrl, ad.ctaLabel, ad.targetUrl, ad.youtubeUrl, ad.sponsoredLabel, ad.locale, ad.enabled ? 1 : 0, ad.order, ad.startAt || null, ad.endAt || null, now, now]
  const writeColumns = columns + (capabilities.targeting ? ',target_country,target_city' : '')
  if (capabilities.targeting) values.push(ad.targetCountry || '', ad.targetCity || '')
  const updateColumns = writeColumns.split(',').filter(key => !['id', 'created_at'].includes(key))
  const result = await env.SITE_ADS_DB!.prepare(`INSERT INTO homepage_ads (${writeColumns}) VALUES (${values.map(() => '?').join(',')}) ON CONFLICT(id) DO UPDATE SET ${updateColumns.map(key => `${key}=excluded.${key}`).join(',')} WHERE homepage_ads.updated_at=?`).bind(...values, version || '').run()
  return result.meta.changes === 1
}
export function json(data: unknown, status = 200) { return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } }) }
