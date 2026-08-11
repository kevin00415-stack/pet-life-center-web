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

type Navigate = (view: View) => void

type ActionProps = {
  icon: ReactNode
  title: string
  detail: string
  onClick?: () => void
  href?: string
  testId?: string
}

function FeatureAction({ icon, title, detail, onClick, href, testId }: ActionProps) {
  const content = <><i aria-hidden="true">{icon}</i><span><b>{title}</b><small>{detail}</small></span><em aria-hidden="true">›</em></>
  if (href) return <a className="ia-action" href={href} data-testid={testId}>{content}</a>
  return <button className="ia-action" type="button" onClick={onClick} data-testid={testId}>{content}</button>
}

function Overview({ section, title, children }: { section: string; title: string; children: ReactNode }) {
  const { t } = useTranslation()
  return <section className="ia-page" data-section={section}>
    <header className="ia-header"><span className="eyebrow">GUARDIAN OS</span><h1>{title}</h1><p>{t('iaOverview')}</p></header>
    {children}
  </section>
}

export function LifeOverviewView({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  return <Overview section="life" title={t('navLife')}>
    <div className="ia-action-grid">
      <FeatureAction icon={<BookOpen size={24} />} title={t('navJournal')} detail={t('offlinePetMemoriesDesc')} onClick={() => onNavigate('memories')} testId="life-journal" />
      <FeatureAction icon={<Images size={24} />} title={t('settingsPhotos')} detail={t('photosMax5')} onClick={() => onNavigate('memories')} testId="life-photos" />
      <FeatureAction icon={<VideoCamera size={24} />} title={t('memoryVideoAria')} detail={t('videosMax2')} onClick={() => onNavigate('memories')} testId="life-videos" />
      <FeatureAction icon={<CalendarDots size={24} />} title={t('appSwitchCalendar')} detail={t('navReminders')} onClick={() => onNavigate('calendar')} testId="life-calendar" />
      <FeatureAction icon={<BellRinging size={24} />} title={t('timelineCategoryAll')} detail={t('timelineSubtitle')} onClick={() => onNavigate('life-timeline')} testId="life-timeline" />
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
      <FeatureAction icon={<FirstAid size={24} />} title={t('growthTitle')} detail={t('growthAddHealthHelp')} onClick={() => onNavigate('health-timeline')} testId="health-growth" />
      <FeatureAction icon={<BellRinging size={24} />} title={t('navHealth')} detail={t('timelineSubtitle')} onClick={() => onNavigate('health-timeline')} testId="health-timeline" />
      <FeatureAction icon={<FirstAid size={24} />} title={t('kindVet')} detail={t('vetSectionTitle')} onClick={onNewVetVisit} testId="health-vet-visit" />
      <FeatureAction icon={<FilePdf size={24} />} title={t('btnExportPdf')} detail={t('settingsVetPdfHelp')} onClick={onExportVetReport} testId="health-vet-pdf" />
      <FeatureAction icon={<CloudSun size={24} />} title={t('weatherTitle')} detail={t('weatherEyebrow')} onClick={() => document.querySelector('.weather-context-card')?.scrollIntoView({ behavior: 'smooth' })} testId="health-weather" />
      <FeatureAction icon={<BookOpen size={24} />} title={t('weatherTitle')} detail={t('offlinePetMemoriesDesc')} onClick={() => onNavigate('memories')} testId="health-environment" />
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
      <FeatureAction icon={<ShieldCheck size={24} />} title={t('eventRecord')} detail={t('abnormalCenterDesc')} onClick={() => onOpenEvent?.('record')} testId="guardian-event-center" />
      <FeatureAction icon={<Camera size={24} />} title={t('eventEvidence')} detail={t('eventSafetyBody')} onClick={() => onOpenEvent?.('media')} testId="guardian-emergency-recording" />
    </div>
    <section className="ia-future" aria-label={t('iaFutureGate')}>
      <article ref={scannerGate} tabIndex={-1} data-testid="guardian-scanner-research-gate" aria-disabled="true"><WarningCircle size={22} /><div><b>Guardian Motion Scanner</b><small>{t('iaFutureGate')}</small></div><em>RESEARCH ONLY</em></article>
      <article aria-disabled="true"><WarningCircle size={22} /><div><b>Lost Pet / BLE / GPS</b><small>{t('iaFutureGate')}</small></div><em>PLANNED</em></article>
    </section>
  </Overview>
}

export function MoreOverviewView({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`
  const website = `${base}website`
  return <Overview section="more" title={t('navMore')}>
    <div className="ia-action-grid">
      <FeatureAction icon={<GearSix size={24} />} title={t('settingsTitle')} detail={t('settingsSubtitle')} onClick={() => onNavigate('settings')} testId="more-settings" />
      <FeatureAction icon={<Globe size={24} />} title={t('settingsLanguageRegion')} detail={t('settingsLanguageHelp')} onClick={() => onNavigate('settings')} testId="more-language" />
      <FeatureAction icon={<Palette size={24} />} title={t('themeTitle')} detail={t('themeHelp')} onClick={() => onNavigate('settings')} testId="more-theme" />
      <FeatureAction icon={<ShieldCheck size={24} />} title={t('settingsBackupRestore')} detail={t('settingsBackupHelp')} onClick={() => onNavigate('settings')} testId="more-backup" />
      <FeatureAction icon={<ArrowSquareOut size={24} />} title={t('settingsWebsite')} detail={t('settingsSubtitle')} href={website} testId="more-website" />
      <FeatureAction icon={<ArrowSquareOut size={24} />} title={t('iaPrivacy')} detail={t('settingsWebsite')} href={`${website}#privacy`} testId="more-privacy" />
      <FeatureAction icon={<ArrowSquareOut size={24} />} title={t('iaTerms')} detail={t('settingsWebsite')} href={`${website}#terms`} testId="more-terms" />
    </div>
  </Overview>
}
