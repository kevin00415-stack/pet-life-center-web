import type { CareReminder, EnvironmentSnapshot, GrowthRecord, MemoryEntry, Pet, VoiceClip, WeatherConditionCode } from './domain'

const DB_NAME = 'maohai-local-care'
const DB_VERSION = 5
const BACKUP_VERSION = 6
const STORE_NAMES = ['pets', 'reminders', 'voices', 'memories', 'growth', 'media'] as const
type StoreName = typeof STORE_NAMES[number]
const ABNORMAL_EVENT_STORAGE_PREFIX = 'maohai-abnormal-events-'

export interface BackupAbnormalEvent {
  id: string
  petId: string
  category: 'seizure' | 'vomiting' | 'diarrhea' | 'injury' | 'walking' | 'breathing' | 'appetite' | 'other'
  notes: string
  hasPhoto: boolean
  hasVideo: boolean
  timestamp: number
  mediaIds?: string[]
}

const ABNORMAL_EVENT_CATEGORIES = new Set<BackupAbnormalEvent['category']>([
  'seizure', 'vomiting', 'diarrhea', 'injury', 'walking', 'breathing', 'appetite', 'other',
])

function storageError(error?: DOMException | null) {
  return error || new Error('device-storage-error')
}

export interface MediaStorageItem {
  id: string
  metadata: {
    id: string
    petId: string
    createdAt: number
    type: 'photo' | 'video'
    mimeType: string
    fileName: string
    fileSize: number
    duration?: number
    thumbnailId?: string
    source: 'camera' | 'gallery' | 'file'
    context: string
    entityType: string
    entityId: string
    tags?: string[]
  }
  blob: Blob
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) {
      reject(new Error('device-storage-unavailable'))
      return
    }
    let blocked = false
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = (event) => {
      const database = request.result
      const oldVersion = event.oldVersion

      // Creation helper for all previous version stores
      const ensureV1Stores = () => {
        if (!database.objectStoreNames.contains('pets')) database.createObjectStore('pets', { keyPath: 'id' })
        if (!database.objectStoreNames.contains('reminders')) database.createObjectStore('reminders', { keyPath: 'id' })
        if (!database.objectStoreNames.contains('voices')) database.createObjectStore('voices', { keyPath: 'id' })
        if (!database.objectStoreNames.contains('memories')) database.createObjectStore('memories', { keyPath: 'id' })
        if (!database.objectStoreNames.contains('growth')) database.createObjectStore('growth', { keyPath: 'id' })
      }

      if (oldVersion < 1) {
        ensureV1Stores()
      }

      if (oldVersion >= 1 && oldVersion < 4) {
        ensureV1Stores()
      }

      // v5 Upgrade: Create 'media' object store for binary Blobs and metadata
      if (oldVersion < 5) {
        ensureV1Stores()
        if (!database.objectStoreNames.contains('media')) {
          database.createObjectStore('media', { keyPath: 'id' })
        }
      }
    }
    request.onsuccess = () => {
      const database = request.result
      if (blocked) {
        database.close()
        return
      }
      database.onversionchange = () => database.close()
      resolve(database)
    }
    request.onerror = () => reject(storageError(request.error))
    request.onblocked = () => {
      blocked = true
      reject(new Error('device-storage-blocked'))
    }
  })
}

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(storageError(request.error))
  })
}

function transactionDone(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(storageError(transaction.error))
    transaction.onabort = () => reject(storageError(transaction.error))
  })
}

async function getAll<T>(storeName: StoreName): Promise<T[]> {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(storeName, 'readonly')
    const [result] = await Promise.all([
      requestResult(transaction.objectStore(storeName).getAll()) as Promise<T[]>,
      transactionDone(transaction),
    ])
    return result
  } finally {
    database.close()
  }
}

async function put<T>(storeName: StoreName, value: T) {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(storeName, 'readwrite')
    await Promise.all([
      requestResult(transaction.objectStore(storeName).put(value)),
      transactionDone(transaction),
    ])
  } finally {
    database.close()
  }
}

async function remove(storeName: StoreName, key: string) {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(storeName, 'readwrite')
    await Promise.all([
      requestResult(transaction.objectStore(storeName).delete(key)),
      transactionDone(transaction),
    ])
  } finally {
    database.close()
  }
}

