import { useCallback, useRef, useState, useEffect } from 'react'
import './App.css'
import { ReminderCenterView, ReminderEditor } from './features/reminders'
import { openVetReport, VetVisitPanel } from './features/vet'
import { HealthTimeline } from './features/health'
import { MemoriesPage } from './features/journal'
import { PetEditor } from './features/pets'
import { CareCalendar } from './features/calendar'
import SettingsPage from './SettingsPage'
import type { CareReminder, VoiceClip, MemoryEntry, Pet, ReminderKind, GrowthRecord } from './domain'
import { applyOccurrenceStatus, crossedLowStockThreshold, medicationStockSummary } from './domain'
import {
  deletePetData,
  deleteReminder,
  saveMemory,
  savePet,
  saveReminder,
  saveVoice,
  deleteMemory,
  deleteGrowthRecord,
  saveGrowthRecord,
  restoreBackup,
  createBackup,
} from './device-store'
import {
  cancelCareReminder,
  scheduleCareReminder,
  scheduleLowStockReminder,
  scheduleSnooze,
} from './notifications'
import { CARE_ALERT_EVENT } from './audio-coordination'
import { BottomNav, type View } from './components/BottomNav'
import { usePets } from './hooks/usePets'
import { useAlarmController } from './hooks/useAlarmController'
import { CareHomeView } from './features/home'
import { EventCenterView } from './features/events'
import {
  GuardianOverviewView,
  HealthOverviewView,
  LifeOverviewView,
  MoreOverviewView,
} from './components/InformationArchitectureViews'
import { interpolate, useTranslation } from './i18n/translations'
import { formatMedicationUnit } from './i18n/formatters'
import { useWeatherContext } from './features/weather/useWeatherContext'
import { MessagesAccessView } from './components/MessagesAccessView'
import { addPetAlbumFiles, AlbumManagerView } from './features/album'
import { WeatherContextPage } from './features/weather'
import { MedicalUnavailableView } from './features/medical/MedicalUnavailableView'
import { hashForView, resolveAppHash } from './app-routes'
import { routeForHomeIntent, type HomeEntryIntent } from './features/home/home-entry-contract'

