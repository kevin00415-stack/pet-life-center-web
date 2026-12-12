import type { Database } from '../../provider-data/database'
import { medicalVerificationCurrent } from '../../../src/public-site/provider-contract'
import { categories, categoryIds, canonicalCategory, filterRecords, parseSearchQuery, regions } from '../../../src/public-site/search-contract'
import type { SearchCategory, SearchQuery } from '../../../src/public-site/search-contract'
import { unverified24h, validPlaceId } from '../../../src/public-site/places-contract'
import type { PlaceRecord, PaymentOptions } from '../../../src/public-site/places-contract'
import { GOOGLE_PAID_REQUESTS_ENABLED, dispatchGoogleRequest, fieldMaskAllowed, QuotaRefused, userInitiated } from './_quota'

interface Statement {
  bind(...values: (string | number)[]): Statement
  first<T>(): Promise<T | null>
  run(): Promise<unknown>
}
export interface PlacesEnv {
  PROVIDER_DB?: Database
  GOOGLE_PLACES_API_KEY?: string
  PLACES_GUARD?: { prepare(sql: string): Statement }
  PLACES_ENABLED?: string
}
export interface Context { request: Request; env: PlacesEnv; waitUntil(p: Promise<unknown>): void }
interface GooglePlace {
  id?: string; displayName?: { text?: string }; formattedAddress?: string
  addressComponents?: { longText?: string; shortText?: string; types?: string[] }[]
  location?: { latitude?: number; longitude?: number }; types?: string[]
  businessStatus?: string; internationalPhoneNumber?: string; nationalPhoneNumber?: string
  regularOpeningHours?: { weekdayDescriptions?: string[] }
  paymentOptions?: PaymentOptions
  websiteUri?: string; attributions?: { provider?: string; providerUri?: string }[]
}
export const terms: Record<SearchCategory, string> = {
  hospital: '動物醫院', sos: '24小時 動物醫院 急診', 'pet-boarding': '寵物旅館 寵物寄宿 狗狗住宿 貓咪住宿 寵物安親住宿 pet boarding pet hotel',
  'pet-friendly-stay': '寵物友善民宿 寵物友善飯店 可帶寵物住宿 寵物友善旅宿 pet-friendly hotel accommodation', park: '狗狗運動公園 寵物活動公園 dog park',
  'home-care': '寵物到府照護', 'rescue-shelter': '動物收容所 犬貓救援 認養', 'pet-memorial': '寵物火化 寵物生命紀念',
  supplies: '寵物用品', training: '寵物訓練', photography: '寵物攝影',
  grooming: '寵物美容', transport: '寵物接送', restaurant: '寵物友善餐廳',
}
// Cost guard: only Essentials/Pro fields. Phone, hours, website and payment fields are Enterprise SKUs and are never requested.
export const LIST_FIELDS = 'places.id,places.displayName,places.formattedAddress,places.addressComponents,places.location,places.types,places.businessStatus,places.attributions'
export const SOS_LIST_FIELDS = LIST_FIELDS
export const DETAIL_FIELDS = 'id,displayName,formattedAddress,addressComponents,location,types,businessStatus,attributions'
const normalize = (s: string) => s.normalize('NFKC').trim().replaceAll('台', '臺')
const text = (s: string) => ({ 'zh-TW': s, 'en-US': s })
export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(status === 429 ? { 'Retry-After': '60' } : {}) } })
}
export function resolveCity(place: GooglePlace) {
  const components = place.addressComponents ?? []
  if (!components.some(c => c.types?.includes('country') && c.shortText === 'TW')) return null
  const matches = components.filter(c => c.types?.some(t => ['administrative_area_level_1', 'administrative_area_level_2', 'locality'].includes(t)))
    .map(c => regions.find(r => r.id === normalize(c.longText ?? ''))?.id).filter((s): s is string => !!s)
  const unique = [...new Set(matches)]
  return unique.length === 1 ? unique[0] : null
}
// Positive outdoor evidence is required; retail/grooming always wins on conflicts.
export function isParkPlace(types: readonly string[] = []) {
  const outdoor = ['park', 'dog_park', 'national_park', 'state_park', 'hiking_area', 'picnic_ground']
  const retail = ['pet_store', 'pet_grooming_service', 'pet_grooming', 'pet_groomer', 'grooming', 'store', 'shopping_mall', 'wholesaler', 'supermarket', 'veterinary_care', 'pet_boarding_service']
  return types.some(type => outdoor.includes(type)) && !types.some(type => retail.includes(type) || type.endsWith('_store'))
}
export function normalizePlace(place: GooglePlace, category: SearchCategory, now: string): PlaceRecord | null {
  const city = resolveCity(place), lat = place.location?.latitude, lng = place.location?.longitude
  if (!city || !place.id || !validPlaceId(place.id) || !place.displayName?.text || !place.formattedAddress ||
    typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng) ||
    Math.abs(lat) > 90 || Math.abs(lng) > 180 || place.businessStatus === 'CLOSED_PERMANENTLY') return null
  if ((category === 'hospital' || category === 'sos') && !place.types?.includes('veterinary_care')) return null
  if (category === 'park' && !isParkPlace(place.types)) return null
  return {
    id: place.id, placeId: place.id, searchCategory: category, name: text(place.displayName.text), address: text(place.formattedAddress),
    ...categories[category], location: { countryCode: 'TW', admin1: city }, gps: { lat, lng },
    phone: place.internationalPhoneNumber?.trim() || place.nationalPhoneNumber?.trim() || undefined,
    // updatedAt is retained for adapter compatibility; neither value claims a Google edit timestamp.
    services: [], fetchedAt: now, updatedAt: now, source: { name: text('Google Maps'), url: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place.displayName.text) + '&query_place_id=' + encodeURIComponent(place.id) },
    is24hCandidate: category === 'sos', verification24h: { ...unverified24h },
    attribution: (place.attributions ?? []).filter(a => a.provider).map(a => ({ provider: a.provider!, uri: a.providerUri })),
  }
}
export function requestQuery(url: URL): SearchQuery | null {
  const allowed = ['scope','category','countryCode','admin1','city','q']
  if ([...url.searchParams.keys()].some(k => !allowed.includes(k))) return null
  const q = parseSearchQuery(url.search)
  return !q.invalid && categoryIds.includes(q.category as SearchCategory) && q.q.length <= 100 ? q : null
}
async function guard(context: Context): Promise<Response | null> {
  const { request, env } = context
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)
  const origin = request.headers.get('Origin')
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') return json({ error: 'forbidden' }, 403)
  if (!GOOGLE_PAID_REQUESTS_ENABLED || env.PLACES_ENABLED !== 'true' || !env.GOOGLE_PLACES_API_KEY || !env.PLACES_GUARD) return json({ error: 'source_unavailable' }, 503)
  const ip = request.headers.get('CF-Connecting-IP')
  if (!ip) return json({ error: 'source_unavailable' }, 503)
  // Rotating digest, never raw IP or search text. Atomic shared counters, not isolate-local limits.
  const window = Math.floor(Date.now() / 60000)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(window + ':' + ip))
  const hash = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2,'0')).join('')
  for (const [key, max] of [[`ip:${hash}`, 6], ['global', 30]] as const) {
    const count = await env.PLACES_GUARD.prepare('INSERT INTO request_limits (key, window, count) VALUES (?, ?, 1) ON CONFLICT(key,window) DO UPDATE SET count=count+1 RETURNING count')
      .bind(key,window).first<{ count: number }>()
    if (!count || count.count > max) return json({ error: 'rate_limited' }, 429)
  }
  context.waitUntil(env.PLACES_GUARD.prepare('DELETE FROM request_limits WHERE window < ?').bind(window - 2).run().catch(() => undefined))
  return null
}
export class GoogleBlocked extends Error { constructor(readonly reason: string) { super(reason) } }
async function google(env: PlacesEnv, path: string, fields: string, body?: unknown, fetcher: typeof fetch = fetch) {
  if (!GOOGLE_PAID_REQUESTS_ENABLED) throw new GoogleBlocked('paid_requests_disabled')
  // Every paid request passes here: field allowlist first, then the atomic monthly reservation. Fail closed.
  if (!fieldMaskAllowed(fields)) throw new GoogleBlocked('forbidden_field')
  let response: Response
  try {
    response = await dispatchGoogleRequest(env.PLACES_GUARD, () => fetcher('https://places.googleapis.com/v1/' + path, {
      method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': env.GOOGLE_PLACES_API_KEY!, 'X-Goog-FieldMask': fields },
      ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(8000), redirect: 'manual',
    }))
  } catch (error) { if (error instanceof QuotaRefused) throw new GoogleBlocked(error.reason); throw error }
  if (!response.ok) throw new Error('upstream_unavailable')
  return response.json()
}
export async function search(context: Context, fetcher: typeof fetch = fetch) {
  const query = requestQuery(new URL(context.request.url))
  if (!query) return json({ error: 'invalid_query' }, 400)
  if (!userInitiated(context.request)) return json({ error: 'background_request_refused' }, 403)
  try {
    const blocked = await guard(context); if (blocked) return blocked
    const category = query.category as SearchCategory
    const data = await google(context.env, 'places:searchText', category === 'sos' ? SOS_LIST_FIELDS : LIST_FIELDS, {
      textQuery: ['台灣', query.admin1, terms[category], query.q].filter(Boolean).join(' '),
      languageCode: 'zh-TW', regionCode: 'TW', pageSize: 10,
      // Broad viewport includes Taiwan's offshore counties. Address components below enforce TW;
      // a rectangle is not a political boundary and regionCode alone is not a country restriction.
      ...(query.scope === 'country' ? { locationRestriction: { rectangle: {
        low: { latitude: 20, longitude: 118 }, high: { latitude: 27, longitude: 123 },
      } } } : {}),
      ...(['hospital','sos'].includes(category) ? { includedType: 'veterinary_care', strictTypeFiltering: true } : {}),
    }, fetcher) as { places?: GooglePlace[] }
    const now = new Date().toISOString()
    const rows = (data.places ?? []).map(p => normalizePlace(p, category, now)).filter((p): p is PlaceRecord => !!p)
    // Never widen city, category, or keyword to compensate for Google's fuzzy matching.
    const results = filterRecords(rows, query)
    const unique = [...new Map(results.map(r => [r.id,r])).values()]
    await Promise.all(unique.map(row => context.env.PLACES_GUARD!.prepare('INSERT OR IGNORE INTO admitted_places (place_id, category) VALUES (?, ?)').bind(row.id,category).run()))
    return json({ records: await ownedMedical(unique as PlaceRecord[],context.env,category), fetchedAt: now, retrievedAt: now })
  } catch (error) { return error instanceof GoogleBlocked ? json({ error: 'quota_guard_blocked', reason: error.reason }, 503) : json({ error: 'source_unavailable' }, 503) }
}
export async function detail(context: Context, placeId: string, fetcher: typeof fetch = fetch) {
  const url = new URL(context.request.url), rawCategory = url.searchParams.get('category') ?? 'hospital'
  const category = rawCategory === 'stay' ? canonicalCategory(rawCategory) : rawCategory
  // Old dog-park admissions refer to parks, so never relabel those places as shelters.
  if (category === 'dog-park' && validPlaceId(placeId) && [...url.searchParams.keys()].every(k => k === 'category') && url.searchParams.getAll('category').length === 1) return Response.redirect(new URL('/api/places/search?category=rescue-shelter&scope=country&countryCode=TW', url).href, 307)
  if (!validPlaceId(placeId) || !categoryIds.includes(category as SearchCategory) || [...url.searchParams.keys()].some(k => k !== 'category') || url.searchParams.getAll('category').length > 1) return json({ error: 'invalid_query' }, 400)
  if (!userInitiated(context.request)) return json({ error: 'background_request_refused' }, 403)
  try {
    const blocked = await guard(context); if (blocked) return blocked
    let admitted = await context.env.PLACES_GUARD!.prepare('SELECT place_id FROM admitted_places WHERE place_id = ? AND category = ?').bind(placeId,category).first<{place_id:string}>()
    // Legacy stay admissions were pet-friendly accommodation, never boarding.
    if (admitted?.place_id !== placeId && category === 'pet-friendly-stay') {
      admitted = await context.env.PLACES_GUARD!.prepare('SELECT place_id FROM admitted_places WHERE place_id = ? AND category = ?').bind(placeId,'stay').first<{place_id:string}>()
    }
    if (admitted?.place_id !== placeId) return json({ error: 'not_found' }, 404)
    const raw = await google(context.env, 'places/' + encodeURIComponent(placeId) + '?languageCode=zh-TW', DETAIL_FIELDS, undefined, fetcher) as GooglePlace
    const row = normalizePlace(raw, category as SearchCategory, new Date().toISOString())
    if (!row || row.placeId !== placeId) return json({ error: 'not_found' }, 404)
    row.hours = text((raw.regularOpeningHours?.weekdayDescriptions ?? []).join(' · '))
    row.website = raw.websiteUri
    row.paymentOptions = raw.paymentOptions
    // Google opening hours never create a Guardian verification record.
    return json({ record: (await ownedMedical([row],context.env,category,false))[0] })
  } catch (error) { return error instanceof GoogleBlocked ? json({ error: 'quota_guard_blocked', reason: error.reason }, 503) : json({ error: 'source_unavailable' }, 503) }
}

