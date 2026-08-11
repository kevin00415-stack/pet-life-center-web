import { useState, useEffect, useMemo } from 'react'
import type { Pet, CareReminder, VoiceClip, MemoryEntry, GrowthRecord } from '../domain'
import {
  loadPets,
  loadReminders,
  loadVoices,
  loadMemories,
  loadGrowthRecords,
  loadAllMedia,
} from '../device-store'
import type { MediaStorageItem } from '../device-store'
import { nextOccurrence, occurrencesOnDate, occurrenceStatus, medicationStockSummary } from '../domain'

export function usePets() {
  const [pets, setPets] = useState<Pet[]>([])
  const [reminders, setReminders] = useState<CareReminder[]>([])
  const [voices, setVoices] = useState<VoiceClip[]>([])
  const [memories, setMemories] = useState<MemoryEntry[]>([])
  const [growthRecords, setGrowthRecords] = useState<GrowthRecord[]>([])
  const [media, setMedia] = useState<MediaStorageItem[]>([])
  const [activePet, setActivePet] = useState('')
  const [storageError, setStorageError] = useState<unknown>(null)

  const refresh = async () => {
    try {
      const [petData, reminderData, voiceData, memoryData, growthData, mediaData] = await Promise.all([
        loadPets(),
        loadReminders(),
        loadVoices(),
        loadMemories(),
        loadGrowthRecords(),
        loadAllMedia(),
      ])
      setPets(petData)
      setReminders(reminderData)
      setVoices(voiceData)
      setMemories(memoryData)
      setGrowthRecords(growthData)
      setMedia(mediaData)
      setActivePet((current) => petData.some((item) => item.id === current) ? current : petData[0]?.id || '')
      setStorageError(null)
    } catch (error) {
      setStorageError(error)
      throw error
    }
  }

  useEffect(() => {
    void refresh().catch(() => undefined)
  }, [])

  const activeReminders = useMemo(
    () =>
      reminders
        .filter((reminder) => reminder.petId === activePet && reminder.enabled)
        .map((reminder) => ({ reminder, next: nextOccurrence(reminder) }))
        .filter((item) => item.next)
        .sort((a, b) => (a.next?.getTime() || 0) - (b.next?.getTime() || 0)),
    [reminders, activePet],
  )

  const nextItem = activeReminders[0]
  const todayKey = new Date().toDateString()
  const todayItems = activeReminders.filter(({ next }) => next?.toDateString() === todayKey).slice(0, 5)

  const pet = pets.find((item) => item.id === activePet)
  const todayMedication = useMemo(
    () =>
      reminders
        .filter((reminder) => reminder.petId === activePet && reminder.kind === 'medication')
        .flatMap((reminder) =>
          occurrencesOnDate(reminder, new Date()).map((occurrence) => ({
            reminder,
            occurrence,
            status: occurrenceStatus(reminder, occurrence),
          })),
        )
        .sort((a, b) => a.occurrence.getTime() - b.occurrence.getTime()),
    [reminders, activePet],
  )

  const medicationDone = todayMedication.filter(
    (item) => item.status === 'completed' || item.status === 'late',
  ).length
  const medicationMissed = todayMedication.filter((item) => item.status === 'missed')
  const medicationRate = todayMedication.length
    ? Math.round((medicationDone / todayMedication.length) * 100)
    : 0

  const stockItems = useMemo(
    () =>
      reminders
        .filter(
          (reminder) =>
            reminder.petId === activePet && reminder.kind === 'medication' && reminder.medicationStock,
        )
        .map((reminder) => ({ reminder, summary: medicationStockSummary(reminder)! }))
        .sort((a, b) => a.summary.remainingDays - b.summary.remainingDays),
    [reminders, activePet],
  )

  const vetVisits = useMemo(
    () =>
      reminders
        .filter((reminder) => reminder.petId === activePet && reminder.kind === 'vet')
        .sort((a, b) => `${b.startDate}T${b.time}`.localeCompare(`${a.startDate}T${a.time}`)),
    [reminders, activePet],
  )

  return {
    pets,
    setPets,
    reminders,
    setReminders,
    voices,
    setVoices,
    memories,
    setMemories,
    growthRecords,
    setGrowthRecords,
    media,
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
    stockItems,
    vetVisits,
    storageError,
    refresh,
  }
}
