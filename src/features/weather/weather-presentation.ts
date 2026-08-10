import type { EnvironmentSnapshot, WeatherConditionCode } from '../../domain'
import { formatDate, formatTemperature, formatTime } from '../../i18n/formatters'
import type { AppLocale, useTranslation } from '../../i18n/translations'
import type { TranslationKeys } from '../../i18n/zh-TW'

type Translate = ReturnType<typeof useTranslation>['t']

const conditionKeys: Record<WeatherConditionCode, TranslationKeys> = {
  CLEAR: 'weatherConditionClear',
  PARTLY_CLOUDY: 'weatherConditionPartlyCloudy',
  CLOUDY: 'weatherConditionCloudy',
  OVERCAST: 'weatherConditionOvercast',
  FOG: 'weatherConditionFog',
  DRIZZLE: 'weatherConditionDrizzle',
  RAIN: 'weatherConditionRain',
  HEAVY_RAIN: 'weatherConditionHeavyRain',
  THUNDERSTORM: 'weatherConditionThunderstorm',
  SNOW: 'weatherConditionSnow',
  SLEET: 'weatherConditionSleet',
  WINDY: 'weatherConditionWindy',
  UNKNOWN: 'weatherConditionUnknown',
}

export function formatWeatherCondition(code: WeatherConditionCode | undefined, t: Translate) {
  return t(conditionKeys[code || 'UNKNOWN'])
}

export function formatWeatherTemperature(value: number | null | undefined, locale: AppLocale, t: Translate) {
  if (value === null || value === undefined || !Number.isFinite(value)) return t('weatherValueUnavailable')
  return formatTemperature(value, locale, locale === 'en-US' ? 'fahrenheit' : 'celsius')
}

export function formatWeatherHumidity(value: number | null | undefined, locale: AppLocale, t: Translate) {
  if (value === null || value === undefined || !Number.isFinite(value)) return t('weatherValueUnavailable')
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value)}%`
}

export function formatEnvironmentTimestamp(value: string | undefined, locale: AppLocale, t: Translate) {
  if (!value || Number.isNaN(new Date(value).getTime())) return t('weatherValueUnavailable')
  return `${formatDate(value, locale)} ${formatTime(value, locale)}`
}

export function resolveSnapshotLocation(snapshot: EnvironmentSnapshot, locale: AppLocale, t: Translate) {
  const localizedLegacyLabel = locale === 'zh-TW' || locale === 'en-US' || locale === 'ja-JP' || locale === 'ko-KR'
    ? snapshot.locationLabels?.[locale]
    : undefined
  return localizedLegacyLabel || snapshot.locationLabel || snapshot.locationRef?.id || t('weatherValueUnavailable')
}