export async function loadPets() {
  return getAll<Pet>('pets')
}
export const savePet = (pet: Pet) => put('pets', pet)
export async function deletePetData(petId: string) {
  const [reminders, memories, growth, media] = await Promise.all([
    loadReminders(),
    loadMemories(),
    loadGrowthRecords(),
    loadAllMedia(),
  ])
  const petReminders = reminders.filter((item) => item.petId === petId)
  const voicesUsedByOtherPets = new Set(
    reminders.filter((item) => item.petId !== petId).map((item) => item.voiceClipId).filter((id): id is string => !!id),
  )
  const voiceIds = [...new Set(
    petReminders.map((item) => item.voiceClipId).filter((id): id is string => !!id && !voicesUsedByOtherPets.has(id)),
  )]
  const petMedia = media.filter((item) => item.metadata.petId === petId)

  const database = await openDatabase()
  try {
    const transaction = database.transaction([...STORE_NAMES], 'readwrite')
    const requests = [
      requestResult(transaction.objectStore('pets').delete(petId)),
      ...petReminders.map((item) => requestResult(transaction.objectStore('reminders').delete(item.id))),
      ...memories.filter((item) => item.petId === petId).map((item) => requestResult(transaction.objectStore('memories').delete(item.id))),
      ...growth.filter((item) => item.petId === petId).map((item) => requestResult(transaction.objectStore('growth').delete(item.id))),
      ...voiceIds.map((id) => requestResult(transaction.objectStore('voices').delete(id))),
      ...petMedia.map((item) => requestResult(transaction.objectStore('media').delete(item.id))),
    ]
    await Promise.all([...requests, transactionDone(transaction)])
  } finally {
    database.close()
  }

  // Clean up pet-specific local storage logs to prevent orphaned data leaks
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(`maohai-senior-care-${petId}`)
      localStorage.removeItem(`maohai-visual-comparisons-${petId}`)
      localStorage.removeItem(`maohai-abnormal-events-${petId}`)
    }
  } catch (e) {
    console.error('Failed to clean up localStorage on pet deletion', e)
  }
}
export const loadReminders = () => getAll<CareReminder>('reminders')
export const saveReminder = (reminder: CareReminder) => put('reminders', reminder)
export const deleteReminder = (id: string) => remove('reminders', id)
export const loadVoices = () => getAll<VoiceClip>('voices')
export const saveVoice = (voice: VoiceClip) => put('voices', voice)
const WEATHER_CONDITION_CODES = new Set<WeatherConditionCode>(['CLEAR', 'PARTLY_CLOUDY', 'CLOUDY', 'OVERCAST', 'FOG', 'DRIZZLE', 'RAIN', 'HEAVY_RAIN', 'THUNDERSTORM', 'SNOW', 'SLEET', 'WINDY', 'UNKNOWN'])

export function isValidEnvironmentSnapshot(value: unknown): value is EnvironmentSnapshot {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const snapshot = value as Record<string, unknown>
  if ('latitude' in snapshot || 'longitude' in snapshot || 'coordinates' in snapshot) return false
  if ((snapshot.availability !== 'AVAILABLE' && snapshot.availability !== 'UNKNOWN') || typeof snapshot.capturedAt !== 'string' || Number.isNaN(Date.parse(snapshot.capturedAt))) return false
  if (snapshot.availability === 'UNKNOWN') return true
  if (!snapshot.locationRef || typeof snapshot.locationRef !== 'object' || Array.isArray(snapshot.locationRef)) return false
  const ref = snapshot.locationRef as Record<string, unknown>
  if ('latitude' in ref || 'longitude' in ref || typeof ref.provider !== 'string' || typeof ref.id !== 'string' || typeof ref.countryCode !== 'string') return false
  if (snapshot.locationSource !== 'CURRENT_LOCATION' && snapshot.locationSource !== 'MANUAL_LOCATION') return false
  if (typeof snapshot.weatherConditionCode !== 'string' || !WEATHER_CONDITION_CODES.has(snapshot.weatherConditionCode as WeatherConditionCode)) return false
  if (snapshot.temperatureCelsius !== null && (typeof snapshot.temperatureCelsius !== 'number' || !Number.isFinite(snapshot.temperatureCelsius))) return false
  if (snapshot.relativeHumidityPercent !== null && (typeof snapshot.relativeHumidityPercent !== 'number' || !Number.isFinite(snapshot.relativeHumidityPercent) || snapshot.relativeHumidityPercent < 0 || snapshot.relativeHumidityPercent > 100)) return false
  return typeof snapshot.weatherObservedAt === 'string' && !Number.isNaN(Date.parse(snapshot.weatherObservedAt)) && typeof snapshot.weatherSource === 'string'
}

