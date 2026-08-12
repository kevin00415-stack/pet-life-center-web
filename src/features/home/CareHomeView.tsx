import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  BellRinging,
  BowlFood,
  Camera,
  CaretRight,
  ChatCircleDots,
  CloudSun,
  Drop,
  FirstAid,
  Heartbeat,
  Images,
  MapPin,
  Moon,
  NotePencil,
  Pill,
  Plus,
  Scan,
  Scales,
  ShieldCheck,
  Translate,
  VideoCamera,
} from '@phosphor-icons/react'
import type { CareReminder, GrowthRecord, MemoryEntry, Pet, ReminderKind } from '../../domain'
import { localDateKey, occurrencesOnDate, occurrenceStatus } from '../../domain'
import { interpolate, useTranslation } from '../../i18n/translations'
import type { TranslationKeys } from '../../i18n/zh-TW'
import { formatWeight } from '../../i18n/formatters'
import { parseJournalStats } from '../journal/journal-stats'
import type { WeatherContextController } from '../weather'
import { GuardianActionTile } from '../../components/GuardianButton'
import type { MediaStorageItem } from '../../device-store'
import { buildPetAlbumMedia, HeroAlbumCarousel } from '../album'
import type { HomeEntryIntent } from './home-entry-contract'

interface CareHomeViewProps {
  pets: Pet[]
  pet?: Pet
  activePet: string
  setActivePet: (id: string) => void
  setEditingPet: (pet: Pet | 'new' | null) => void
  nextItem: { reminder: CareReminder; next?: Date } | undefined
  complete: (item: { reminder: CareReminder; next?: Date }) => Promise<void>
  snooze: (reminder: CareReminder) => Promise<void>
  navigateHomeEntry: (intent: HomeEntryIntent) => void
  setEditorKind: (kind: ReminderKind | null) => void
  activeReminders: { reminder: CareReminder; next?: Date }[]
  todayItems: { reminder: CareReminder; next?: Date }[]
  medicationDone: number
  medicationMissed: { reminder: CareReminder; occurrence: Date; status: string }[]
  todayMedication: { reminder: CareReminder; occurrence: Date; status: string }[]
  medicationRate: number
  recordOccurrence: (reminder: CareReminder, occurrence: Date, status: 'completed' | 'late' | 'skipped') => Promise<void>
  filter: 'today' | 'upcoming' | 'all'
  setFilter: (filter: 'today' | 'upcoming' | 'all') => void
  shown: { reminder: CareReminder; next?: Date }[]
  remove: (reminder: CareReminder) => Promise<void>
  vetVisits: CareReminder[]
  setOpenVetVisit: (reminder: CareReminder | null) => void
  exportVetPdf: () => void
  exportData: () => Promise<void>
  restoreInputRef: React.RefObject<HTMLInputElement | null>
  importData: (file?: File) => Promise<void>
  growthRecords: GrowthRecord[]
  reminders: CareReminder[]
  memories?: MemoryEntry[]
  media: MediaStorageItem[]
  onAddAlbumFiles: (files: File[]) => Promise<void>
  nav: React.ReactNode
  weatherContext: WeatherContextController
}

type SnapshotCardProps = {
  icon: ReactNode
  tone: string
  label: string
  value: string
  onClick: () => void
}

function SnapshotCard({ icon, tone, label, value, onClick }: SnapshotCardProps) {
  return (
    <button className="album-snapshot-card" type="button" onClick={onClick}>
      <i className={tone} aria-hidden="true">{icon}</i>
      <span>{label}</span>
      <strong>{value}</strong>
    </button>
  )
}

type CareCardProps = {
  icon: ReactNode
  tone: string
  label: string
  value: string
  onClick: () => void
}

function CareCard({ icon, tone, label, value, onClick }: CareCardProps) {
  return (
    <button className="album-care-card" type="button" onClick={onClick}>
      <i className={tone} aria-hidden="true">{icon}</i>
      <span><small>{label}</small><strong>{value}</strong></span>
    </button>
  )
}

