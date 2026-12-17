// User-initiated location → city preselection. Pure client-side lookup against a static table:
// no reverse-geocoding API, no network request, coordinates are never stored, logged or put in a URL.
import { regions } from './search-contract'

// Anchor points per city (city centre plus extra points for cities that wrap around or stretch past others).
export const cityCenters: Record<string, readonly [number, number]> = {
 '臺北市':[25.0330,121.5654],'新北市':[25.0120,121.4650],'桃園市':[24.9937,121.3010],'臺中市':[24.1477,120.6736],'臺南市':[22.9999,120.2270],'高雄市':[22.6273,120.3014],
 '基隆市':[25.1276,121.7392],'新竹市':[24.8138,120.9675],'嘉義市':[23.4801,120.4491],'新竹縣':[24.8387,121.0178],'苗栗縣':[24.5602,120.8214],'彰化縣':[24.0518,120.5161],
 '南投縣':[23.9157,120.6639],'雲林縣':[23.7092,120.4313],'嘉義縣':[23.4518,120.2555],'屏東縣':[22.5519,120.5487],'宜蘭縣':[24.7021,121.7378],'花蓮縣':[23.9871,121.6015],
 '臺東縣':[22.7583,121.1444],'澎湖縣':[23.5711,119.5793],'金門縣':[24.4493,118.3767],'連江縣':[26.1608,119.9517],
}
const extraAnchors: Record<string, readonly (readonly [number, number])[]> = {
 '臺北市': [[25.132,121.498],[25.125,121.467],[25.088,121.525],[25.083,121.588],[25.055,121.607],[24.988,121.574],[25.150,121.550]],
 '基隆市': [[25.093,121.711],[25.100,121.740]],
 '新北市': [[25.108,121.805],[25.169,121.440],[24.934,121.369],[25.063,121.660],[25.222,121.637],[25.022,121.908],[24.968,121.541],[25.036,121.451],[25.075,121.395]],
 '桃園市': [[24.954,121.225],[24.880,121.287],[25.022,121.338]], '臺中市': [[24.252,120.722],[24.348,120.623],[24.200,121.000]],
 '臺南市': [[23.310,120.317],[23.200,120.200]], '高雄市': [[22.888,120.483],[22.760,120.650],[22.627,120.357]],
 '花蓮縣': [[23.500,121.380],[24.150,121.620]], '南投縣': [[23.965,120.969],[23.700,120.900]], '屏東縣': [[22.003,120.744],[22.670,120.490]],
 '宜蘭縣': [[24.595,121.857],[24.677,121.769]], '嘉義縣': [[23.551,120.431],[23.450,120.800]], '苗栗縣': [[24.690,120.870],[24.400,120.780]],
}
const centroids: Record<string, readonly (readonly [number, number])[]> = Object.fromEntries(Object.entries(cityCenters).map(([id, c]) => [id, [c, ...(extraAnchors[id] ?? [])]]))
const ISLAND_KM: Record<string, number> = { '澎湖縣': 35, '金門縣': 20, '連江縣': 25 }
const MAINLAND_BOX = { minLat: 21.7, maxLat: 25.4, minLng: 119.9, maxLng: 122.1 }
// A city-centre distance is only a rough proxy for an administrative boundary (e.g. 新北市 surrounds 臺北市 and
// 基隆市). So we never claim certainty near a border: any other city whose centre is "about as close" is returned
// as a candidate and the UI asks the user to confirm instead of silently preselecting.
const AMBIGUITY_RATIO = 1.6, AMBIGUITY_EXTRA_KM = 3
function km(a: readonly [number, number], b: readonly [number, number]) {
 const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r
 const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2
 return 12742 * Math.asin(Math.sqrt(h))
}
/** Candidate cities for a position, nearest first. Empty when the point is not in Taiwan's cities. */
export function candidateRegions(lat: number, lng: number, accuracyM = 0): string[] {
 if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return []
 const ranked = regions.flatMap(region => { const c = centroids[region.id]; return c ? [{ id: region.id, d: Math.min(...c.map(a => km([lat, lng], a))) }] : [] }).sort((a, b) => a.d - b.d)
 const best = ranked[0]; if (!best) return []
 const inMainland = lat >= MAINLAND_BOX.minLat && lat <= MAINLAND_BOX.maxLat && lng >= MAINLAND_BOX.minLng && lng <= MAINLAND_BOX.maxLng
 const onIsland = ranked.some(r => ISLAND_KM[r.id] !== undefined && r.d <= ISLAND_KM[r.id])
 if (!inMainland && !onIsland) return []
 // The reported accuracy radius widens the uncertainty: anything the true position could be closer to is a candidate.
 const limit = best.d * AMBIGUITY_RATIO + AMBIGUITY_EXTRA_KM + (Number.isFinite(accuracyM) && accuracyM > 0 ? accuracyM / 1000 : 0)
 return ranked.filter(r => r.d <= limit && (inMainland || ISLAND_KM[r.id] === undefined || r.d <= ISLAND_KM[r.id])).slice(0, 3).map(r => r.id)
}
/** Single best guess (kept for callers that only need one city); prefer candidateRegions near borders. */
export function nearestRegion(lat: number, lng: number): string | null { return candidateRegions(lat, lng)[0] ?? null }
export type LocateResult = { status: 'suggest'; candidates: string[] } | { status: 'denied' | 'unavailable' | 'timeout' | 'outside' | 'unreliable' }
/** Accuracy radius (metres) above which a fix is too coarse to suggest a city. */
export const MAX_ACCURACY_M = 3000
export const validAccuracy = (a: unknown): a is number => typeof a === 'number' && Number.isFinite(a) && a > 0 && a <= MAX_ACCURACY_M
export interface GeolocationLike { getCurrentPosition(ok: (p: { coords: { latitude: number; longitude: number; accuracy?: number } }) => void, fail: (e: { code: number }) => void, options?: { enableHighAccuracy?: boolean; timeout?: number; maximumAge?: number }): void }
/** One explicit, one-shot request (no continuous tracking, nothing persisted); low accuracy is enough for a city.
 *  The result is only ever a SUGGESTION list: the caller must have the user pick/confirm a city; nothing is auto-applied.
 *  A missing/invalid/too-coarse accuracy value means "unreliable" and no city is suggested at all. */
export function locateOnce(geo: GeolocationLike | undefined | null): Promise<LocateResult> {
 return new Promise(resolve => {
  if (!geo) return resolve({ status: 'unavailable' })
  try {
   geo.getCurrentPosition(
    p => {
     const { latitude, longitude, accuracy } = p.coords
     if (!validAccuracy(accuracy)) return resolve({ status: 'unreliable' })
     const c = candidateRegions(latitude, longitude, accuracy)
     resolve(c.length === 0 ? { status: 'outside' } : { status: 'suggest', candidates: c })
    },
    e => resolve({ status: e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable' }),
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 })
  } catch { resolve({ status: 'unavailable' }) }
 })
}
