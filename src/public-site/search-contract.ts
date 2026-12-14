import type { Location } from './location-contract'
import { resolveCountryConfig } from './location-contract'
import type { LiveLocale } from './routes'
export type LocalizedText = Record<LiveLocale, string>
export const governmentSources = {
 hospital: { url: 'https://data.gov.tw/dataset/8705', endpoint: 'https://data.moa.gov.tw/Service/OpenData/DataFileService.aspx?IsTransData=1&UnitId=078', name: '獸醫師(佐)開業執照', english: 'Veterinary clinic registration', metadataYear: 2026 },
 'pet-boarding': { url: 'https://data.gov.tw/dataset/97070', endpoint: 'https://data.moa.gov.tw/Service/OpenData/TransService.aspx?IsTransData=1&UnitId=fNT9RMo8PQRO', name: '合法特定寵物業名單', english: 'Licensed specific pet businesses', metadataYear: 2026 },
 "supplies": {"url": "https://data.gov.tw/dataset/82609", "name": "經濟部商業發展署 · 寵物食品及其用品零售業商業登記", "english": "Administration of Commerce · registered pet food/supply retailers", "metadataYear": 2026},
 "grooming": {"url": "https://data.gov.tw/dataset/82609", "name": "經濟部商業發展署 · 商業登記（名稱載明寵物美容）", "english": "Administration of Commerce · registrations naming pet grooming", "metadataYear": 2026},
 "training": {"url": "https://data.gov.tw/dataset/82609", "name": "經濟部商業發展署 · 商業登記（名稱載明動物訓練）", "english": "Administration of Commerce · registrations naming animal training", "metadataYear": 2026},
 "home-care": {"url": "https://data.gcis.nat.gov.tw/od/detail?oid=7B7C88D6-A2F0-4DF4-AB15-CC5D3C6F073C", "name": "經濟部商業發展署 · 公司登記／業者服務公示", "english": "Administration of Commerce · company registration / provider service notice", "metadataYear": 2026},
 "sos": {"url": "https://data.taipei/dataset/detail?id=55abae3d-57e3-4793-b68f-e4917f4e6b6a", "name": "臺北市動物保護處 · 夜間急診或24小時營業動物醫院一覽表（2024-12-25版）", "english": "Taipei Animal Protection Office · night/emergency or 24-hour clinics (2024-12-25 edition)", "metadataYear": 2026},
 "park": {"url": "https://opendata.tycg.gov.tw/datalist/cb8fac1a-31ba-4439-8712-d938dd1ae943", "name": "桃園市政府 · 寵物友善公園名單（114年資料）", "english": "Taoyuan City Government · pet-friendly park notices (2025 data)", "metadataYear": 2026},
 "pet-friendly-shop": {"url": "https://data.gov.tw/dataset/170207", "name": "臺南市政府農業局、嘉義市政府 · 寵物友善店家公開名冊", "english": "Tainan City Agriculture Bureau and Chiayi City Government · pet-friendly shop open data", "metadataYear": 2026},
 "pet-memorial": {"url": "https://www.animal.taichung.gov.tw/1521448/1521512/1521535/2079783", "name": "臺中市動物保護防疫處 · 寵物生命紀念業許可名單", "english": "Taichung Animal Protection Office · permitted pet memorial businesses", "metadataYear": 2026},
 "transport": {"url": "https://www.traffic.taichung.gov.tw/content/index.asp?Parser=1,7,635,495", "name": "臺中市政府交通局 · 寵物友善計程車資訊", "english": "Taichung Transportation Bureau · pet-friendly taxi notice", "metadataYear": 2026},
 "restaurant": {"url": "https://www-ws.gov.taipei/Download.ashx?icon=..pdf&n=6Ie65YyX5biC5YuV54mp5Y%2BL5ZaE56m66ZaT5ZCN5YaKLTExNTAzMjYucGRm&u=LzAwMS9VcGxvYWQvNDExL3JlbGZpbGUvMTgzMTgvMTIzNzk1LzJkOTZhNDYwLWVlNGItNDViNi1hODBmLTkwYTUxYWIwMTc5Yi5wZGY%3D", "name": "臺北市動物保護處 · 寵物友善店家公示名單（115-03-26）", "english": "Taipei Animal Protection Office · pet-friendly business notice (2026-03-26)", "metadataYear": 2026},
 "photography": {"url": "https://www-ws.gov.taipei/Download.ashx?icon=..pdf&n=6Ie65YyX5biC5YuV54mp5Y%2BL5ZaE56m66ZaT5ZCN5YaKLTExNTAzMjYucGRm&u=LzAwMS9VcGxvYWQvNDExL3JlbGZpbGUvMTgzMTgvMTIzNzk1LzJkOTZhNDYwLWVlNGItNDViNi1hODBmLTkwYTUxYWIwMTc5Yi5wZGY%3D", "name": "臺北市動物保護處 · 寵物攝影友善店家公示名單（115-03-26）", "english": "Taipei Animal Protection Office · pet photography business notice (2026-03-26)", "metadataYear": 2026},
 "rescue-shelter": {"url": "https://animal.moa.gov.tw/Frontend/PublicShelter", "name": "農業部 · 公立收容所公示資料", "english": "Ministry of Agriculture · public shelter notices", "metadataYear": 2026},
 "pet-friendly-stay": {"url": "https://data.gov.tw/dataset/7780", "name": "交通部觀光署 · 旅宿登記與寵物友善服務公示", "english": "Tourism Administration · registered accommodation / pet-friendly service notices", "metadataYear": 2026},
} as const
export type GovernmentCategory = keyof typeof governmentSources
export const governmentCategory = (category: string): category is GovernmentCategory => Object.hasOwn(governmentSources, category)
export const governmentLicense = 'https://data.gov.tw/license'

