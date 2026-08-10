import type { EnvironmentSnapshot } from '../../domain'
import { useTranslation } from '../../i18n/translations'
import {
  formatEnvironmentTimestamp,
  formatWeatherCondition,
  formatWeatherHumidity,
  formatWeatherTemperature,
  resolveSnapshotLocation,
} from './weather-presentation'

export function EnvironmentSnapshotView({ snapshot }: { snapshot: EnvironmentSnapshot }) {
  const { t, locale } = useTranslation()
  if (snapshot.availability !== 'AVAILABLE') {
    return <div className="environment-snapshot unknown"><b>{t('weatherSnapshotTitle')}</b><span>{t('weatherSnapshotUnavailable')}</span></div>
  }

  return (
    <div className="environment-snapshot">
      <b>{t('weatherSnapshotTitle')}</b>
      <span>{t('weatherLocationLabel')}: {resolveSnapshotLocation(snapshot, locale, t)}</span>
      <span>{t('weatherConditionLabel')}: {formatWeatherCondition(snapshot.weatherConditionCode, t)}</span>
      <span>{t('weatherTemperatureLabel')}: {formatWeatherTemperature(snapshot.temperatureCelsius, locale, t)}</span>
      <span>{t('weatherHumidityLabel')}: {formatWeatherHumidity(snapshot.relativeHumidityPercent, locale, t)}</span>
      <small>{t('weatherObservedAtLabel')}: {formatEnvironmentTimestamp(snapshot.weatherObservedAt, locale, t)}</small>
    </div>
  )
}
