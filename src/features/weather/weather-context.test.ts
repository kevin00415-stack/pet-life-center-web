import { describe, expect, test } from 'vitest'
import type { EnvironmentSnapshot } from '../../domain'
import { setLocale, translate, type AppLocale } from '../../i18n/translations'
import type { TranslationKeys } from '../../i18n/zh-TW'
import { createLocalTestWeatherAdapter } from './local-test-weather-adapter'
import {
  createEnvironmentSnapshot,
  loadLastManualLocation,
  requestCurrentLocationWeather,
  requestManualLocationWeather,
  resolveLocationLabel,
  saveLastManualLocation,
} from './weather-context'
import {
  formatEnvironmentTimestamp,
  formatWeatherCondition,
  formatWeatherHumidity,
  formatWeatherTemperature,
  resolveSnapshotLocation,
} from './weather-presentation'
import type { GeolocationPort, WeatherContextResult, WeatherLocation } from './weather-types'

const locales = ['zh-TW', 'zh-CN', 'en-US', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR'] as const satisfies readonly AppLocale[]
const location: WeatherLocation = {
  ref: { provider: 'fixture', id: 'TW-TNN', countryCode: 'TW', regionCode: 'TNN' },
  fallbackLabel: 'Tainan',
  labels: { 'zh-TW': '台南市', 'en-US': 'Tainan', 'ja-JP': '台南市', 'ko-KR': '타이난시' },
}
const result: WeatherContextResult = {
  location,
  observation: {
    weatherConditionCode: 'CLOUDY',
    temperatureCelsius: 28,
    relativeHumidityPercent: 78,
    weatherObservedAt: '2026-08-09T10:30:00+08:00',
    weatherSource: 'fixture-weather',
  },
}
const adapter = createLocalTestWeatherAdapter([{ location, result }])
const geolocation: GeolocationPort = { getCurrentPosition: async () => ({ latitude: 22.99, longitude: 120.21 }) }

const tFor = (locale: AppLocale) => (key: TranslationKeys) => translate(key, locale)

describe('Guardian App environment context', () => {
  test('gets current-location weather without returning or persisting precise coordinates', async () => {
    const state = await requestCurrentLocationWeather(adapter, geolocation, 'zh-TW')
    expect(state).toMatchObject({ status: 'AVAILABLE', locationSource: 'CURRENT_LOCATION' })
    const snapshot = createEnvironmentSnapshot(state, '2026-08-09T10:31:00+08:00')
    expect(snapshot).toMatchObject({ availability: 'AVAILABLE', locationSource: 'CURRENT_LOCATION', weatherConditionCode: 'CLOUDY', temperatureCelsius: 28, relativeHumidityPercent: 78 })
    expect(JSON.stringify(snapshot)).not.toMatch(/latitude|longitude|22\.99|120\.21/)
  })

  test('keeps the app usable when location permission is denied', async () => {
    const denied: GeolocationPort = { getCurrentPosition: async () => { throw new Error('LOCATION_PERMISSION_DENIED') } }
    await expect(requestCurrentLocationWeather(adapter, denied, 'en-US')).resolves.toEqual({
      status: 'PERMISSION_DENIED', locationSource: 'CURRENT_LOCATION', errorCode: 'LOCATION_PERMISSION_DENIED',
    })
  })

  test('supports manual location search, selection, persistence, and return to current location', async () => {
    expect(await adapter.searchLocations('tainan', 'en-US')).toEqual([location])
    const manual = await requestManualLocationWeather(adapter, location, 'ja-JP')
    expect(manual).toMatchObject({ status: 'AVAILABLE', locationSource: 'MANUAL_LOCATION' })
    const values = new Map<string, string>()
    const storage = { setItem: (key: string, value: string) => { values.set(key, value) }, getItem: (key: string) => values.get(key) || null }
    saveLastManualLocation(storage, location)
    expect(loadLastManualLocation(storage)).toEqual(location)
    const current = await requestCurrentLocationWeather(adapter, geolocation, 'ja-JP')
    expect(current.locationSource).toBe('CURRENT_LOCATION')
  })

  test('turns weather failures into neutral unavailable state without throwing', async () => {
    const failing = createLocalTestWeatherAdapter([])
    await expect(requestCurrentLocationWeather(failing, geolocation, 'ko-KR')).resolves.toMatchObject({ status: 'UNAVAILABLE', errorCode: 'WEATHER_UNAVAILABLE' })
    await expect(requestManualLocationWeather(failing, location, 'ko-KR')).resolves.toMatchObject({ status: 'UNAVAILABLE', errorCode: 'WEATHER_UNAVAILABLE' })
  })

  test('never converts missing humidity or an unknown context to zero', () => {
    const missingHumidity = { ...result, observation: { ...result.observation, relativeHumidityPercent: null } }
    const state = { status: 'AVAILABLE' as const, locationSource: 'MANUAL_LOCATION' as const, result: missingHumidity }
    expect(formatWeatherHumidity(null, 'zh-TW', tFor('zh-TW'))).toBe(translate('weatherValueUnavailable', 'zh-TW'))
    expect(createEnvironmentSnapshot(state).relativeHumidityPercent).toBeNull()
    expect(createEnvironmentSnapshot({ status: 'UNAVAILABLE' }).availability).toBe('UNKNOWN')
    expect(createEnvironmentSnapshot({ status: 'UNAVAILABLE' })).not.toHaveProperty('relativeHumidityPercent')
  })

  test('maps canonical condition, location, date/time, humidity, and temperature in all seven locales', () => {
    locales.forEach((locale) => {
      const t = tFor(locale)
      expect(formatWeatherCondition('CLOUDY', t)).toBe(translate('weatherConditionCloudy', locale))
      expect(resolveLocationLabel(result, locale)).toBe(location.labels?.[locale] || location.fallbackLabel)
      expect(formatWeatherHumidity(78, locale, t)).toContain('78')
      expect(formatEnvironmentTimestamp(result.observation.weatherObservedAt, locale, t)).not.toContain('Invalid')
    })
    expect(formatWeatherTemperature(28, 'en-US', tFor('en-US'))).toContain('82')
    expect(formatWeatherTemperature(28, 'zh-TW', tFor('zh-TW'))).toContain('28')
    expect(formatWeatherTemperature(28, 'ja-JP', tFor('ja-JP'))).toContain('28')
    expect(formatWeatherTemperature(28, 'ko-KR', tFor('ko-KR'))).toContain('28')
    expect(formatWeatherTemperature(28, 'zh-CN', tFor('zh-CN'))).toContain('28')
    expect(formatWeatherTemperature(28, 'de-DE', tFor('de-DE'))).toContain('28')
    expect(formatWeatherTemperature(28, 'fr-FR', tFor('fr-FR'))).toContain('28')
  })

  test('renders one immutable historical snapshot in every locale without changing canonical data', () => {
    const snapshot = createEnvironmentSnapshot({ status: 'AVAILABLE', locationSource: 'CURRENT_LOCATION', result }, '2026-08-09T10:31:00+08:00')
    const before = JSON.stringify(snapshot)
    for (const locale of locales) {
      setLocale(locale)
      expect(resolveSnapshotLocation(snapshot, locale, tFor(locale))).toBe(location.labels?.[locale] || location.fallbackLabel)
      expect(formatWeatherCondition(snapshot.weatherConditionCode, tFor(locale))).toBeTruthy()
    }
    expect(JSON.stringify(snapshot)).toBe(before)
  })

  test('falls back safely when translated labels or technical values are missing', () => {
    const snapshot: EnvironmentSnapshot = { availability: 'AVAILABLE', capturedAt: new Date().toISOString(), locationRef: location.ref, locationLabel: 'Tainan', locationSource: 'MANUAL_LOCATION', weatherConditionCode: 'UNKNOWN', temperatureCelsius: null, relativeHumidityPercent: null, weatherObservedAt: result.observation.weatherObservedAt, weatherSource: 'fixture' }
    expect(resolveSnapshotLocation(snapshot, 'ko-KR', tFor('ko-KR'))).toBe('Tainan')
    expect(formatWeatherCondition(snapshot.weatherConditionCode, tFor('ko-KR'))).toBe(translate('weatherConditionUnknown', 'ko-KR'))
  })
})
