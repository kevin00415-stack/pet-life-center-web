import type { EnvironmentSnapshot } from '../../domain'
import type { AppLocale } from '../../i18n/translations'
import type { GeolocationPort, WeatherContextResult, WeatherContextState, WeatherLocation, WeatherProviderAdapter } from './weather-types'

const LAST_MANUAL_LOCATION_KEY = 'guardian.environment.last-manual-location.v1'

export function resolveLocationLabel(result: Pick<WeatherContextResult, 'location'>, locale: AppLocale) {
  return result.location.labels?.[locale] || result.location.fallbackLabel
}

export function createEnvironmentSnapshot(state: WeatherContextState, capturedAt = new Date().toISOString()): EnvironmentSnapshot {
  if (state.status !== 'AVAILABLE' || !state.result || !state.locationSource) {
    return { availability: 'UNKNOWN', capturedAt }
  }

  const { location, observation } = state.result
  return {
    availability: 'AVAILABLE',
    capturedAt,
    locationRef: { ...location.ref },
    locationLabel: location.fallbackLabel,
    locationLabels: location.labels ? { ...location.labels } : undefined,
    locationSource: state.locationSource,
    weatherConditionCode: observation.weatherConditionCode,
    temperatureCelsius: observation.temperatureCelsius,
    relativeHumidityPercent: observation.relativeHumidityPercent,
    weatherObservedAt: observation.weatherObservedAt,
    weatherSource: observation.weatherSource,
  }
}

export function saveLastManualLocation(storage: Pick<Storage, 'setItem'>, location: WeatherLocation) {
  storage.setItem(LAST_MANUAL_LOCATION_KEY, JSON.stringify(location))
}

export function loadLastManualLocation(storage: Pick<Storage, 'getItem'>): WeatherLocation | undefined {
  try {
    const raw = storage.getItem(LAST_MANUAL_LOCATION_KEY)
    if (!raw) return undefined
    const value = JSON.parse(raw) as Partial<WeatherLocation>
    if (!value.ref || typeof value.ref.id !== 'string' || typeof value.ref.provider !== 'string' || typeof value.ref.countryCode !== 'string' || typeof value.fallbackLabel !== 'string') return undefined
    return value as WeatherLocation
  } catch {
    return undefined
  }
}

function errorCode(error: unknown): NonNullable<WeatherContextState['errorCode']> {
  const message = error instanceof Error ? error.message : ''
  if (message === 'LOCATION_PERMISSION_DENIED') return 'LOCATION_PERMISSION_DENIED'
  if (message === 'LOCATION_UNAVAILABLE') return 'LOCATION_UNAVAILABLE'
  if (message === 'PROVIDER_NOT_CONFIGURED') return 'PROVIDER_NOT_CONFIGURED'
  return 'WEATHER_UNAVAILABLE'
}

export async function requestCurrentLocationWeather(adapter: WeatherProviderAdapter, geolocation: GeolocationPort, locale: AppLocale): Promise<WeatherContextState> {
  try {
    const coordinates = await geolocation.getCurrentPosition()
    const result = await adapter.getCurrentLocationWeather(coordinates, locale)
    return { status: 'AVAILABLE', locationSource: 'CURRENT_LOCATION', result }
  } catch (error) {
    const code = errorCode(error)
    return { status: code === 'LOCATION_PERMISSION_DENIED' ? 'PERMISSION_DENIED' : 'UNAVAILABLE', locationSource: 'CURRENT_LOCATION', errorCode: code }
  }
}

export async function requestManualLocationWeather(adapter: WeatherProviderAdapter, location: WeatherLocation, locale: AppLocale): Promise<WeatherContextState> {
  try {
    const result = await adapter.getManualLocationWeather(location, locale)
    return { status: 'AVAILABLE', locationSource: 'MANUAL_LOCATION', result }
  } catch (error) {
    return { status: 'UNAVAILABLE', locationSource: 'MANUAL_LOCATION', errorCode: errorCode(error) }
  }
}