export const loadMemories = async () => (await getAll<MemoryEntry>('memories')).map((memory) => (
  memory.environmentSnapshot === undefined || isValidEnvironmentSnapshot(memory.environmentSnapshot)
    ? memory
    : { ...memory, environmentSnapshot: undefined }
))
export const saveMemory = (memory: MemoryEntry) => {
  if (memory.environmentSnapshot !== undefined && !isValidEnvironmentSnapshot(memory.environmentSnapshot)) return Promise.reject(new Error('invalid-environment-snapshot'))
  return put('memories', memory)
}
export const deleteMemory = (id: string) => remove('memories', id)
export const loadGrowthRecords = () => getAll<GrowthRecord>('growth')
export const saveGrowthRecord = (record: GrowthRecord) => put('growth', record)
export const deleteGrowthRecord = (id: string) => remove('growth', id)

// Shared Media Store Actions
export const loadAllMedia = () => getAll<MediaStorageItem>('media')
export const saveMediaItem = (item: MediaStorageItem) => put('media', item)
export const deleteMediaItem = (id: string) => remove('media', id)

function isBackupAbnormalEvent(value: unknown, petId: string): value is BackupAbnormalEvent {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const event = value as Record<string, unknown>
  return typeof event.id === 'string' && event.id.length > 0 &&
    event.petId === petId &&
    typeof event.category === 'string' && ABNORMAL_EVENT_CATEGORIES.has(event.category as BackupAbnormalEvent['category']) &&
    typeof event.notes === 'string' &&
    typeof event.hasPhoto === 'boolean' &&
    typeof event.hasVideo === 'boolean' &&
    typeof event.timestamp === 'number' && Number.isFinite(event.timestamp) &&
    (event.mediaIds === undefined || (Array.isArray(event.mediaIds) && event.mediaIds.every((id) => typeof id === 'string')))
}

function readAbnormalEventsForPets(pets: Pet[]) {
  if (typeof localStorage === 'undefined') throw new Error('device-storage-unavailable')
  const result: Record<string, BackupAbnormalEvent[]> = {}
  for (const pet of pets) {
    const raw = localStorage.getItem(`${ABNORMAL_EVENT_STORAGE_PREFIX}${pet.id}`)
    if (raw === null) {
      result[pet.id] = []
      continue
    }
    let events: unknown
    try {
      events = JSON.parse(raw)
    } catch {
      throw new Error('invalid-active-user-data')
    }
    if (!Array.isArray(events) || !events.every((event) => isBackupAbnormalEvent(event, pet.id))) {
      throw new Error('invalid-active-user-data')
    }
    result[pet.id] = events
  }
  return result
}

function abnormalEventStorageSnapshot() {
  if (typeof localStorage === 'undefined') throw new Error('device-storage-unavailable')
  const snapshot: Record<string, string> = {}
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)
    if (key?.startsWith(ABNORMAL_EVENT_STORAGE_PREFIX)) {
      const value = localStorage.getItem(key)
      if (value !== null) snapshot[key] = value
    }
  }
  return snapshot
}

function replaceAbnormalEventStorage(eventsByPet: Record<string, BackupAbnormalEvent[]>) {
  const existingKeys = Object.keys(abnormalEventStorageSnapshot())
  existingKeys.forEach((key) => localStorage.removeItem(key))
  Object.entries(eventsByPet).forEach(([petId, events]) => {
    if (events.length > 0) localStorage.setItem(`${ABNORMAL_EVENT_STORAGE_PREFIX}${petId}`, JSON.stringify(events))
  })
}

