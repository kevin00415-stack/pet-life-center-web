import { useState } from 'react'
import { Cloud, Drop, MapPin, NavigationArrow, Thermometer } from '@phosphor-icons/react'
import { useTranslation } from '../../i18n/translations'
import { resolveLocationLabel } from './weather-context'
import {
  formatEnvironmentTimestamp,
  formatWeatherCondition,
  formatWeatherHumidity,
  formatWeatherTemperature,
} from './weather-presentation'
import type { WeatherContextController } from './useWeatherContext'

export function WeatherContextCard({ controller }: { controller: WeatherContextController }) {
  const { t, locale } = useTranslation()
  const [manualOpen, setManualOpen] = useState(false)
  const [query, setQuery] = useState('')
  const { state, manualResults } = controller
  const result = state.result
  const errorText = state.errorCode === 'LOCATION_PERMISSION_DENIED'
    ? t('weatherPermissionDenied')
    : state.errorCode === 'LOCATION_UNAVAILABLE'
      ? t('weatherLocationUnavailable')
      : state.errorCode === 'PROVIDER_NOT_CONFIGURED'
        ? t('weatherProviderUnavailable')
        : t('weatherUnavailable')

  return (
    <section className="environment-context-card" aria-labelledby="environment-context-title">
      <div className="environment-context-heading">
        <div>
          <span className="eyebrow">{t('weatherEyebrow')}</span>
          <h3 id="environment-context-title">{t('weatherTitle')}</h3>
        </div>
        <div className="environment-location-actions">
          <button type="button" onClick={() => void controller.useCurrentLocation()}>
            <NavigationArrow size={16} weight="fill" />{state.locationSource === 'MANUAL_LOCATION' ? t('weatherReturnCurrentLocation') : t('weatherCurrentLocation')}
          </button>
          <button type="button" onClick={() => setManualOpen((open) => !open)}>{t('weatherManualLocation')}</button>
        </div>
      </div>

      {state.status === 'AVAILABLE' && result ? (
        <div className="environment-context-values">
          <span><MapPin size={17} weight="fill" /><b>{resolveLocationLabel(result, locale)}</b></span>
          <span><Cloud size={17} />{formatWeatherCondition(result.observation.weatherConditionCode, t)}</span>
          <span><Thermometer size={17} />{formatWeatherTemperature(result.observation.temperatureCelsius, locale, t)}</span>
          <span><Drop size={17} />{formatWeatherHumidity(result.observation.relativeHumidityPercent, locale, t)}</span>
          <small>{t('weatherLastUpdated')}: {formatEnvironmentTimestamp(result.observation.weatherObservedAt, locale, t)}</small>
        </div>
      ) : state.status === 'LOADING' ? (
        <p className="environment-context-status" role="status">{t('weatherLoading')}</p>
      ) : (
        <p className="environment-context-status" role="status">{state.status === 'IDLE' ? t('weatherLocationPrompt') : errorText}</p>
      )}

      {manualOpen && (
        <div className="environment-location-search">
          <label htmlFor="environment-location-query">{t('weatherSearchLocation')}</label>
          <div>
            <input
              id="environment-location-query"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('weatherSearchLocationPlaceholder')}
            />
            <button type="button" onClick={() => void controller.searchManualLocations(query)}>{t('weatherSearchAction')}</button>
          </div>
          {manualResults.length > 0 && (
            <ul>
              {manualResults.map((location) => (
                <li key={`${location.ref.provider}:${location.ref.id}`}>
                  <button type="button" onClick={() => { void controller.useManualLocation(location); setManualOpen(false) }}>
                    {location.labels?.[locale] || location.fallbackLabel}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
