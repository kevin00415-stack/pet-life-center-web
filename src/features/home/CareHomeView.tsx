import { useEffect, useState, type ReactNode } from 'react'
import {
  BellRinging,
  BowlFood,
  Camera,
  CaretLeft,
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
} from '@phosphor-icons/react'
import type { CareReminder, GrowthRecord, MemoryEntry, Pet, ReminderKind } from '../../domain'
import { localDateKey, occurrencesOnDate, occurrenceStatus } from '../../domain'
import { photoPanPercent } from '../../photo-position'
import homeIsland from '../../assets/home-island-v1.webp'
import { interpolate, useTranslation } from '../../i18n/translations'
import type { TranslationKeys } from '../../i18n/zh-TW'
import { formatWeight } from '../../i18n/formatters'
import { parseJournalStats } from '../journal/journal-stats'
import type { WeatherContextController } from '../weather'
import type { View } from '../../components/BottomNav'
import { GuardianActionTile } from '../../components/GuardianButton'

interface CareHomeViewProps {
  pets: Pet[]
  pet?: Pet
  activePet: string
  setActivePet: (id: string) => void
  setEditingPet: (pet: Pet | 'new' | null) => void
  customHomeCover: string
  nextItem: { reminder: CareReminder; next?: Date } | undefined
  complete: (item: { reminder: CareReminder; next?: Date }) => Promise<void>
  snooze: (reminder: CareReminder) => Promise<void>
  setView: (view: View) => void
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
  customHomeCover,
  setView,
  setEditorKind,
  todayItems,
  todayMedication,
  growthRecords,
  reminders,
  memories = [],
  nav,
  weatherContext,
}: CareHomeViewProps) {
  const { t, locale } = useTranslation()
  const now = new Date()
  const todayKey = localDateKey(now)
  const petAge = calculateAge(pet?.birthDate, t)
  const activePetIndex = Math.max(0, pets.findIndex((item) => item.id === activePet))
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

  const switchPet = (direction: -1 | 1) => {
    if (pets.length < 2) return
    const nextIndex = (activePetIndex + direction + pets.length) % pets.length
    setActivePet(pets[nextIndex].id)
  }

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

  const heroPosition = pet.coverPosition ?? { x: 50, y: 50, zoom: 1 }
  const heroPan = photoPanPercent(heroPosition, heroPosition.zoom)

  return (
    <main className="app-shell guardian-album-home">
      <section className="album-hero" aria-label={interpolate(t('homeCoverAria'), { pet: pet.name })}>
        <img
          className="album-hero-image"
          src={customHomeCover || homeIsland}
          alt={customHomeCover ? interpolate(t('homePhotoAlt'), { pet: pet.name }) : t('defaultHomePhotoAlt')}
          style={customHomeCover ? {
            objectPosition: `${heroPosition.x}% ${heroPosition.y}%`,
            transform: `translate3d(${heroPan.x}%, ${heroPan.y}%, 0) scale(${heroPosition.zoom})`,
          } : undefined}
        />
        <div className="album-hero-shade" aria-hidden="true" />

        <time className="album-device-time">{now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false })}</time>
        <button className="album-weather-pill" type="button" aria-label={t('weatherTitle')} onClick={() => void weatherContext.useCurrentLocation()}>
          <CloudSun size={15} weight="fill" /><span>{weatherLabel}</span>
        </button>

        <div className="album-hero-tools">
          <span className="album-brand-pill">GUARDIAN OS</span>
          <button className="hero-edit" type="button" aria-label={t('editPet')} onClick={() => setEditingPet(pet)}>{t('homeHeroEdit')}</button>
          <button className="icon-only" type="button" aria-label={t('addPet')} onClick={() => setEditingPet('new')}><Plus size={17} /></button>
          <button className="hero-photo" type="button" aria-label={t('changeCoverPhoto')} onClick={() => setEditingPet(pet)}><Camera size={14} />{t('homeHeroPhoto')}</button>
        </div>

        {pets.length > 1 && <>
          <button className="album-pet-arrow previous" type="button" aria-label={t('calendarAriaPreviousMonth')} onClick={() => switchPet(-1)}><CaretLeft size={21} /></button>
          <button className="album-pet-arrow next" type="button" aria-label={t('calendarAriaNextMonth')} onClick={() => switchPet(1)}><CaretRight size={21} /></button>
        </>}

        <button className="album-location-pill" type="button" onClick={() => void weatherContext.useCurrentLocation()}>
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
            <SnapshotCard icon={<Scales size={20} />} tone="weight" label={t('latestWeight')} value={latestWeight ? formatWeight(latestWeight.weightKg, locale) : '—'} onClick={() => setView('health-timeline')} />
            <SnapshotCard icon={<BellRinging size={20} />} tone="reminders" label={t('navReminders')} value={String(todayItems.length)} onClick={() => setView('calendar')} />
            <SnapshotCard icon={<Pill size={20} />} tone="medication" label={t('kindMedication')} value={hasMedicationToday ? t('recorded') : '—'} onClick={() => setView('calendar')} />
            <SnapshotCard icon={<Drop size={20} />} tone="water" label={t('waterLabel').replace(/^\S+\s*/, '')} value={journalStats.water ? t('recorded') : '—'} onClick={() => setView('memories')} />
            <SnapshotCard icon={<Heartbeat size={20} />} tone="health" label={t('navHealth')} value={alertCount ? String(alertCount) : '✓'} onClick={() => setView('health')} />
          </div>
        </section>

        <section className="album-section album-care-section" aria-labelledby="album-care-title">
          <header><h2 id="album-care-title">{t('todayCareTitle')}</h2><button type="button" onClick={() => setView('calendar')}>{t('viewAll')} <CaretRight size={12} /></button></header>
          <div className="album-care-grid">
            <CareCard icon={<Pill size={17} />} tone="medication" label={t('kindMedication')} value={hasMedicationToday ? t('recorded') : t('notRecordedToday')} onClick={() => setEditorKind('medication')} />
            <CareCard icon={<BowlFood size={17} />} tone="feeding" label={t('kindFeeding')} value={hasFeedingToday ? t('recorded') : t('notRecordedToday')} onClick={() => setEditorKind('feeding')} />
            <CareCard icon={<Drop size={17} />} tone="water" label={t('waterLabel').replace(/^\S+\s*/, '')} value={journalStats.water ? t('recorded') : t('notRecordedToday')} onClick={() => setView('memories')} />
            <CareCard icon={<Moon size={17} />} tone="sleep" label={t('sleepLabel').replace(/^\S+\s*/, '')} value={journalStats.sleep ? t('recorded') : t('notRecordedToday')} onClick={() => setView('memories')} />
          </div>
        </section>

        <section className="album-section album-actions-section" aria-labelledby="album-actions-title">
          <header><h2 id="album-actions-title">{t('quickCareEntry')}</h2><span>{t('commonFeatures')}</span></header>
          <div className="album-actions-grid">
            <GuardianActionTile className="album-quick-action" density="compact" icon={<ShieldCheck size={21} />} tone="danger" label={t('homeActionSos')} onClick={() => setView('event')} testId="home-sos" aria-label={`${t('homeActionSos')} — ${t('eventSafetyBody')}`} />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<FirstAid size={21} />} tone="medical" label={t('homeActionMedical')} onClick={() => setView('health')} testId="home-medical" aria-label={`${t('homeActionMedical')} — ${t('timelineSafetyBody')}`} />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<Scan size={21} />} tone="active" label={t('homeActionScan')} onClick={() => setView('guardian')} testId="home-scan" aria-label={`${t('homeActionScan')} — ${t('iaFutureGate')}`} />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<NotePencil size={21} />} tone="active" label={t('homeActionAddRecord')} onClick={() => setView('event')} testId="home-add-record" />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<BellRinging size={21} />} tone="medical" label={t('navReminders')} onClick={() => setView('calendar')} testId="home-reminders" />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<ChatCircleDots size={21} />} tone="message" label={t('homeActionMessages')} onClick={() => setView('messages')} testId="home-messages" aria-label={`${t('homeActionMessages')} — ${t('privateChatPre')}`} />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<Images size={21} />} tone="memory" label={t('badgeMemories')} onClick={() => setView('memories')} testId="home-memories" />
            <GuardianActionTile className="album-quick-action" density="compact" icon={<Translate size={21} />} tone="medical" label={t('homeActionLanguages')} onClick={() => setView('settings')} testId="home-languages" />
          </div>
        </section>
      </div>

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
