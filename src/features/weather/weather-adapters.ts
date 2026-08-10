import type { AppLocale } from '../../i18n/translations'
import type {
  GeolocationPort,
  TransientCoordinates,
  WeatherContextResult,
  WeatherLocation,
  WeatherProviderAdapter,
} from './weather-types'

export const browserGeolocation: GeolocationPort = {
  getCurrentPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('LOCATION_UNAVAILABLE'))
        return
      }
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
        (error) => reject(new Error(error.code === error.PERMISSION_DENIED ? 'LOCATION_PERMISSION_DENIED' : 'LOCATION_UNAVAILABLE')),
        { enableHighAccuracy: false, maximumAge: 10 * 60 * 1000, timeout: 10_000 },
      )
    })
  },
}

export const unavailableWeatherAdapter: WeatherProviderAdapter = {
  id: 'provider-not-configured',
  async getCurrentLocationWeather(_coordinates: TransientCoordinates, _locale: AppLocale): Promise<WeatherContextResult> {
    throw new Error('PROVIDER_NOT_CONFIGURED')
  },
  async searchLocations(_query: string, _locale: AppLocale): Promise<WeatherLocation[]> {
    throw new Error('PROVIDER_NOT_CONFIGURED')
  },
  async getManualLocationWeather(_location: WeatherLocation, _locale: AppLocale): Promise<WeatherContextResult> {
    throw new Error('PROVIDER_NOT_CONFIGURED')
  },
}