function restoreAbnormalEventStorageSnapshot(snapshot: Record<string, string>) {
  const existingKeys = Object.keys(abnormalEventStorageSnapshot())
  existingKeys.forEach((key) => localStorage.removeItem(key))
  Object.entries(snapshot).forEach(([key, value]) => localStorage.setItem(key, value))
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function dataUrlToBlob(dataUrl: string) {
  const match = /^data:([^;,]+);base64,([A-Za-z0-9+/]*={0,2})$/.exec(dataUrl)
  if (!match) throw new Error('invalid-backup')
  try {
    return new Blob([Uint8Array.from(atob(match[2]), (character) => character.charCodeAt(0))], { type: match[1] })
  } catch {
    throw new Error('invalid-backup')
  }
}

export async function createBackup() {
  const [pets, reminders, voices, memories, growth, media] = await Promise.all([
    loadPets(),
    loadReminders(),
    loadVoices(),
    loadMemories(),
    loadGrowthRecords(),
    loadAllMedia(),
  ])
  return JSON.stringify({
    format: 'maohai-care-backup',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    pets: await Promise.all(pets.map(async (pet) => ({
      ...pet,
      avatarPhoto: pet.avatarPhoto ? await blobToDataUrl(pet.avatarPhoto) : undefined,
      coverPhoto: pet.coverPhoto ? await blobToDataUrl(pet.coverPhoto) : undefined,
    }))),
    reminders,
    voices: await Promise.all(voices.map(async (voice) => ({ ...voice, blob: await blobToDataUrl(voice.blob) }))),
    memories: await Promise.all(memories.map(async (memory) => ({
      ...memory,
      photos: await Promise.all(memory.photos.map(async (photo) => ({ ...photo, blob: await blobToDataUrl(photo.blob) }))),
      videos: await Promise.all((memory.videos || []).map(async (video) => ({ ...video, blob: await blobToDataUrl(video.blob) }))),
    }))),
    growth,
    media: await Promise.all(media.map(async (item) => ({
      id: item.id,
      metadata: item.metadata,
      blob: await blobToDataUrl(item.blob),
    }))),
    abnormalEvents: readAbnormalEventsForPets(pets),
  }, null, 2)
}

async function clearAllStores() {
  const database = await openDatabase()
  try {
    const transaction = database.transaction([...STORE_NAMES], 'readwrite')
    await Promise.all([
      ...STORE_NAMES.map((store) => requestResult(transaction.objectStore(store).clear())),
      transactionDone(transaction),
    ])
  } finally {
    database.close()
  }
}

async function snapshotDatabase() {
  const [pets, reminders, voices, memories, growth, media] = await Promise.all([
    getAll<Pet>('pets'),
    getAll<CareReminder>('reminders'),
    getAll<VoiceClip>('voices'),
    getAll<MemoryEntry>('memories'),
    getAll<GrowthRecord>('growth'),
    getAll<MediaStorageItem>('media'),
  ])
  return { pets, reminders, voices, memories, growth, media }
}

async function restoreFromSnapshot(snapshot: {
  pets: Pet[]
  reminders: CareReminder[]
  voices: VoiceClip[]
  memories: MemoryEntry[]
  growth: GrowthRecord[]
  media: MediaStorageItem[]
}) {
  await clearAllStores()
  const database = await openDatabase()
  try {
    const transaction = database.transaction([...STORE_NAMES], 'readwrite')
    await Promise.all([
      ...snapshot.pets.map((item) => requestResult(transaction.objectStore('pets').put(item))),
      ...snapshot.reminders.map((item) => requestResult(transaction.objectStore('reminders').put(item))),
      ...snapshot.voices.map((item) => requestResult(transaction.objectStore('voices').put(item))),
      ...snapshot.memories.map((item) => requestResult(transaction.objectStore('memories').put(item))),
      ...snapshot.growth.map((item) => requestResult(transaction.objectStore('growth').put(item))),
      ...snapshot.media.map((item) => requestResult(transaction.objectStore('media').put(item))),
      transactionDone(transaction),
    ])
  } finally {
    database.close()
  }
}

type RestoredBackup = {
  format: 'maohai-care-backup'
  version?: number
  exportedAt?: string
  pets: Pet[]
  reminders: CareReminder[]
  voices: VoiceClip[]
  memories: MemoryEntry[]
  growth: GrowthRecord[]
  media: MediaStorageItem[]
  abnormalEvents?: Record<string, BackupAbnormalEvent[]>
}

export function decodeBackupPayload(text: string): RestoredBackup {
  type SerializedPhoto = Omit<MemoryEntry['photos'][number], 'blob'> & { blob: string }
  type SerializedVideo = { id: string; blob: string; mimeType: string; name: string; size: number }
  let data: {
    format: string
    version?: number
    exportedAt?: string
    pets?: Array<Omit<Pet, 'avatarPhoto' | 'coverPhoto'> & { avatarPhoto?: string; coverPhoto?: string }>
    reminders: CareReminder[]
    voices?: Array<Omit<VoiceClip, 'blob'> & { blob: string }>
    memories?: Array<Omit<MemoryEntry, 'photos' | 'videos'> & { photos: SerializedPhoto[]; videos?: SerializedVideo[] }>
    growth?: GrowthRecord[]
    media?: Array<{ id: string; metadata: MediaStorageItem['metadata']; blob: string }>
    abnormalEvents?: Record<string, unknown>
  }
  try {
    data = JSON.parse(text) as typeof data
  } catch {
    throw new Error('invalid-backup')
  }
  if (
    data?.format !== 'maohai-care-backup' ||
    !Array.isArray(data.reminders) ||
    (data.pets !== undefined && !Array.isArray(data.pets)) ||
    (data.voices !== undefined && !Array.isArray(data.voices)) ||
    (data.memories !== undefined && !Array.isArray(data.memories)) ||
    (data.growth !== undefined && !Array.isArray(data.growth)) ||
    (data.media !== undefined && !Array.isArray(data.media)) ||
    (data.version !== undefined && (!Number.isInteger(data.version) || data.version < 1 || data.version > BACKUP_VERSION)) ||
    (data.version === BACKUP_VERSION && (
      !Array.isArray(data.pets) || !Array.isArray(data.voices) || !Array.isArray(data.memories) ||
      !Array.isArray(data.growth) || !Array.isArray(data.media) || data.abnormalEvents === undefined
    )) ||
    (data.abnormalEvents !== undefined && (!data.abnormalEvents || typeof data.abnormalEvents !== 'object' || Array.isArray(data.abnormalEvents)))
  ) throw new Error('invalid-backup')

  if (data.version === BACKUP_VERSION) {
    const petIds = (data.pets || []).map((pet) => pet.id)
    const uniquePetIds = new Set(petIds)
    const abnormalEventPetIds = Object.keys(data.abnormalEvents || {})
    if (
      petIds.some((petId) => typeof petId !== 'string' || petId.length === 0) ||
      uniquePetIds.size !== petIds.length ||
      abnormalEventPetIds.length !== uniquePetIds.size ||
      abnormalEventPetIds.some((petId) => !uniquePetIds.has(petId))
    ) throw new Error('invalid-backup')
  }

  try {
    return {
      format: 'maohai-care-backup',
      version: data.version,
      exportedAt: data.exportedAt,
      pets: (data.pets || []).map((pet) => ({
        ...pet,
        avatarPhoto: pet.avatarPhoto ? dataUrlToBlob(pet.avatarPhoto) : undefined,
        coverPhoto: pet.coverPhoto ? dataUrlToBlob(pet.coverPhoto) : undefined,
      })),
      reminders: data.reminders,
      voices: (data.voices || []).map((voice) => ({ ...voice, blob: dataUrlToBlob(voice.blob) })),
      memories: (data.memories || []).map((memory) => {
        if (!Array.isArray(memory.photos) || (memory.videos !== undefined && !Array.isArray(memory.videos))) throw new Error('invalid-backup')
        if (memory.environmentSnapshot !== undefined && !isValidEnvironmentSnapshot(memory.environmentSnapshot)) throw new Error('invalid-backup')
        return {
          ...memory,
          photos: memory.photos.map((photo) => ({ ...photo, blob: dataUrlToBlob(photo.blob) })),
          videos: (memory.videos || []).map((video) => ({ ...video, blob: dataUrlToBlob(video.blob) })),
        }
      }),
      growth: data.growth || [],
      media: (data.media || []).map((item) => ({ ...item, blob: dataUrlToBlob(item.blob) })),
      abnormalEvents: data.abnormalEvents === undefined ? undefined : Object.fromEntries(
        Object.entries(data.abnormalEvents).map(([petId, events]) => {
          if (!Array.isArray(events) || !events.every((event) => isBackupAbnormalEvent(event, petId))) throw new Error('invalid-backup')
          return [petId, events]
        }),
      ),
    }
  } catch {
    throw new Error('invalid-backup')
  }
}

export async function restoreBackup(text: string) {
  const data = decodeBackupPayload(text)

  const snapshot = await snapshotDatabase()
  const abnormalEventsSnapshot = data.abnormalEvents === undefined ? undefined : abnormalEventStorageSnapshot()

  try {
    await clearAllStores()

    const database = await openDatabase()
    try {
      const transaction = database.transaction([...STORE_NAMES], 'readwrite')
      await Promise.all([
        ...data.pets.map((item) => requestResult(transaction.objectStore('pets').put(item))),
        ...data.reminders.map((item) => requestResult(transaction.objectStore('reminders').put(item))),
        ...data.voices.map((item) => requestResult(transaction.objectStore('voices').put(item))),
        ...data.memories.map((item) => requestResult(transaction.objectStore('memories').put(item))),
        ...data.growth.map((item) => requestResult(transaction.objectStore('growth').put(item))),
        ...data.media.map((item) => requestResult(transaction.objectStore('media').put(item))),
        transactionDone(transaction),
      ])
    } finally {
      database.close()
    }
    if (data.abnormalEvents !== undefined) replaceAbnormalEventStorage(data.abnormalEvents)
  } catch (error) {
    await restoreFromSnapshot(snapshot)
    if (abnormalEventsSnapshot !== undefined) restoreAbnormalEventStorageSnapshot(abnormalEventsSnapshot)
    throw error
  }
}
