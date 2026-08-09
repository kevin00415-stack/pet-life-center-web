import { useCallback, useRef, useState, useEffect } from 'react'
import './App.css'
import ReminderEditor from './ReminderEditor'
import VetVisitPanel from './VetVisitPanel'
import HealthTimeline from './HealthTimeline'
import MemoriesPage from './MemoriesPage'
import PetEditor from './PetEditor'
import CareCalendar from './CareCalendar'
import SettingsPage from './SettingsPage'
import ReminderCenterView from './components/ReminderCenterView'
import RelaxPage from './RelaxPage'
import CommunityHome from './community/CommunityHome'
import type { CareReminder, VoiceClip, MemoryEntry, Pet, ReminderKind, GrowthRecord } from './domain'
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
import { openVetReport } from './vet-report'
import { BottomNav, type View } from './components/BottomNav'
import { usePets } from './hooks/usePets'
import { useAlarmController } from './hooks/useAlarmController'
import { CareHomeView } from './components/CareHomeView'
import SeniorCareView from './components/SeniorCareView'
import EventCenterView from './components/EventCenterView'
import VisualComparisonView from './components/VisualComparisonView'
import { interpolate, useTranslation } from './i18n/translations'
import { useWeatherContext } from './weather/useWeatherContext'

export default function App() {
  const { t } = useTranslation()
  const {
    pets,
    reminders,
    voices,
    memories,
    growthRecords,
    activePet,
    setActivePet,
    activeReminders,
    nextItem,
    todayItems,
    pet,
    customHomeCover,
    todayMedication,
    medicationDone,
    medicationMissed,
    medicationRate,
    vetVisits,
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

  const [view, setView] = useState<View>(() => {
    const hash = window.location.hash
    if (hash.startsWith('#/community')) return 'community'
    if (hash === '#/health') return 'health'
    if (hash === '#/memories') return 'memories'
    if (hash === '#/calendar') return 'calendar'
    if (hash === '#/settings') return 'settings'
    if (hash === '#/relax') return 'relax'
    if (hash === '#/senior') return 'senior'
    if (hash === '#/event') return 'event'
    if (hash === '#/visual-comparison') return 'visual-comparison'
    return 'care'
  })

  // Synchronize view changes to hash
  useEffect(() => {
    const hash = window.location.hash
    if (view === 'community') {
      if (!hash.startsWith('#/community')) {
        window.location.hash = '#/community'
      }
    } else {
      let targetHash = '#/' + view
      if (view === 'care') targetHash = '#/'
      if (hash !== targetHash) {
        window.location.hash = targetHash
      }
    }
  }, [view])

  // Synchronize hash changes back to view state
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash
      if (hash.startsWith('#/community')) {
        setView('community')
      } else if (hash === '#/health') {
        setView('health')
      } else if (hash === '#/memories') {
        setView('memories')
      } else if (hash === '#/calendar') {
        setView('calendar')
      } else if (hash === '#/settings') {
        setView('settings')
      } else if (hash === '#/relax') {
        setView('relax')
      } else if (hash === '#/senior') {
        setView('senior')
      } else if (hash === '#/event') {
        setView('event')
      } else if (hash === '#/visual-comparison') {
        setView('visual-comparison')
      } else {
        setView('care')
      }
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
        ? await scheduleCareReminder(reminder, targetPet)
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
    }, '提醒保存失敗，內容仍保留在畫面中')
  }

  async function recordOccurrence(
    reminder: CareReminder,
    occurrence: Date,
    status: 'completed' | 'late' | 'skipped',
  ) {
    return withFailureNotice(async () => {
      window.dispatchEvent(new CustomEvent(CARE_ALERT_EVENT, { detail: { phase: 'completed', notificationId: 0 } }))
      const previousStock = reminders.find((r) => r.id === reminder.id)
      const completedOccurrences = status === 'skipped'
        ? reminder.completedOccurrences
        : [...new Set([...reminder.completedOccurrences, reminder.id + '-' + occurrence.toISOString()])]
      const updated: CareReminder = {
        ...reminder,
        completedOccurrences,
        occurrenceRecords: [
          ...(reminder.occurrenceRecords || []).filter((item) => item.key !== (reminder.id + '-' + occurrence.toISOString())),
          { key: (reminder.id + '-' + occurrence.toISOString()), status, recordedAt: Date.now() },
        ],
      }
      if (updated.repeat === 'once') updated.enabled = false
      await saveReminder(updated)

      const completed = updated.completedOccurrences || []
      const initial = updated.medicationStock?.initialQuantity || 0
      const dose = updated.medicationStock?.doseQuantity || 1
      const threshold = updated.medicationStock?.lowStockThreshold || 0
      const remaining = Math.max(0, initial - completed.length * dose)
      const needsRefill = remaining <= threshold

      const targetPet = pets.find((item) => item.id === reminder.petId)
      if (targetPet && needsRefill && previousStock?.medicationStock && remaining > threshold) {
        await scheduleLowStockReminder(updated, targetPet, remaining)
      }
      await refresh()
      notify(
        needsRefill && status !== 'skipped'
          ? interpolate(t('appStockRemaining'), { title: reminder.title, remaining, unit: reminder.medicationStock?.unit || '' })
          : status === 'late'
            ? t('appLateRecorded')
            : status === 'skipped'
              ? t('appSkippedRecorded')
              : t('appCompletedRecorded'),
      )
    }, '照護狀態保存失敗，請稍後再試')
  }

  async function complete(item: { reminder: CareReminder; next?: Date }) {
    if (item.next) await recordOccurrence(item.reminder, item.next, 'completed')
  }

  async function remove(reminder: CareReminder) {
    if (!window.confirm(interpolate(t('appConfirmDeleteReminder'), { title: reminder.title }))) return
    return withFailureNotice(async () => {
      await cancelCareReminder(reminder)
      await deleteReminder(reminder.id)
      await refresh()
      notify(t('appReminderDeleted'))
    }, '提醒刪除失敗，請稍後再試')
  }

  async function saveVetVisit(reminder: CareReminder) {
    return withFailureNotice(async () => {
      await saveReminder(reminder)
      await refresh()
      setOpenVetVisit(null)
      notify(t('appVetSaved'))
    }, '看診紀錄保存失敗，內容仍保留在畫面中')
  }

  async function addMemory(memory: MemoryEntry) {
    return withFailureNotice(async () => {
      await saveMemory(memory)
      await refresh()
      notify(t('appMemorySaved'))
    }, '回憶保存失敗，請確認裝置空間後再試')
  }

  async function removeMemory(memory: MemoryEntry) {
    if (!window.confirm(interpolate(t('appConfirmDeleteMemory'), { title: memory.title }))) return
    return withFailureNotice(async () => {
      await deleteMemory(memory.id)
      await refresh()
      notify(t('appMemoryDeleted'))
    }, '回憶刪除失敗，請稍後再試')
  }

  async function updatePet(profile: Pet) {
    return withFailureNotice(async () => {
      await savePet(profile)
      await refresh()
      setActivePet(profile.id)
      setEditingPet(null)
      notify(t('appPetSaved'))
    }, '毛孩檔案保存失敗，請確認裝置空間後再試')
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
    }, '毛孩資料刪除未完成，請重新開啟 App 確認後再試')
  }

  async function addGrowth(record: GrowthRecord) {
    return withFailureNotice(async () => {
      await saveGrowthRecord(record)
      await refresh()
      notify(t('appGrowthSaved'))
    }, '成長紀錄保存失敗，請稍後再試')
  }

  async function removeGrowth(record: { id: string }) {
    if (!window.confirm(t('appConfirmDeleteGrowth'))) return
    return withFailureNotice(async () => {
      await deleteGrowthRecord(record.id)
      await refresh()
      notify(t('appGrowthDeleted'))
    }, '成長紀錄刪除失敗，請稍後再試')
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
    }, '稍後提醒排程失敗，請稍後再試')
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
    }, '備份建立失敗，請確認裝置空間後再試')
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

  if (view === 'health') {
    return (
      <main className="app-shell">
        <HealthTimeline
          pet={pet}
          reminders={reminders}
          growthRecords={growthRecords}
          onBack={() => setView('care')}
          onSaveGrowth={addGrowth}
          onDeleteGrowth={removeGrowth}
          onExportVetReport={exportVetPdf}
        />
        {nav}
      </main>
    )
  }
  if (view === 'memories') {
    return (
      <main className="app-shell">
        <MemoriesPage
          pet={pet}
          memories={memories}
          weatherContext={weatherContext.state}
          onBack={() => setView('care')}
          onSave={addMemory}
          onDelete={removeMemory}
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
              onBack={() => setView('care')}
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
          onBack={() => setView('care')}
          onExport={exportData}
          onExportVetReport={exportVetPdf}
          onImport={importData}
          notify={notify}
        />
        {toast && <div className="toast">{toast}</div>}
      </main>
    )
  }
  if (view === 'relax') {
    return (
      <main className="app-shell">
        <RelaxPage onBack={() => setView('care')} />
        {nav}
      </main>
    )
  }
  if (view === 'community') {
    return (
      <main className="app-shell">
        <CommunityHome onBack={() => setView('care')} />
        {nav}
      </main>
    )
  }
  if (view === 'senior') {
    return (
      <main className="app-shell">
        <SeniorCareView
          pet={pet}
          todayMedication={todayMedication}
          recordOccurrence={recordOccurrence}
          onBack={() => setView('care')}
        />
        {nav}
      </main>
    )
  }
  if (view === 'event') {
    return (
      <main className="app-shell">
        <EventCenterView
          pet={pet}
          onBack={() => setView('care')}
        />
        {nav}
      </main>
    )
  }
  if (view === 'visual-comparison') {
    return (
      <main className="app-shell">
        <VisualComparisonView
          pet={pet}
          onBack={() => setView('care')}
        />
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
        customHomeCover={customHomeCover}
        nextItem={nextItem}
        complete={complete}
        snooze={snooze}
        setView={setView}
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
        nav={nav}
        weatherContext={weatherContext}
      />
      {editorKind && pet && <ReminderEditor pets={pets} initialKind={editorKind} voices={voices} onClose={() => setEditorKind(null)} onSave={addReminder} />}
      {editingReminder && pet && <ReminderEditor pets={pets} initialKind={editingReminder.kind} voices={voices} editingReminder={editingReminder} onClose={() => setEditingReminder(null)} onSave={async (rem, voice) => { await addReminder(rem, voice); setEditingReminder(null); }} />}
      {openVetVisit && <VetVisitPanel reminder={openVetVisit} onClose={() => setOpenVetVisit(null)} onSave={saveVetVisit} />}
      {editingPet && <PetEditor pet={editingPet === 'new' ? undefined : editingPet} onClose={() => setEditingPet(null)} onSave={updatePet} onDelete={removePet} />}
      {toast && <div className="toast">{toast}</div>}
    </>
  )
}