function calculateAge(birthDateString: string | undefined, t: (key: TranslationKeys) => string) {
  if (!birthDateString) return ''
  const birth = new Date(birthDateString)
  if (Number.isNaN(birth.getTime())) return ''
  const now = new Date()
  let years = now.getFullYear() - birth.getFullYear()
  let months = now.getMonth() - birth.getMonth()
  if (months < 0 || (months === 0 && now.getDate() < birth.getDate())) {
    years -= 1
    months += 12
  }
  if (years === 0) return interpolate(t('ageMonths'), { months })
  if (months === 0) return interpolate(t('ageYears'), { years })
  return interpolate(t('ageYearsMonths'), { years, months })
}

export function CareHomeView({
  pets,
  pet,
  activePet,
  setActivePet,
  setEditingPet,
  navigateHomeEntry,
  setEditorKind,
  todayItems,
  todayMedication,
  growthRecords,
  reminders,
  memories = [],
  media,
  onAddAlbumFiles,
  nav,
  weatherContext,
}: CareHomeViewProps) {
  const { t, locale } = useTranslation()
  const now = new Date()
  const todayKey = localDateKey(now)
  const petAge = calculateAge(pet?.birthDate, t)
  const albumMedia = useMemo(() => buildPetAlbumMedia(pet, memories, media), [pet, memories, media])
  const albumPhotoInput = useRef<HTMLInputElement>(null)
  const albumVideoInput = useRef<HTMLInputElement>(null)
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const latestWeight = [...growthRecords]
    .filter((record) => record.petId === activePet)
    .sort((a, b) => b.date.localeCompare(a.date))[0]
  const hasMedicationToday = todayMedication.some((item) => item.status !== 'pending')
  const feedingOccurrences = reminders
    .filter((reminder) => reminder.petId === activePet && reminder.kind === 'feeding')
    .flatMap((reminder) => occurrencesOnDate(reminder, now).map((occurrence) => occurrenceStatus(reminder, occurrence)))
  const hasFeedingToday = feedingOccurrences.some((status) => status !== 'pending')
  const latestJournal = [...memories]
    .filter((memory) => memory.petId === activePet && memory.date === todayKey)
    .sort((a, b) => b.createdAt - a.createdAt)[0]
  const journalStats = latestJournal ? (parseJournalStats(latestJournal.note).stats ?? {}) : {}
  const alertCount = Number(Boolean(pet?.medicalNotes)) + Number(Boolean(pet?.emergencyContact))
  const weather = weatherContext.state.result
  const temperature = weather?.observation.temperatureCelsius
  const weatherLabel = typeof temperature === 'number'
    ? `${Math.round(temperature)}°C`
    : '—°C'
  const locationLabel = weather?.location.labels?.[locale]
    || weather?.location.fallbackLabel
    || t('weatherCurrentLocation')

  if (!pet) {
    return (
      <main className="app-shell guardian-album-home guardian-album-empty">
        <section className="first-pet-onboarding">
          <ShieldCheck size={52} weight="duotone" />
          <span>{t('onboardingEyebrow')}</span>
          <h1>{t('onboardingTitle')}</h1>
          <p>{t('onboardingDesc')}</p>
          <button type="button" onClick={() => setEditingPet('new')}><Plus size={22} />{t('createFirstPet')}</button>
        </section>
        {nav}
      </main>
    )
  }

  return (
    <main className="app-shell guardian-album-home">
      <section className="album-hero" aria-label={interpolate(t('homeCoverAria'), { pet: pet.name })}>
        <HeroAlbumCarousel items={albumMedia} petName={pet.name} />
        <div className="album-hero-shade" aria-hidden="true" />

        <time className="album-device-time">{now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false })}</time>
        <button className="album-weather-pill" type="button" aria-label={t('weatherTitle')} data-home-intent="weather-detail" onClick={() => navigateHomeEntry('weather-detail')}>
          <CloudSun size={15} weight="fill" /><span>{weatherLabel}</span>
        </button>

        <div className="album-hero-tools">
          <span className="album-brand-pill">{t('platformBrand')}</span>
          <button className="hero-edit" type="button" aria-label={t('editPet')} data-home-intent="pet-profile-edit" onClick={() => setEditingPet(pet)}>{t('homeHeroEdit')}</button>
          <button className="icon-only" type="button" aria-label={t('albumAddMedia')} data-home-intent="pet-album-add" onClick={() => setQuickAddOpen(true)}><Plus size={17} /></button>
          <button className="hero-photo" type="button" aria-label={t('albumManage')} data-home-intent="pet-album-manage" onClick={() => navigateHomeEntry('pet-album-manage')}><Camera size={14} />{t('homeHeroPhoto')}</button>
          <input ref={albumPhotoInput} className="visually-hidden" type="file" accept="image/*" multiple onChange={(event) => { const files = Array.from(event.target.files || []); event.target.value = ''; if (files.length) void onAddAlbumFiles(files) }} />
          <input ref={albumVideoInput} className="visually-hidden" type="file" accept="video/*" multiple onChange={(event) => { const files = Array.from(event.target.files || []); event.target.value = ''; if (files.length) void onAddAlbumFiles(files) }} />
        </div>

        <button className="album-location-pill" type="button" data-home-intent="weather-current-location" onClick={() => void weatherContext.useCurrentLocation()}>
          <MapPin size={14} weight="fill" /><span>{locationLabel}</span>
        </button>

        <div className="album-pet-copy">
          <span>{t('homeGreeting')}</span>
          <h1>{pet.name}</h1>
          <p>{[pet.species, petAge].filter(Boolean).join(' · ')}</p>
        </div>
        <span className="album-pet-status"><i />{t('homePetActive')}</span>

        {pets.length > 1 && <div className="album-pet-dots" aria-label={t('selectPetAria')}>
          {pets.map((item) => <button key={item.id} type="button" className={item.id === activePet ? 'active' : ''} aria-label={item.name} onClick={() => setActivePet(item.id)} />)}
        </div>}
      </section>

      <div className="album-content">
        <section className="album-section album-snapshot-section" aria-labelledby="album-snapshot-title">
          <header><h2 id="album-snapshot-title">{t('dashboardSummary')}</h2><span>{t('navToday')}</span></header>
          <div className="album-snapshot-grid">
            <SnapshotCard icon={<Scales size={20} />} tone="weight" label={t('latestWeight')} value={latestWeight ? formatWeight(latestWeight.weightKg, locale) : '—'} onClick={() => navigateHomeEntry('health-weight-timeline')} />
            <SnapshotCard icon={<BellRinging size={20} />} tone="reminders" label={t('navReminders')} value={String(todayItems.length)} onClick={() => navigateHomeEntry('reminders-overview')} />
            <SnapshotCard icon={<Pill size={20} />} tone="medication" label={t('kindMedication')} value={hasMedicationToday ? t('recorded') : '—'} onClick={() => navigateHomeEntry('reminders-medication')} />
            <SnapshotCard icon={<Drop size={20} />} tone="water" label={t('waterLabel').replace(/^\S+\s*/, '')} value={journalStats.water ? t('recorded') : '—'} onClick={() => navigateHomeEntry('journal-water')} />
            <SnapshotCard icon={<Heartbeat size={20} />} tone="health" label={t('navHealth')} value={alertCount ? String(alertCount) : '✓'} onClick={() => navigateHomeEntry('health-overview')} />
          </div>
        </section>

        <section className="album-section album-care-section" aria-labelledby="album-care-title">
          <header><h2 id="album-care-title">{t('todayCareTitle')}</h2><button type="button" onClick={() => navigateHomeEntry('reminders-overview')}>{t('viewAll')} <CaretRight size={12} /></button></header>
          <div className="album-care-grid">
            <CareCard icon={<Pill size={17} />} tone="medication" label={t('kindMedication')} value={hasMedicationToday ? t('recorded') : t('notRecordedToday')} onClick={() => setEditorKind('medication')} />
            <CareCard icon={<BowlFood size={17} />} tone="feeding" label={t('kindFeeding')} value={hasFeedingToday ? t('recorded') : t('notRecordedToday')} onClick={() => setEditorKind('feeding')} />
            <CareCard icon={<Drop size={17} />} tone="water" label={t('waterLabel').replace(/^\S+\s*/, '')} value={journalStats.water ? t('recorded') : t('notRecordedToday')} onClick={() => navigateHomeEntry('journal-water')} />
            <CareCard icon={<Moon size={17} />} tone="sleep" label={t('sleepLabel').replace(/^\S+\s*/, '')} value={journalStats.sleep ? t('recorded') : t('notRecordedToday')} onClick={() => navigateHomeEntry('journal-sleep')} />
          </div>
        </section>

        <section className="album-section album-actions-section" aria-labelledby="album-actions-title">
          <header><h2 id="album-actions-title">{t('quickCareEntry')}</h2><span>{t('commonFeatures')}</span></header>
          <div className="album-actions-grid">
            <GuardianActionTile className="album-quick-action" density="compact" icon={<ShieldCheck size={21} />} tone="danger" label={t('homeActionSos')} onClick={() => navigateHomeEntry('sos-emergency-recording')} testId="home-sos" aria-label={`${t('homeActionSos')} — ${t('eventSafetyBody')}`} />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<FirstAid size={21} />} tone="medical" label={t('homeActionMedical')} onClick={() => navigateHomeEntry('medical-provider-search')} testId="home-medical" aria-label={`${t('homeActionMedical')} — ${t('iaFutureGate')}`} />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<Scan size={21} />} tone="active" label={t('homeActionScan')} onClick={() => navigateHomeEntry('guardian-scanner-research')} testId="home-scan" aria-label={`${t('homeActionScan')} — ${t('iaFutureGate')}`} />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<NotePencil size={21} />} tone="active" label={t('homeActionAddRecord')} onClick={() => navigateHomeEntry('journal-create')} testId="home-add-record" />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<BellRinging size={21} />} tone="medical" label={t('navReminders')} onClick={() => navigateHomeEntry('reminders-overview')} testId="home-reminders" />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<ChatCircleDots size={21} />} tone="message" label={t('homeActionMessages')} onClick={() => navigateHomeEntry('messages')} testId="home-messages" aria-label={`${t('homeActionMessages')} — ${t('privateChatPre')}`} />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<Images size={21} />} tone="memory" label={t('badgeMemories')} onClick={() => navigateHomeEntry('journal-overview')} testId="home-memories" />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<Translate size={21} />} tone="medical" label={t('homeActionLanguages')} onClick={() => navigateHomeEntry('settings-language')} testId="home-languages" />
          </div>
        </section>
      </div>

      {quickAddOpen && <div className="sheet-backdrop" data-testid="home-quick-add" onMouseDown={(event) => { if (event.currentTarget === event.target) setQuickAddOpen(false) }}>
        <section className="editor-sheet" role="dialog" aria-modal="true" aria-label={t('quickCareEntry')}>
          <header><div><span>{t('quickCareEntry')}</span><h2>{t('quickCareEntry')}</h2></div><button className="close" type="button" aria-label={t('close')} onClick={() => setQuickAddOpen(false)}>×</button></header>
          <div className="kind-picker">
            <button type="button" data-testid="quick-add-photo" data-home-intent="quick-add-photo" onClick={() => { setQuickAddOpen(false); albumPhotoInput.current?.click() }}><i><Camera size={24} /></i><span>{t('settingsPhotos')}</span></button>
            <button type="button" data-testid="quick-add-video" data-home-intent="quick-add-video" onClick={() => { setQuickAddOpen(false); albumVideoInput.current?.click() }}><i><VideoCamera size={24} /></i><span>{t('memoryVideoAria')}</span></button>
            <button type="button" data-testid="quick-add-health" onClick={() => { setQuickAddOpen(false); navigateHomeEntry('quick-add-health-record') }}><i><Heartbeat size={24} /></i><span>{t('navHealth')}</span></button>
            <button type="button" data-testid="quick-add-journal" onClick={() => { setQuickAddOpen(false); navigateHomeEntry('quick-add-journal-entry') }}><i><NotePencil size={24} /></i><span>{t('recordTodayJournal')}</span></button>
          </div>
        </section>
      </div>}

      {nav}
    </main>
  )
}

function useBlobUrl(blob?: Blob) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!blob) {
      setUrl('')
      return
    }
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}

export function PetAvatar({ pet, scale = 1 }: { pet: Pet; scale?: number }) {
  const coverUrl = useBlobUrl(pet.avatarPhoto)
  const size = Math.round(38 * scale)
  return (
    <div className="pet-avatar" style={{ width: size, height: size }}>
      {coverUrl ? <img src={coverUrl} alt="" /> : pet.avatar || '🐶'}
    </div>
  )
}
