import { ArrowLeft } from '@phosphor-icons/react'
import { useTranslation } from '../../i18n/translations'
import type { WeatherContextController } from './useWeatherContext'
import { WeatherContextCard } from './WeatherContextCard'

export function WeatherContextPage({ controller, onBack }: { controller: WeatherContextController; onBack: () => void }) {
  const { t } = useTranslation()
  return (
    <section className="settings-page" data-testid="weather-route-view">
      <header className="timeline-header">
        <button type="button" onClick={onBack} aria-label={t('back')}><ArrowLeft size={24} /></button>
        <div><span className="eyebrow">{t('weatherEyebrow')}</span><h1>{t('weatherTitle')}</h1><p>{t('weatherLocationPrompt')}</p></div>
      </header>
      <WeatherContextCard controller={controller} />
    </section>
  )
}
