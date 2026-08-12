import { useEffect, useRef, type ReactNode } from 'react'
import {
  ArrowSquareOut,
  BellRinging,
  BookOpen,
  CalendarDots,
  Camera,
  CloudSun,
  FilePdf,
  FirstAid,
  GearSix,
  Globe,
  Images,
  Palette,
  ShieldCheck,
  VideoCamera,
  WarningCircle,
} from '@phosphor-icons/react'
import { WeatherContextCard } from '../features/weather/WeatherContextCard'
import type { WeatherContextController } from '../features/weather/useWeatherContext'
import { useTranslation } from '../i18n/translations'
import type { View } from './BottomNav'
import { GuardianActionTile } from './GuardianButton'

type Navigate = (view: View) => void

function Overview({ section, title, children }: { section: string; title: string; children: ReactNode }) {
  const { t } = useTranslation()
  return <section className="ia-page" data-section={section}>
    <header className="ia-header"><span className="eyebrow">{t('platformBrand')}</span><h1>{title}</h1><p>{t('iaOverview')}</p></header>
    {children}
  </section>
}

export function LifeOverviewView({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  return <Overview section="life" title={t('navLife')}>
    <div className="ia-action-grid">
      <GuardianActionTile icon={<BookOpen size={24} />} tone="memory" label={t('navJournal')} detail={t('offlinePetMemoriesDesc')} onClick={() => onNavigate('memories')} testId="life-journal" />
      <GuardianActionTile icon={<Images size={24} />} tone="memory" label={t('settingsPhotos')} detail={t('photosMax5')} onClick={() => onNavigate('memories')} testId="life-photos" />
      <GuardianActionTile icon={<VideoCamera size={24} />} tone="message" label={t('memoryVideoAria')} detail={t('videosMax2')} onClick={() => onNavigate('memories')} testId="life-videos" />
      <GuardianActionTile icon={<CalendarDots size={24} />} tone="medical" label={t('appSwitchCalendar')} detail={t('navReminders')} onClick={() => onNavigate('calendar')} testId="life-calendar" />
      <GuardianActionTile icon={<BellRinging size={24} />} tone="active" label={t('timelineCategoryAll')} detail={t('timelineSubtitle')} onClick={() => onNavigate('life-timeline')} testId="life-timeline" />
    </div>
  </Overview>
}

type HealthOverviewProps = {
  onNavigate: Navigate
  onNewVetVisit: () => void
  onExportVetReport: () => void
  weatherContext: WeatherContextController
}

export function HealthOverviewView({ onNavigate, onNewVetVisit, onExportVetReport, weatherContext }: HealthOverviewProps) {
  const { t } = useTranslation()
  return <Overview section="health" title={t('navHealth')}>
    <div className="ia-action-grid">
      <GuardianActionTile icon={<FirstAid size={24} />} tone="medical" label={t('growthTitle')} detail={t('growthAddHealthHelp')} onClick={() => onNavigate('health-timeline')} testId="health-growth" />
      <GuardianActionTile icon={<BellRinging size={24} />} tone="active" label={t('navHealth')} detail={t('timelineSubtitle')} onClick={() => onNavigate('health-timeline')} testId="health-timeline" />
      <GuardianActionTile icon={<FirstAid size={24} />} tone="medical" label={t('kindVet')} detail={t('vetSectionTitle')} onClick={onNewVetVisit} testId="health-vet-visit" />
      <GuardianActionTile icon={<FilePdf size={24} />} tone="message" label={t('btnExportPdf')} detail={t('settingsVetPdfHelp')} onClick={onExportVetReport} testId="health-vet-pdf" />
      <GuardianActionTile icon={<CloudSun size={24} />} tone="info" label={t('weatherTitle')} detail={t('weatherEyebrow')} onClick={() => document.querySelector('.environment-context-card')?.scrollIntoView({ behavior: 'smooth' })} testId="health-weather" />
    </div>
    <div className="ia-embedded"><WeatherContextCard controller={weatherContext} /></div>
  </Overview>
}

export function GuardianOverviewView({ onOpenEvent, focus }: { onNavigate?: Navigate; onOpenEvent?: (mode: 'record' | 'media') => void; focus?: 'scanner' }) {
  const { t } = useTranslation()
  const scannerGate = useRef<HTMLElement>(null)
  useEffect(() => {
    if (focus !== 'scanner') return
    const frame = window.requestAnimationFrame(() => {
      scannerGate.current?.focus({ preventScroll: true })
      scannerGate.current?.scrollIntoView({ block: 'center' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [focus])
  return <Overview section="guardian" title={t('navGuardian')}>
    <div className="ia-action-grid">
      <GuardianActionTile icon={<ShieldCheck size={24} />} tone="active" label={t('eventRecord')} detail={t('abnormalCenterDesc')} onClick={() => onOpenEvent?.('record')} testId="guardian-event-center" />
      <GuardianActionTile icon={<Camera size={24} />} tone="danger" label={t('eventEvidence')} detail={t('eventSafetyBody')} onClick={() => onOpenEvent?.('media')} testId="guardian-emergency-recording" />
    </div>
    <section className="ia-future" aria-label={t('iaFutureGate')}>
      <article ref={scannerGate} tabIndex={-1} data-testid="guardian-scanner-research-gate" aria-disabled="true"><WarningCircle size={22} /><div><b>{t('guardianScannerTitle')}</b><small>{t('iaFutureGate')}</small></div><em>RESEARCH ONLY</em></article>
      <article aria-disabled="true"><WarningCircle size={22} /><div><b>{t('guardianLostAlertTitle')}</b><small>{t('iaFutureGate')}</small></div><em>PLANNED</em></article>
    </section>
  </Overview>
}

export function MoreOverviewView({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`
  const website = `${base}website`
  return <Overview section="more" title={t('navMore')}>
    <div className="ia-action-grid">
      <GuardianActionTile icon={<GearSix size={24} />} tone="active" label={t('settingsTitle')} detail={t('settingsSubtitle')} onClick={() => onNavigate('settings')} testId="more-settings" />
      <GuardianActionTile icon={<Globe size={24} />} tone="info" label={t('settingsLanguageRegion')} detail={t('settingsLanguageHelp')} onClick={() => onNavigate('settings')} testId="more-language" />
      <GuardianActionTile icon={<Palette size={24} />} tone="memory" label={t('themeTitle')} detail={t('themeHelp')} onClick={() => onNavigate('settings')} testId="more-theme" />
      <GuardianActionTile icon={<ShieldCheck size={24} />} tone="active" label={t('settingsBackupRestore')} detail={t('settingsBackupHelp')} onClick={() => onNavigate('settings')} testId="more-backup" />
      <GuardianActionTile icon={<ArrowSquareOut size={24} />} tone="info" label={t('settingsWebsite')} detail={t('moreWebsiteDesc')} href={website} testId="more-website" />
      <GuardianActionTile icon={<ArrowSquareOut size={24} />} label={t('iaPrivacy')} detail={t('morePrivacyDesc')} href={`${website}#privacy`} testId="more-privacy" />
      <GuardianActionTile icon={<ArrowSquareOut size={24} />} label={t('iaTerms')} detail={t('moreTermsDesc')} href={`${website}#terms`} testId="more-terms" />
    </div>
  </Overview>
}
