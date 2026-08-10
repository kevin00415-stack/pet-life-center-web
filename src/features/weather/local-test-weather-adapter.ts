import type { AppLocale } from '../../i18n/translations'
import type { TransientCoordinates, WeatherContextResult, WeatherLocation, WeatherProviderAdapter } from './weather-types'

export type LocalWeatherFixture = Readonly<{
  location: WeatherLocation
  result: WeatherContextResult
}>

export function createLocalTestWeatherAdapter(fixtures: readonly LocalWeatherFixture[], currentLocationId = fixtures[0]?.location.ref.id): WeatherProviderAdapter {
  const fixtureById = new Map(fixtures.map((fixture) => [fixture.location.ref.id, fixture]))
  const current = currentLocationId ? fixtureById.get(currentLocationId) : undefined

  return {
    id: 'local-test-only',
    async getCurrentLocationWeather(_coordinates: TransientCoordinates, _locale: AppLocale) {
      if (!current) throw new Error('WEATHER_UNAVAILABLE')
      return current.result
    },
    async searchLocations(query: string, locale: AppLocale) {
      const normalized = query.trim().toLocaleLowerCase(locale)
      if (!normalized) return []
      return fixtures
        .map(({ location }) => location)
        .filter((location) => [location.fallbackLabel, ...Object.values(location.labels || {})]
          .some((label) => label?.toLocaleLowerCase(locale).includes(normalized)))
    },
    async getManualLocationWeather(location: WeatherLocation, _locale: AppLocale) {
      const fixture = fixtureById.get(location.ref.id)
      if (!fixture) throw new Error('WEATHER_UNAVAILABLE')
      return fixture.result
    },
  }
}