export const categoryIds = ['sos', 'hospital', 'pet-boarding', 'pet-friendly-stay', 'pet-friendly-shop', 'home-care', 'rescue-shelter', 'grooming', 'transport', 'restaurant', 'supplies', 'training', 'photography', 'pet-memorial', 'park'] as const
// Parks remain distinct; old dog-park search URLs normalize to rescue.
export const visibleCategoryIds = categoryIds
export const canonicalCategory = (category: string) => category === 'stay' ? 'pet-friendly-stay' : category === 'dog-park' ? 'rescue-shelter' : category
export type SearchCategory = typeof categoryIds[number]
// Website-only taxonomy extension. Never changes an existing App taxonomy.
export const categories: Record<SearchCategory, { mainCategory: string; subCategory: string }> = {
  sos: { mainCategory: 'medical', subCategory: 'emergency24h' },
  hospital: { mainCategory: 'medical', subCategory: 'hospital' },
  'pet-boarding': { mainCategory: 'life', subCategory: 'pet-boarding' },
  'pet-friendly-stay': { mainCategory: 'life', subCategory: 'pet-friendly-stay' }, park: { mainCategory: 'life', subCategory: 'park' },
  grooming: { mainCategory: 'life', subCategory: 'grooming' }, transport: { mainCategory: 'life', subCategory: 'transport' },
  'home-care': { mainCategory: 'life', subCategory: 'home-care' },
  'rescue-shelter': { mainCategory: 'life', subCategory: 'rescue-shelter' },
  'pet-memorial': { mainCategory: 'life', subCategory: 'pet-memorial' },
  'pet-friendly-shop': { mainCategory: 'life', subCategory: 'pet-friendly-shop' },
  supplies: { mainCategory: 'life', subCategory: 'supplies' },
  training: { mainCategory: 'life', subCategory: 'training' },
  photography: { mainCategory: 'life', subCategory: 'photography' },
  restaurant: { mainCategory: 'life', subCategory: 'restaurant' },
}
export interface Region { id: string; name: LocalizedText }
export const regionCoverage = { expectedCities: 22, countryCode: 'TW', level: 'admin1' } as const
export const regions: readonly Region[] = [
 ['臺北市','Taipei City'],['新北市','New Taipei City'],['桃園市','Taoyuan City'],['臺中市','Taichung City'],['臺南市','Tainan City'],['高雄市','Kaohsiung City'],
 ['基隆市','Keelung City'],['新竹市','Hsinchu City'],['嘉義市','Chiayi City'],['新竹縣','Hsinchu County'],['苗栗縣','Miaoli County'],['彰化縣','Changhua County'],
 ['南投縣','Nantou County'],['雲林縣','Yunlin County'],['嘉義縣','Chiayi County'],['屏東縣','Pingtung County'],['宜蘭縣','Yilan County'],['花蓮縣','Hualien County'],
 ['臺東縣','Taitung County'],['澎湖縣','Penghu County'],['金門縣','Kinmen County'],['連江縣','Lienchiang County'],
].map(([id,en]) => ({ id, name: { 'zh-TW': id, 'en-US': en } }))
export type SearchScope = 'country' | 'admin1'
// Optional only for legacy in-process callers; parsed and serialized URLs always have an explicit scope.
export interface SearchQuery { scope?: SearchScope; category: string; countryCode: string; admin1: string; q: string; district?: string; invalid?: boolean }
/** V1.3.1: an optional district narrows a city search by address text. Chinese district names only (e.g. 大安區); valid only together with a city. */
export const DISTRICT_PATTERN = /^[\u4e00-\u9fff]{1,5}[區鄉鎮市]$/
export const normalizeDistrict = (s: string) => s.normalize('NFKC').trim().replaceAll('台','臺')
export const queryScope = (query: SearchQuery): SearchScope => query.scope ?? (query.admin1.trim() || query.category === 'sos' ? 'admin1' : 'country')
export interface SearchRecord {
 publication?: LocalizedText; serviceUrl?: string; governmentRefs?: string[];
 registration?: { licenseNumber: string; status: LocalizedText; expiresOn?: string };
 placeId?: string; is24hCandidate?: boolean; searchCategory?: SearchCategory;
 id: string; name: LocalizedText; mainCategory: string; subCategory: string; location: Location;
 address: LocalizedText; phone?: string; hours?: LocalizedText; is24h?: boolean; services: LocalizedText[];
 gps?: { lat: number; lng: number }; gpsSource?: GpsSource; distanceKm?: number; updatedAt?: string; fetchedAt?: string;
 source: { name: LocalizedText; url?: string }; fixture?: boolean;
}
export const emptyQuery: SearchQuery = { category: '', countryCode: 'TW', admin1: '', q: '' }
const exact = (s: string) => s.normalize('NFKC').trim().toLocaleLowerCase()
const regionName = (s: string, countryCode: string) => countryCode === 'TW' ? exact(s).replaceAll('台','臺') : exact(s)
export function validQuery(query: SearchQuery) {
 return !query.invalid && resolveCountryConfig(query.countryCode)?.enabled === true &&
  (!query.category || categoryIds.includes(canonicalCategory(query.category) as SearchCategory)) &&
  (queryScope(query) === 'country'
   ? query.category !== 'sos' && !query.admin1.trim()
   : queryScope(query) === 'admin1' && !!query.admin1.trim() && regions.some(r => regionName(r.id,query.countryCode) === regionName(query.admin1,query.countryCode)))
}
export function parseSearchQuery(search: string): SearchQuery {
 const params = new URLSearchParams(search)
 const result = { ...emptyQuery }
 for (const key of ['category','admin1','q'] as const) result[key] = (params.get(key) ?? '').trim()
 result.category = canonicalCategory(result.category)
 result.countryCode = (params.get('countryCode') ?? 'TW').trim()
 // City URLs stay valid. A district is accepted only with a city, as a narrowing address-text filter; otherwise the URL fails closed.
 const district = normalizeDistrict(params.get('district') ?? '')
 if (district) result.district = district
 if (!params.has('admin1')) result.admin1 = (params.get('city') ?? '').trim()
 const scope = params.get('scope')
 result.scope = scope === null ? queryScope(result) : scope as SearchScope
 result.invalid = (scope !== null && scope !== 'country' && scope !== 'admin1') || ['scope','category','countryCode','admin1','city','district','q'].some(key => params.getAll(key).length > 1) ||
  (!!district && (!result.admin1.trim() || !DISTRICT_PATTERN.test(district))) || ['admin2','locality','postalCode','latitude','longitude','nearby','radiusKm'].some(key=>params.has(key)) ||
  (params.has('city') && params.has('admin1') && regionName(params.get('city')!,result.countryCode) !== regionName(result.admin1,result.countryCode)) ||
  (params.has('city') && result.countryCode !== 'TW')
 result.invalid = !validQuery(result)
 return result
}
export function searchParams(query: SearchQuery) {
 if (!validQuery(query)) throw new Error('invalid_search_query')
 const params = new URLSearchParams()
 params.set('scope',queryScope(query))
 for(const key of ['countryCode','category','admin1','q'] as const) if(query[key].trim()) params.set(key,key === 'category' ? canonicalCategory(query[key].trim()) : query[key].trim())
 if(query.district?.trim()) params.set('district',normalizeDistrict(query.district))
 return params.toString()
}
export function filterRecords(records: readonly SearchRecord[], query: SearchQuery): SearchRecord[] {
 if (!validQuery(query)) return []
 const category = query.category ? categories[canonicalCategory(query.category) as SearchCategory] : undefined
 const words = regionName(query.q,query.countryCode).split(/\s+/).filter(Boolean)
 return records.filter(row => {
  if(row.location.countryCode !== query.countryCode) return false
  if(queryScope(query) === 'admin1' && regionName(row.location.admin1,query.countryCode) !== regionName(query.admin1,query.countryCode)) return false
  if(query.district && !regionName(row.address['zh-TW'] ?? '',query.countryCode).includes(regionName(query.district,query.countryCode))) return false
  if(category && (row.mainCategory !== category.mainCategory || (query.category === 'sos' ? row.is24h !== true && row.is24hCandidate !== true : canonicalCategory(row.subCategory) !== category.subCategory))) return false
  if (!words.length) return true
  const text = regionName([...Object.values(row.name), ...Object.values(row.address), ...row.services.flatMap(s => Object.values(s))].join(' '),query.countryCode)
  return words.every(word => text.includes(word))
 })
}
/** Where a coordinate came from. Only these may be plotted; a point with no/unknown source (or a centroid) never is. */
export const GPS_SOURCES = ['government', 'merchant-confirmed', 'approved-geocoder'] as const
export type GpsSource = (typeof GPS_SOURCES)[number]
export type SearchProvider = (query: SearchQuery) => Promise<readonly SearchRecord[]>
// Live government and reviewed business data; no embedded listings or Google fallback.
export const productionRecords: readonly SearchRecord[] = Object.freeze([])
export const productionProvider: SearchProvider = async query => {
 if (!validQuery(query) || !governmentCategory(canonicalCategory(query.category)) || query.q.length > 100) return []
 const sources = await Promise.allSettled(['/api/places/search?', '/api/providers/search?'].map(async path => {
  const response = await fetch(path + searchParams({ ...query, district: undefined }), { signal: AbortSignal.timeout(20000), cache: 'no-store' })
  if (!response.ok) throw new Error('source_unavailable')
  const data = await response.json() as { records?: SearchRecord[] }
  if (!Array.isArray(data.records)) throw new Error('invalid_source')
  return data.records
 }))
 const government = sources[0].status === 'fulfilled' ? sources[0].value : []
 const merchants = sources[1].status === 'fulfilled' ? sources[1].value : []
 if (sources[0].status === 'rejected' && !merchants.length) throw new Error('source_unavailable')
 const remaining = new Set(merchants)
 const records = government.map(row => {
  const merchant = merchants.find(p => p.governmentRefs?.includes(row.id))
  if (!merchant) return row
  remaining.delete(merchant)
  return { ...row, phone: merchant.phone || row.phone, publication: merchant.publication, serviceUrl: merchant.serviceUrl,
   ...(!row.gps && merchant.gps ? { gps: merchant.gps, gpsSource: merchant.gpsSource } : {}) }
 })
 return [...records, ...remaining]
}
export async function runSearch(query: SearchQuery, provider: SearchProvider = productionProvider) {
 if (!validQuery(query)) return []
 return filterRecords((await provider(query)).filter(row => !row.fixture), query)
}
export function safeSourceUrl(value?: string) {
 try { const url = new URL(value ?? ''); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null } catch { return null }
}
export function navigationUrl(gps?: SearchRecord['gps']) {
 return gps && Number.isFinite(gps.lat) && Number.isFinite(gps.lng) && Math.abs(gps.lat) <= 90 && Math.abs(gps.lng) <= 180
  ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(gps.lat + ',' + gps.lng) : null
}
// Free deep links only (no Directions/Routes API, no key, no paid SKU). The destination is the public
// place coordinate or address; the user's own position is never read or sent by this site.
export type NavigationLinks = { kind: 'precise' | 'approximate'; google: string; apple: string }
const hasStreetAddress = (a: string) => a.length >= 6 && (/號/.test(a) || (/[路街道段巷弄]/.test(a) && /[0-9０-９]/.test(a)) || /^\d+[\w\s.,'-]*\s(st|street|rd|road|ave|avenue|blvd|ln|lane|dr|drive)\b/i.test(a))
/** Navigation targets, best information first:
 *  1. valid GPS → coordinates (precise);  2. a full street address → the address (precise);
 *  3. only a district + the shop name → a map *search* for "name district" (approximate, labelled as search);
 *  4. otherwise null (no button). Free deep links only; the user's own position is never read or sent. */
export function navigationLinks(row: { gps?: SearchRecord['gps']; address?: Record<string, string>; name?: Record<string, string>; location?: { admin1?: string } }, locale: 'zh-TW' | 'en-US' = 'zh-TW'): NavigationLinks | null {
 const gps = row.gps
 if (gps && Number.isFinite(gps.lat) && Number.isFinite(gps.lng) && Math.abs(gps.lat) <= 90 && Math.abs(gps.lng) <= 180) {
  const q = encodeURIComponent(gps.lat + ',' + gps.lng)
  return { kind: 'precise', google: 'https://www.google.com/maps/dir/?api=1&destination=' + q, apple: 'https://maps.apple.com/?daddr=' + q + '&dirflg=d' }
 }
 const address = (row.address?.[locale] ?? '').trim(), name = (row.name?.[locale] ?? '').trim()
 if (address && address.length <= 300 && hasStreetAddress(address)) {
  const q = encodeURIComponent(address)
  return { kind: 'precise', google: 'https://www.google.com/maps/dir/?api=1&destination=' + q, apple: 'https://maps.apple.com/?daddr=' + q + '&dirflg=d' }
 }
 const area = address || (row.location?.admin1 ?? '').trim()
 if (name && area) {
  const text = (name + ' ' + area).slice(0, 300), q = encodeURIComponent(text)
  return { kind: 'approximate', google: 'https://www.google.com/maps/search/?api=1&query=' + q, apple: 'https://maps.apple.com/?q=' + q }
 }
 return null
}
export function phoneUrl(phone?: string) { return phone && /^\+?[\d ()-]{5,25}$/.test(phone) ? 'tel:' + phone.replace(/[ ()-]/g,'') : null }
