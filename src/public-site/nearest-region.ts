// User-initiated location → city preselection. Pure client-side lookup against a static table:
// no reverse-geocoding API, no network request, coordinates are never stored, logged or put in a URL.
import { regions } from './search-contract'

const centroids: Record<string, readonly [number, number]> = {
 '臺北市':[25.0330,121.5654],'新北市':[25.0120,121.4650],'桃園市':[24.9937,121.3010],'臺中市':[24.1477,120.6736],'臺南市':[22.9999,120.2270],'高雄市':[22.6273,120.3014],
 '基隆市':[25.1276,121.7392],'新竹市':[24.8138,120.9675],'嘉義市':[23.4801,120.4491],'新竹縣':[24.8387,121.0178],'苗栗縣':[24.5602,120.8214],'彰化縣':[24.0518,120.5161],
 '南投縣':[23.9157,120.6639],'雲林縣':[23.7092,120.4313],'嘉義縣':[23.4518,120.2555],'屏東縣':[22.5519,120.5487],'宜蘭縣':[24.7021,121.7378],'花蓮縣':[23.9871,121.6015],
 '臺東縣':[22.7583,121.1444],'澎湖縣':[23.5711,119.5793],'金門縣':[24.4493,118.3767],'連江縣':[26.1608,119.9517],
}
const MAX_KM = 60
function km(a: readonly [number, number], b: readonly [number, number]) {
 const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r
 const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2
 return 12742 * Math.asin(Math.sqrt(h))
}
/** Approximate nearest city (city-centre distance, not an administrative boundary test). null when not in Taiwan. */
export function nearestRegion(lat: number, lng: number): string | null {
 if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
 let best: string | null = null, bestKm = Infinity
 for (const region of regions) {
  const c = centroids[region.id]; if (!c) continue
  const d = km([lat, lng], c); if (d < bestKm) { bestKm = d; best = region.id }
 }
 return bestKm <= MAX_KM ? best : null
}
export type LocateResult = { status: 'ready'; admin1: string } | { status: 'denied' | 'unavailable' | 'timeout' | 'outside' }
export interface GeolocationLike { getCurrentPosition(ok: (p: { coords: { latitude: number; longitude: number } }) => void, fail: (e: { code: number }) => void, options?: { enableHighAccuracy?: boolean; timeout?: number; maximumAge?: number }): void }
/** One explicit, one-shot request (no continuous tracking, nothing persisted); low accuracy is enough for a city. */
export function locateOnce(geo: GeolocationLike | undefined | null): Promise<LocateResult> {
 return new Promise(resolve => {
  if (!geo) return resolve({ status: 'unavailable' })
  try {
   geo.getCurrentPosition(
    p => { const admin1 = nearestRegion(p.coords.latitude, p.coords.longitude); resolve(admin1 ? { status: 'ready', admin1 } : { status: 'outside' }) },
    e => resolve({ status: e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable' }),
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 })
  } catch { resolve({ status: 'unavailable' }) }
 })
}
