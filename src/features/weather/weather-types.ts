import type { AppLocale } from '../../i18n/translations'
import type { EnvironmentLocationRef, EnvironmentLocationSource, WeatherConditionCode } from '../../domain'

export type TransientCoordinates = Readonly<{ latitude: number; longitude: number }>

export type WeatherLocation = Readonly<{
  ref: EnvironmentLocationRef
  fallbackLabel: string
  labels?: Partial<Record<AppLocale, string>>
}>

export type WeatherObservation = Readonly<{
  weatherConditionCode: WeatherConditionCode
  temperatureCelsius: number | null
  relativeHumidityPercent: number | null
  weatherObservedAt: string
  weatherSource: string
}>

export type WeatherContextResult = Readonly<{
  location: WeatherLocation
  observation: WeatherObservation
}>

export type WeatherContextState = Readonly<{
  status: 'IDLE' | 'LOADING' | 'AVAILABLE' | 'UNAVAILABLE' | 'PERMISSION_DENIED'
  locationSource?: EnvironmentLocationSource
  result?: WeatherContextResult
  errorCode?: 'PROVIDER_NOT_CONFIGURED' | 'LOCATION_PERMISSION_DENIED' | 'LOCATION_UNAVAILABLE' | 'WEATHER_UNAVAILABLE'
}>

export interface WeatherProviderAdapter {
  readonly id: string
  getCurrentLocationWeather(coordinates: TransientCoordinates, locale: AppLocale): Promise<WeatherContextResult>
  searchLocations(query: string, locale: AppLocale): Promise<WeatherLocation[]>
  getManualLocationWeather(location: WeatherLocation, locale: AppLocale): Promise<WeatherContextResult>
}

export interface GeolocationPort {
  getCurrentPosition(): Promise<TransientCoordinates>
}
