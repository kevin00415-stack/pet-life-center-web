import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from '../../i18n/translations'
import { browserGeolocation, unavailableWeatherAdapter } from './weather-adapters'
import {
  loadLastManualLocation,
  requestCurrentLocationWeather,
  requestManualLocationWeather,
  saveLastManualLocation,
} from './weather-context'
import type { GeolocationPort, WeatherContextState, WeatherLocation, WeatherProviderAdapter } from './weather-types'

export type WeatherContextController = Readonly<{
  state: WeatherContextState
  manualResults: WeatherLocation[]
  useCurrentLocation(): Promise<void>
  searchManualLocations(query: string): Promise<void>
  useManualLocation(location: WeatherLocation): Promise<void>
}>

export function useWeatherContext(
  adapter: WeatherProviderAdapter = unavailableWeatherAdapter,
  geolocation: GeolocationPort = browserGeolocation,
): WeatherContextController {
  const { locale } = useTranslation()
  const [state, setState] = useState<WeatherContextState>({ status: 'IDLE' })
  const [manualResults, setManualResults] = useState<WeatherLocation[]>([])

  const useCurrentLocation = useCallback(async () => {
    setState({ status: 'LOADING', locationSource: 'CURRENT_LOCATION' })
    setState(await requestCurrentLocationWeather(adapter, geolocation, locale))
  }, [adapter, geolocation, locale])

  const searchManualLocations = useCallback(async (query: string) => {
    if (!query.trim()) {
      setManualResults([])
      return
    }
    try {
      setManualResults(await adapter.searchLocations(query, locale))
    } catch {
      setManualResults([])
      setState({ status: 'UNAVAILABLE', locationSource: 'MANUAL_LOCATION', errorCode: adapter.id === 'provider-not-configured' ? 'PROVIDER_NOT_CONFIGURED' : 'WEATHER_UNAVAILABLE' })
    }
  }, [adapter, locale])

  const useManualLocation = useCallback(async (location: WeatherLocation) => {
    setState({ status: 'LOADING', locationSource: 'MANUAL_LOCATION' })
    const next = await requestManualLocationWeather(adapter, location, locale)
    setState(next)
    setManualResults([])
    if (next.status === 'AVAILABLE') {
      try {
        saveLastManualLocation(window.localStorage, location)
      } catch {
        // Weather remains usable when local storage is unavailable.
      }
    }
  }, [adapter, locale])

  useEffect(() => {
    let active = true
    let previous: WeatherLocation | undefined
    try {
      previous = loadLastManualLocation(window.localStorage)
    } catch {
      previous = undefined
    }
    if (!previous) return () => { active = false }
    void requestManualLocationWeather(adapter, previous, locale).then((next) => {
      if (active) setState(next)
    })
    return () => { active = false }
  }, [adapter, locale])

  return { state, manualResults, useCurrentLocation, searchManualLocations, useManualLocation }
}
