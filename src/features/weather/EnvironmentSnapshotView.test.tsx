import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, test } from 'vitest'
import type { EnvironmentSnapshot } from '../../domain'
import { setLocale } from '../../i18n/translations'
import { EnvironmentSnapshotView } from './EnvironmentSnapshotView'
import { WeatherContextCard } from './WeatherContextCard'
import type { WeatherContextController } from './useWeatherContext'

const snapshot: EnvironmentSnapshot = {
  availability: 'AVAILABLE', capturedAt: '2026-08-09T10:31:00+08:00',
  locationRef: { provider: 'fixture', id: 'TW-TNN', countryCode: 'TW' }, locationLabel: 'Tainan',
  locationLabels: { 'zh-TW': '台南市', 'en-US': 'Tainan', 'ja-JP': '台南市', 'ko-KR': '타이난시' },
  locationSource: 'CURRENT_LOCATION', weatherConditionCode: 'CLOUDY', temperatureCelsius: 28,
  relativeHumidityPercent: 78, weatherObservedAt: '2026-08-09T10:30:00+08:00', weatherSource: 'fixture-weather',
}

describe('environment presentation components', () => {
  afterAll(() => setLocale('zh-TW'))

  test.each([
    ['zh-TW', '台南市', '多雲', '28'],
    ['zh-CN', 'Tainan', '多云', '28'],
    ['en-US', 'Tainan', 'Cloudy', '82'],
    ['ja-JP', '台南市', 'くもり', '28'],
    ['ko-KR', '타이난시', '흐림', '28'],
    ['de-DE', 'Tainan', 'Bewölkt', '28'],
    ['fr-FR', 'Tainan', 'Nuageux', '28'],
  ] as const)('renders the same snapshot in %s', (locale, location, condition, temperature) => {
    setLocale(locale)
    const html = renderToStaticMarkup(createElement(EnvironmentSnapshotView, { snapshot }))
    expect(html).toContain(location)
    expect(html).toContain(condition)
    expect(html).toContain(temperature)
    expect(html).toContain('78')
  })

  test('renders an offline historical snapshot without fetching', () => {
    setLocale('en-US')
    const html = renderToStaticMarkup(createElement(EnvironmentSnapshotView, { snapshot }))
    expect(html).toContain('Environment at the time')
    expect(html).not.toContain('temporarily unavailable')
  })

  test('renders UNKNOWN without inventing zero values', () => {
    setLocale('en-US')
    const html = renderToStaticMarkup(createElement(EnvironmentSnapshotView, { snapshot: { availability: 'UNKNOWN', capturedAt: snapshot.capturedAt } }))
    expect(html).toContain('Environment data was unavailable')
    expect(html).not.toContain('0%')
  })

  test('keeps the home weather surface compact and locale-aware', () => {
    setLocale('en-US')
    const controller: WeatherContextController = {
      state: { status: 'AVAILABLE', locationSource: 'CURRENT_LOCATION', result: { location: { ref: snapshot.locationRef!, fallbackLabel: 'Tainan', labels: snapshot.locationLabels }, observation: { weatherConditionCode: 'CLOUDY', temperatureCelsius: 28, relativeHumidityPercent: 78, weatherObservedAt: snapshot.weatherObservedAt!, weatherSource: 'fixture-weather' } } },
      manualResults: [], useCurrentLocation: async () => {}, searchManualLocations: async () => {}, useManualLocation: async () => {},
    }
    const html = renderToStaticMarkup(createElement(WeatherContextCard, { controller }))
    expect(html).toContain('Local weather')
    expect(html).toContain('Tainan')
    expect(html).toContain('Cloudy')
    expect(html).toContain('82')
    expect(html).toContain('78')
  })
})