// Read-only enrichment. Never persist or overwrite Google content as owned data.
export async function ownedMedical(rows:PlaceRecord[],env:PlacesEnv,category:string,filter=true):Promise<PlaceRecord[]> {
 if(!env.PROVIDER_DB||!rows.length)return rows
 try {
 const refs=await env.PROVIDER_DB.prepare(`SELECT s.source_id,p.is_24h,p.emergency_available,p.emergency_status,p.temporary_closed,p.verified_at,p.verification_expires_at,p.verification_status FROM providers p JOIN provider_source_refs s ON s.provider_id=p.id WHERE s.source='google_place_id' AND s.source_id IN (${rows.map(()=>'?').join(',')}) AND p.name_owned IS NOT NULL AND p.verification_status='verified' AND p.claim_status='verified'`).bind(...rows.map(r=>r.placeId)).all<any>()
 const data=new Map(refs.results.map(p=>[p.source_id,p]))
 return rows.flatMap(row=>{const p=data.get(row.placeId);if(!p)return [row]
 const current=medicalVerificationCurrent(p),notEmergency=p.temporary_closed===1||p.is_24h===0||p.emergency_available===0
 if(filter&&category==='sos'&&notEmergency)return []
 return [{...row,ownedMedical:{is24h:p.is_24h===null?null:p.is_24h===1,emergencyAvailable:p.emergency_available===null?null:p.emergency_available===1,temporaryClosed:p.temporary_closed===1,verified:current},verification24h:current&&p.is_24h===1?{is24hVerified:true,verifiedAt:p.verified_at,verificationExpiresAt:p.verification_expires_at,verificationSource:'Pet Life Center official verification'}:{...unverified24h}}]
 })
 }catch{return rows.map(row=>({...row,verification24h:{...unverified24h}}))}
}

