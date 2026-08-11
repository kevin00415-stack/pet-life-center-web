import { ArrowLeft, FirstAid, WarningCircle } from '@phosphor-icons/react'
import { useTranslation } from '../../i18n/translations'

export function MedicalUnavailableView({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation()
  return (
    <section className="settings-page" data-testid="medical-unavailable-view">
      <header className="timeline-header">
        <button type="button" onClick={onBack} aria-label={t('back')}><ArrowLeft size={24} /></button>
        <div><span className="eyebrow">{t('homeActionMedical')}</span><h1>{t('homeActionMedical')}</h1><p>{t('iaFutureGate')}</p></div>
      </header>
      <section className="settings-block" aria-live="polite">
        <div className="settings-title"><div><span className="eyebrow">{t('iaFutureGate')}</span><h2>{t('homeActionMedical')}</h2></div><FirstAid size={28} /></div>
        <p className="backup-explain"><WarningCircle size={18} aria-hidden="true" /> {t('iaFutureGate')}</p>
        <p className="backup-warning">{t('eventSafetyBody')}</p>
      </section>
    </section>
  )
}
