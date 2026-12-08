import type { LiveLocale } from './routes'
// Country-specific interpretation lives in config; optional fields do not imply coverage.
export interface Location {
 countryCode: string
 admin1: string
 admin2?: string
 locality?: string
 postalCode?: string
 latitude?: number
 longitude?: number
}
export interface CountryConfig {
 code: string; name: Record<LiveLocale, string>; enabled: boolean
 requiredRegions: readonly ('admin1' | 'locality')[]
 optionalRegions: readonly ('admin1' | 'admin2' | 'locality')[]
}
export const countryConfigs: readonly CountryConfig[] = [
 {code:'TW',name:{'zh-TW':'台灣','en-US':'Taiwan'},enabled:true,requiredRegions:['admin1'],optionalRegions:[]},
 {code:'JP',name:{'zh-TW':'日本','en-US':'Japan'},enabled:false,requiredRegions:['admin1'],optionalRegions:[]},
 {code:'SG',name:{'zh-TW':'新加坡','en-US':'Singapore'},enabled:false,requiredRegions:[],optionalRegions:['admin1']},
 {code:'US',name:{'zh-TW':'美國','en-US':'United States'},enabled:false,requiredRegions:['admin1','locality'],optionalRegions:[]},
 {code:'MY',name:{'zh-TW':'馬來西亞','en-US':'Malaysia'},enabled:false,requiredRegions:['admin1','locality'],optionalRegions:[]},
]
export const resolveCountryConfig = (code: string) => countryConfigs.find(country => country.code === code)
export const enabledCountries = countryConfigs.filter(country => country.enabled)
// P1-B contract only: no permission requests, persistence, provider or distance calculation.
export interface NearbyRequest {
 countryCode: string
 origin: { latitude: number; longitude: number; accuracyMeters: number; capturedAt: string }
 radiusKm: number
 consent: 'granted'
}
export type NearbyResult = {status:'disabled' | 'denied' | 'unavailable' | 'timeout'} | {status:'ready'; location: Location}
export const nearbyConfig = {enabled:false, phase:'P1-B', fallback:'explicit-region', persistCoordinates:false} as const
