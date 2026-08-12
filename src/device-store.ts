import type { CareReminder, EnvironmentSnapshot, GrowthRecord, MemoryEntry, Pet, VoiceClip, WeatherConditionCode } from './domain'
import { IndexedDbMessageStorage } from './features/messages/storage/IndexedDbMessageStorage'
import type { Conversation, Message, MessagesBackup, StoredMediaAsset } from './features/messages/models/messages'

const DB_NAME = 'maohai-local-care'
const DB_VERSION = 5
const BACKUP_VERSION = 7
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

type SerializedMessagesBackup = Omit<MessagesBackup, 'media'> & {
  media: Array<{ reference: StoredMediaAsset['reference']; blob: string }>
}

const MESSAGE_TYPES = new Set(['text', 'image', 'video', 'file'])
const MESSAGE_STATUSES = new Set(['pending', 'sent', 'delivered', 'read', 'failed'])
const MEDIA_TRANSFER_STATUSES = new Set(['local', 'uploading', 'uploaded', 'failed'])

function isOptionalFiniteNumber(value: unknown) {
  return value === undefined || (typeof value === 'number' && Number.isFinite(value))
}

function decodeMessagesBackup(value: unknown): MessagesBackup {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid-backup')
  const backup = value as Record<string, unknown>
  if (
    backup.format !== 'guardian-messages-backup' || backup.version !== 1 ||
    typeof backup.exportedAt !== 'string' || Number.isNaN(Date.parse(backup.exportedAt)) ||
    !Array.isArray(backup.conversations) || !Array.isArray(backup.messages) || !Array.isArray(backup.media)
  ) throw new Error('invalid-backup')

  const conversations = backup.conversations as Array<Record<string, unknown>>
  const messages = backup.messages as Array<Record<string, unknown>>
  const media = backup.media as Array<Record<string, unknown>>
  const conversationIds = new Set<string>()
  const messageIds = new Set<string>()
  const mediaIds = new Set<string>()

  for (const conversation of conversations) {
    if (
      !conversation || typeof conversation !== 'object' ||
      typeof conversation.id !== 'string' || !conversation.id || conversationIds.has(conversation.id) ||
      !Array.isArray(conversation.participantIds) || conversation.participantIds.length < 2 || conversation.participantIds.some((id) => typeof id !== 'string' || !id) ||
      typeof conversation.displayName !== 'string' || !conversation.displayName || typeof conversation.avatarLabel !== 'string' ||
      typeof conversation.createdAt !== 'number' || !Number.isFinite(conversation.createdAt) ||
      typeof conversation.updatedAt !== 'number' || !Number.isFinite(conversation.updatedAt) ||
      typeof conversation.unreadCount !== 'number' || !Number.isInteger(conversation.unreadCount) || conversation.unreadCount < 0 ||
      typeof conversation.muted !== 'boolean' || typeof conversation.pinned !== 'boolean' ||
      (conversation.contactStatus !== undefined && typeof conversation.contactStatus !== 'string') ||
      (conversation.lastMessageId !== undefined && typeof conversation.lastMessageId !== 'string') ||
      (conversation.remoteState !== undefined && conversation.remoteState !== 'local' && conversation.remoteState !== 'synced') ||
      !isOptionalFiniteNumber(conversation.deletedAt)
    ) throw new Error('invalid-backup')
    conversationIds.add(conversation.id)
  }

  for (const message of messages) {
    const remoteAttachment = message.remoteAttachment as Record<string, unknown> | undefined
    if (
      !message || typeof message !== 'object' ||
      typeof message.id !== 'string' || !message.id || messageIds.has(message.id) ||
      typeof message.conversationId !== 'string' || !conversationIds.has(message.conversationId) ||
      typeof message.senderId !== 'string' || !message.senderId ||
      typeof message.type !== 'string' || !MESSAGE_TYPES.has(message.type) ||
      typeof message.createdAt !== 'number' || !Number.isFinite(message.createdAt) ||
      typeof message.status !== 'string' || !MESSAGE_STATUSES.has(message.status) ||
      (message.text !== undefined && typeof message.text !== 'string') ||
      (message.clientMessageId !== undefined && typeof message.clientMessageId !== 'string') ||
      (message.originalLanguage !== undefined && typeof message.originalLanguage !== 'string') ||
      (message.mediaRefId !== undefined && typeof message.mediaRefId !== 'string') ||
      !isOptionalFiniteNumber(message.sentAt) || !isOptionalFiniteNumber(message.deliveredAt) ||
      !isOptionalFiniteNumber(message.readAt) || !isOptionalFiniteNumber(message.deletedAt) || !isOptionalFiniteNumber(message.serverCreatedAt) ||
      (remoteAttachment !== undefined && (
        !remoteAttachment || typeof remoteAttachment !== 'object' || Array.isArray(remoteAttachment) ||
        typeof remoteAttachment.id !== 'string' ||
        remoteAttachment.conversationId !== message.conversationId ||
        remoteAttachment.kind !== message.type ||
        typeof remoteAttachment.fileName !== 'string' || !remoteAttachment.fileName ||
        typeof remoteAttachment.mimeType !== 'string' || !remoteAttachment.mimeType ||
        typeof remoteAttachment.size !== 'number' || !Number.isFinite(remoteAttachment.size) || remoteAttachment.size < 0 ||
        typeof remoteAttachment.transferStatus !== 'string' || !MEDIA_TRANSFER_STATUSES.has(remoteAttachment.transferStatus) ||
        typeof remoteAttachment.createdAt !== 'number' || !Number.isFinite(remoteAttachment.createdAt) ||
        (remoteAttachment.remoteUrl !== undefined && typeof remoteAttachment.remoteUrl !== 'string')
      )) ||
      (message.type === 'text'
        ? typeof message.text !== 'string' || !message.text
        : (!message.mediaRefId && message.remoteAttachment === undefined))
    ) throw new Error('invalid-backup')
    messageIds.add(message.id)
  }

  const restoredMedia: StoredMediaAsset[] = media.map((item) => {
    if (!item || typeof item !== 'object' || !item.reference || typeof item.reference !== 'object' || Array.isArray(item.reference) || typeof item.blob !== 'string') throw new Error('invalid-backup')
    const reference = item.reference as Record<string, unknown>
    if (
      typeof reference.id !== 'string' || !reference.id || mediaIds.has(reference.id) ||
      typeof reference.conversationId !== 'string' || !conversationIds.has(reference.conversationId) ||
      typeof reference.kind !== 'string' || reference.kind === 'text' || !MESSAGE_TYPES.has(reference.kind) ||
      typeof reference.fileName !== 'string' || !reference.fileName || typeof reference.mimeType !== 'string' || !reference.mimeType ||
      typeof reference.size !== 'number' || !Number.isFinite(reference.size) || reference.size < 0 ||
      typeof reference.transferStatus !== 'string' || !MEDIA_TRANSFER_STATUSES.has(reference.transferStatus) ||
      typeof reference.createdAt !== 'number' || !Number.isFinite(reference.createdAt) ||
      (reference.remoteUrl !== undefined && typeof reference.remoteUrl !== 'string')
    ) throw new Error('invalid-backup')
    mediaIds.add(reference.id)
    const blob = dataUrlToBlob(item.blob)
    if (blob.type !== reference.mimeType || blob.size !== reference.size) throw new Error('invalid-backup')
    return { reference: reference as StoredMediaAsset['reference'], blob }
  })

  for (const message of messages) {
    if (message.mediaRefId !== undefined && !mediaIds.has(message.mediaRefId as string)) throw new Error('invalid-backup')
  }
  for (const conversation of conversations) {
    if (conversation.lastMessageId !== undefined && !messageIds.has(conversation.lastMessageId as string)) throw new Error('invalid-backup')
  }

  return {
    format: 'guardian-messages-backup', version: 1, exportedAt: backup.exportedAt as string,
    conversations: conversations as Conversation[], messages: messages as Message[], media: restoredMedia,
  }
}