export default function App() {
  const { t } = useTranslation()
  const {
    pets,
    reminders,
    voices,
    memories,
    media,
    growthRecords,
    activePet,
    setActivePet,
    activeReminders,
    nextItem,
    todayItems,
    pet,
    todayMedication,
    medicationDone,
    medicationMissed,
    medicationRate,
    vetVisits,
    storageError,
    refresh,
  } = usePets()

  useAlarmController(voices)
  const weatherContext = useWeatherContext()

  const [editorKind, setEditorKind] = useState<ReminderKind | null>(null)
  const [filter, setFilter] = useState<'today' | 'upcoming' | 'all'>('today')
  const [toast, setToast] = useState('')
  const toastTimer = useRef<number | undefined>(undefined)
  const [openVetVisit, setOpenVetVisit] = useState<CareReminder | null>(null)
  const [editingReminder, setEditingReminder] = useState<CareReminder | null>(null)
  const [showCalendarView, setShowCalendarView] = useState(false)

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
  }, [])

  const [route, setRoute] = useState(() => resolveAppHash(window.location.hash))
  const view = route.view

  const navigateHash = useCallback((targetHash: string) => {
    const nextRoute = resolveAppHash(targetHash)
    setRoute(nextRoute)
    if (window.location.hash !== targetHash) window.location.hash = targetHash
  }, [])

  const setView = useCallback((nextView: View) => {
    navigateHash(hashForView(nextView))
  }, [navigateHash])

  const navigateHomeEntry = useCallback((intent: HomeEntryIntent) => {
    const targetHash = routeForHomeIntent(intent)
    if (targetHash) navigateHash(targetHash)
  }, [navigateHash])

  useEffect(() => {
    if (!window.location.hash || window.location.hash === '#') navigateHash('#/')
  }, [navigateHash])

  // Legacy aliases remain valid; internal navigation always emits canonical hashes.
  useEffect(() => {
    const handleHashChange = () => {
      setRoute(resolveAppHash(window.location.hash))
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const [editingPet, setEditingPet] = useState<Pet | 'new' | null>(null)
  const restoreInput = useRef<HTMLInputElement>(null)

  const shown = activeReminders.filter(
    ({ next }) =>
      filter === 'all' ||
      (filter === 'today'
        ? next?.toDateString() === new Date().toDateString()
        : next && next.toDateString() !== new Date().toDateString()),
  )

  const notify = useCallback((text: string) => {
    setToast(text)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => {
      setToast('')
      toastTimer.current = undefined
    }, 2600)
  }, [])

  async function withFailureNotice<T>(operation: () => Promise<T>, message: string) {
    try {
      return await operation()
    } catch (error) {
      notify(message)
      throw error
    }
  }

  async function addReminder(reminder: CareReminder, voice?: VoiceClip) {
    return withFailureNotice(async () => {
      if (voice) await saveVoice(voice)
      await saveReminder(reminder)
      const targetPet = pets.find((item) => item.id === reminder.petId)
      const result = targetPet
        ? await scheduleCareReminder(reminder, targetPet).catch(() => ({ status: 'web' as const, count: 0 }))
        : { status: 'web' as const, count: 0 }
      await refresh()
      setActivePet(reminder.petId)
      setEditorKind(null)
      notify(
        result.status === 'scheduled'
          ? interpolate(t('appReminderScheduled'), { count: result.count })
          : result.status === 'denied'
            ? t('appReminderPermissionNeeded')
            : t('appReminderSavedLocal'),
      )
    }, t('loadFailed'))
  }

  async function recordOccurrence(
    reminder: CareReminder,
    occurrence: Date,
    status: 'completed' | 'late' | 'skipped',
  ) {
    return withFailureNotice(async () => {
      window.dispatchEvent(new CustomEvent(CARE_ALERT_EVENT, { detail: { phase: 'completed', notificationId: 0 } }))
      const previousStock = reminders.find((item) => item.id === reminder.id) || reminder
      const updated = applyOccurrenceStatus(reminder, occurrence, status)
      await saveReminder(updated)

      const stock = medicationStockSummary(updated)
      const remaining = stock?.remaining || 0
      const needsRefill = stock?.needsRefill || false

      const targetPet = pets.find((item) => item.id === reminder.petId)
      if (targetPet && crossedLowStockThreshold(previousStock, updated)) {
        await scheduleLowStockReminder(updated, targetPet, remaining).catch(() => undefined)
      }
      await refresh()
      notify(
        needsRefill && status !== 'skipped'
          ? interpolate(t('appStockRemaining'), { title: reminder.title, remaining, unit: formatMedicationUnit(reminder.medicationStock?.unit, t) })
          : status === 'late'
            ? t('appLateRecorded')
            : status === 'skipped'
              ? t('appSkippedRecorded')
              : t('appCompletedRecorded'),
      )
    }, t('loadFailed'))
  }

  async function complete(item: { reminder: CareReminder; next?: Date }) {
    if (item.next) await recordOccurrence(item.reminder, item.next, 'completed')
  }

  async function remove(reminder: CareReminder) {
    if (!window.confirm(interpolate(t('appConfirmDeleteReminder'), { title: reminder.title }))) return
    return withFailureNotice(async () => {
      await cancelCareReminder(reminder).catch(() => undefined)
      await deleteReminder(reminder.id)
      await refresh()
      notify(t('appReminderDeleted'))
    }, t('loadFailed'))
  }

  async function saveVetVisit(reminder: CareReminder) {
    return withFailureNotice(async () => {
      await saveReminder(reminder)
      await refresh()
      setOpenVetVisit(null)
      notify(t('appVetSaved'))
    }, t('loadFailed'))
  }

  async function addMemory(memory: MemoryEntry) {
    return withFailureNotice(async () => {
      await saveMemory(memory)
      await refresh()
      notify(t('appMemorySaved'))
    }, t('loadFailed'))
  }

  async function removeMemory(memory: MemoryEntry) {
    if (!window.confirm(interpolate(t('appConfirmDeleteMemory'), { title: memory.title }))) return
    return withFailureNotice(async () => {
      await deleteMemory(memory.id)
      await refresh()
      notify(t('appMemoryDeleted'))
    }, t('loadFailed'))
  }

  async function updatePet(profile: Pet) {
    return withFailureNotice(async () => {
      await savePet(profile)
      await refresh()
      setActivePet(profile.id)
      setEditingPet(null)
      notify(t('appPetSaved'))
    }, t('loadFailed'))
  }

  async function removePet(profile: Pet) {
    if (!window.confirm(interpolate(t('appConfirmDeletePet'), { name: profile.name }))) return
    return withFailureNotice(async () => {
      const relatedReminders = reminders.filter((item) => item.petId === profile.id)
      await Promise.all(relatedReminders.map(cancelCareReminder))
      await deletePetData(profile.id)
      setEditingPet(null)
      await refresh()
      notify(t('appPetDeleted'))
    }, t('loadFailed'))
  }

  async function addGrowth(record: GrowthRecord) {
    return withFailureNotice(async () => {
      await saveGrowthRecord(record)
      await refresh()
      notify(t('appGrowthSaved'))
    }, t('loadFailed'))
  }

  async function removeGrowth(record: { id: string }) {
    if (!window.confirm(t('appConfirmDeleteGrowth'))) return
    return withFailureNotice(async () => {
      await deleteGrowthRecord(record.id)
      await refresh()
      notify(t('appGrowthDeleted'))
    }, t('loadFailed'))
  }

  async function snooze(reminder: CareReminder) {
    return withFailureNotice(async () => {
      window.dispatchEvent(new CustomEvent(CARE_ALERT_EVENT, { detail: { phase: 'completed', notificationId: 0 } }))
      const targetPet = pets.find((item) => item.id === reminder.petId)
      if (!targetPet) return
      const result = await scheduleSnooze(reminder, targetPet, 10)
      notify(
        result === 'scheduled'
          ? t('appSnoozed')
          : result === 'denied'
            ? t('appNotificationPermission')
            : t('appSnoozedInApp'),
      )
    }, t('loadFailed'))
  }

  async function exportData() {
    return withFailureNotice(async () => {
      const content = await createBackup()
      const url = URL.createObjectURL(new Blob([content], { type: 'application/json;charset=utf-8' }))
      const link = document.createElement('a')
      try {
        link.href = url
        link.download = interpolate(t('appBackupFileName'), { date: new Date().toISOString().slice(0, 10) })
        document.body.appendChild(link)
        link.click()
      } finally {
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 1500)
      }
      notify(t('appBackupDownloaded'))
    }, t('loadFailed'))
  }

  function exportVetPdf() {
    if (!pet) return notify(t('appSelectPetFirst'))
    const opened = openVetReport({ pet, reminders, growthRecords })
    notify(opened ? t('appPdfOpened') : t('appPdfBlocked'))
  }

  async function importData(file?: File) {
    if (!file) return
    const confirmed = window.confirm(t('appConfirmRestore'))
    if (!confirmed) return
    try {
      await restoreBackup(await file.text())
      await refresh()
      notify(t('appRestoreComplete'))
    } catch {
      notify(t('appRestoreInvalid'))
    }
  }

  const nav = (
    <BottomNav
      active={view}
      onChange={setView}
    />
  )

  if (view === 'life') {
    return (
      <main className="app-shell">
        <LifeOverviewView onNavigate={setView} />
        {nav}
      </main>
    )
  }
  if (view === 'health') {
    return (
      <main className="app-shell">
        <HealthOverviewView
          onNavigate={setView}
          onNewVetVisit={() => setEditorKind('vet')}
          onExportVetReport={exportVetPdf}
          weatherContext={weatherContext}
        />
        {nav}
        {editorKind && pet && <ReminderEditor pets={pets} initialKind={editorKind} initialPetId={activePet} voices={voices} onClose={() => setEditorKind(null)} onSave={addReminder} />}
        {toast && <div className="toast" role="alert">{toast}</div>}
      </main>
    )
  }
  if (view === 'health-timeline' || view === 'life-timeline') {
    return (
      <main className="app-shell">
        <HealthTimeline
          pet={pet}
          reminders={reminders}
          growthRecords={growthRecords}
          memories={memories}
          initialGrowthMode={view === 'health-timeline' ? route.context.healthMode : undefined}
          onBack={() => setView(view === 'life-timeline' ? 'life' : 'health')}
          onSaveGrowth={addGrowth}
          onDeleteGrowth={removeGrowth}
          onExportVetReport={exportVetPdf}
        />
        {nav}
      </main>
    )
  }
  if (view === 'memories' || view === 'records-new') {
    return (
      <main className="app-shell">
        <MemoriesPage
          pet={pet}
          memories={memories}
          weatherContext={weatherContext.state}
          initialMode={view === 'records-new' ? 'new' : 'list'}
          initialContext={route.context.journalContext}
          onBack={() => setView('life')}
          onSave={addMemory}
          onDelete={removeMemory}
        />
        {nav}
      </main>
    )
  }
  if (view === 'weather') {
    return (
      <main className="app-shell">
        <WeatherContextPage controller={weatherContext} onBack={() => setView('care')} />
        {nav}
      </main>
    )
  }

  async function addHomeAlbumFiles(files: File[]) {
    if (!pet) return
    return withFailureNotice(async () => {
      await addPetAlbumFiles(pet, files)
      await refresh()
    }, t('albumUploadFailed'))
  }
  if (view === 'album') {
    return (
      <main className="app-shell">
        <AlbumManagerView
          pet={pet}
          memories={memories}
          media={media}
          onBack={() => setView('care')}
          onChanged={refresh}
        />
        {nav}
      </main>
    )
  }
  if (view === 'calendar') {
    return (
      <main className="app-shell">
        {showCalendarView ? (
          <div>
            <div style={{ padding: '16px', background: '#fbf8f3' }}>
              <button
                onClick={() => setShowCalendarView(false)}
                style={{
                  padding: '10px 18px',
                  borderRadius: '12px',
                  background: '#173f3b',
                  color: '#fff',
                  border: 'none',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  fontSize: '13px',
                }}
              >
                ← {t('appBackReminderCenter')}
              </button>
            </div>
            <CareCalendar
              pet={pet}
              reminders={reminders}
              onBack={() => setShowCalendarView(false)}
              onComplete={(reminder, occurrence) => recordOccurrence(reminder, occurrence, 'completed')}
            />
          </div>
        ) : (
          <div>
            <div style={{ padding: '16px 16px 0 16px', background: '#fbf8f3', textAlign: 'right' }}>
              <button
                onClick={() => setShowCalendarView(true)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '10px',
                  background: '#d3a665',
                  color: '#fff',
                  border: 'none',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  fontSize: '13px',
                }}
              >
                📅 {t('appSwitchCalendar')}
              </button>
            </div>
            <ReminderCenterView
              pets={pets}
              pet={pet}
              activePet={activePet}
              setActivePet={setActivePet}
              reminders={reminders}
              voices={voices}
              initialKind={route.context.reminderKind}
              onBack={() => setView('life')}
              onComplete={async (reminder, occurrence) => {
                await recordOccurrence(reminder, occurrence, 'completed')
                await refresh()
              }}
              onSkip={async (reminder, occurrence) => {
                await recordOccurrence(reminder, occurrence, 'skipped')
                await refresh()
              }}
              onSnooze={async (reminder, _occurrence, minutes) => {
                if (pet) {
                  await scheduleSnooze(reminder, pet, minutes)
                  await refresh()
                }
              }}
              onDelete={async (reminderId) => {
                await deleteReminder(reminderId)
                await refresh()
                notify(t('appReminderDeleteSuccess'))
              }}
              onCreateNew={(kind) => setEditorKind(kind)}
              onEditExisting={(reminder) => setEditingReminder(reminder)}
            />
          </div>
        )}
        {editorKind && pet && <ReminderEditor pets={pets} initialKind={editorKind} initialPetId={activePet} voices={voices} onClose={() => setEditorKind(null)} onSave={addReminder} />}
        {editingReminder && pet && <ReminderEditor pets={pets} initialKind={editingReminder.kind} initialPetId={activePet} voices={voices} editingReminder={editingReminder} onClose={() => setEditingReminder(null)} onSave={async (reminder, voice) => { await addReminder(reminder, voice); setEditingReminder(null) }} />}
        {nav}
      </main>
    )
  }
  if (view === 'settings') {
    return (
      <main className="app-shell">
        <SettingsPage
          pets={pets}
          reminders={reminders}
          memories={memories}
          growthRecords={growthRecords}
          voices={voices}
          onBack={() => setView('more')}
          onExport={exportData}
          onExportVetReport={exportVetPdf}
          onImport={importData}
          notify={notify}
          focusSection={route.context.settingsSection}
        />
        {toast && <div className="toast">{toast}</div>}
        {nav}
      </main>
    )
  }
  if (view === 'guardian') {
    return (
      <main className="app-shell">
        <GuardianOverviewView onOpenEvent={(mode) => navigateHash(`#/event/${mode}`)} focus={route.context.guardianGate} />
        {nav}
      </main>
    )
  }
  if (view === 'medical') {
    return (
      <main className="app-shell">
        <MedicalUnavailableView onBack={() => setView('care')} />
        {nav}
      </main>
    )
  }
  if (view === 'event') {
    return (
      <main className="app-shell">
        <EventCenterView
          pet={pet}
          initialMode={route.context.eventMode ?? 'record'}
          onBack={() => setView('guardian')}
        />
        {nav}
      </main>
    )
  }
  if (view === 'messages') {
    return (
      <main className="app-shell">
        <MessagesAccessView onBack={() => setView('care')} />
        {nav}
      </main>
    )
  }
  if (view === 'more') {
    return (
      <main className="app-shell">
        <MoreOverviewView onNavigate={setView} />
        {nav}
      </main>
    )
  }
  return (
    <>
      <CareHomeView
        pets={pets}
        pet={pet}
        activePet={activePet}
        setActivePet={setActivePet}
        setEditingPet={setEditingPet}
        nextItem={nextItem}
        complete={complete}
        snooze={snooze}
        navigateHomeEntry={navigateHomeEntry}
        setEditorKind={setEditorKind}
        activeReminders={activeReminders}
        todayItems={todayItems}
        medicationDone={medicationDone}
        medicationMissed={medicationMissed}
        todayMedication={todayMedication}
        medicationRate={medicationRate}
        recordOccurrence={recordOccurrence}
        filter={filter}
        setFilter={setFilter}
        shown={shown}
        remove={remove}
        vetVisits={vetVisits}
        setOpenVetVisit={setOpenVetVisit}
        exportVetPdf={exportVetPdf}
        exportData={exportData}
        restoreInputRef={restoreInput}
        importData={importData}
        growthRecords={growthRecords}
        reminders={reminders}
        memories={memories}
        media={media}
        onAddAlbumFiles={addHomeAlbumFiles}
        nav={nav}
        weatherContext={weatherContext}
      />
      {editorKind && pet && <ReminderEditor pets={pets} initialKind={editorKind} initialPetId={activePet} voices={voices} onClose={() => setEditorKind(null)} onSave={addReminder} />}
      {editingReminder && pet && <ReminderEditor pets={pets} initialKind={editingReminder.kind} initialPetId={activePet} voices={voices} editingReminder={editingReminder} onClose={() => setEditingReminder(null)} onSave={async (rem, voice) => { await addReminder(rem, voice); setEditingReminder(null); }} />}
      {openVetVisit && <VetVisitPanel reminder={openVetVisit} onClose={() => setOpenVetVisit(null)} onSave={saveVetVisit} />}
      {editingPet && <PetEditor pet={editingPet === 'new' ? undefined : editingPet} onClose={() => setEditingPet(null)} onSave={updatePet} onDelete={removePet} onCreateNew={() => setEditingPet('new')} />}
      {(toast || storageError) && <div className="toast" role="alert">{toast || t('loadFailed')}</div>}
    </>
  )
}