export async function createBackup() {
  const [pets, reminders, voices, memories, growth, media, messages] = await Promise.all([
    loadPets(),
    loadReminders(),
    loadVoices(),
    loadMemories(),
    loadGrowthRecords(),
    loadAllMedia(),
    new IndexedDbMessageStorage().exportBackup(),
  ])
  const serializedMessages: SerializedMessagesBackup = {
    ...messages,
    media: await Promise.all(messages.media.map(async (item) => ({ reference: item.reference, blob: await blobToDataUrl(item.blob) }))),
  }
  decodeMessagesBackup(serializedMessages)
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
    messages: serializedMessages,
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
  messages?: MessagesBackup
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
    messages?: unknown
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
    (data.version !== undefined && data.version >= 6 && (
      !Array.isArray(data.pets) || !Array.isArray(data.voices) || !Array.isArray(data.memories) ||
      !Array.isArray(data.growth) || !Array.isArray(data.media) || data.abnormalEvents === undefined
    )) ||
    (data.version === BACKUP_VERSION && data.messages === undefined) ||
    (data.abnormalEvents !== undefined && (!data.abnormalEvents || typeof data.abnormalEvents !== 'object' || Array.isArray(data.abnormalEvents)))
  ) throw new Error('invalid-backup')

  if (data.version !== undefined && data.version >= 6) {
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
      messages: data.messages === undefined ? undefined : decodeMessagesBackup(data.messages),
    }
  } catch {
    throw new Error('invalid-backup')
  }
}

export async function restoreBackup(text: string) {
  const data = decodeBackupPayload(text)

  const snapshot = await snapshotDatabase()
  const abnormalEventsSnapshot = data.abnormalEvents === undefined ? undefined : abnormalEventStorageSnapshot()
  const messageStorage = new IndexedDbMessageStorage()
  const messagesSnapshot = data.messages === undefined ? undefined : await messageStorage.exportBackup()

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
    if (data.messages !== undefined) await messageStorage.restoreBackup(data.messages)
    if (data.abnormalEvents !== undefined) replaceAbnormalEventStorage(data.abnormalEvents)
  } catch (error) {
    await restoreFromSnapshot(snapshot)
    if (messagesSnapshot !== undefined) await messageStorage.restoreBackup(messagesSnapshot)
    if (abnormalEventsSnapshot !== undefined) restoreAbnormalEventStorageSnapshot(abnormalEventsSnapshot)
    throw error
  }
}
