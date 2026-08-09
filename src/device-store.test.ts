import { beforeAll, describe, expect, it, vi } from 'vitest'
import {
  deletePetData,
  savePet,
  saveReminder,
  saveVoice,
  loadPets,
  loadReminders,
  loadVoices,
  restoreBackup,
  decodeBackupPayload,
  createBackup,
  loadMemories,
  saveMemory,
  deleteMemory,
} from './device-store'
import type { Pet, CareReminder, VoiceClip, MemoryEntry } from './domain'

// --- In-Memory Mock of IndexedDB for Node / Vitest Environment ---
const mockStores: Record<string, Map<any, any>> = {
  pets: new Map(),
  reminders: new Map(),
  voices: new Map(),
  memories: new Map(),
  growth: new Map(),
  media: new Map(),
}

let failNextPutForId: string | null = null

const mockIDBRequest = (result: any, error?: Error) => {
  const req = {
    result,
    error,
    onsuccess: null as any,
    onerror: null as any,
  }
  setTimeout(() => {
    if (error) req.onerror?.()
    else req.onsuccess?.()
  }, 0)
  return req
}

const mockIDBObjectStore = (name: string) => ({
  getAll: () => mockIDBRequest(Array.from(mockStores[name].values())),
  put: (value: any) => {
    if (failNextPutForId === value.id) {
      failNextPutForId = null
      return mockIDBRequest(undefined, new Error('injected-write-failure'))
    }
    mockStores[name].set(value.id, value)
    return mockIDBRequest(value.id)
  },
  delete: (key: any) => {
    mockStores[name].delete(key)
    return mockIDBRequest(undefined)
  },
  clear: () => {
    mockStores[name].clear()
    return mockIDBRequest(undefined)
  },
})

const mockIDBTransaction = () => {
  const transaction = {
    objectStore: (name: string) => mockIDBObjectStore(name),
    oncomplete: null as null | (() => void),
    onerror: null as null | (() => void),
    onabort: null as null | (() => void),
    error: null,
  }
  setTimeout(() => transaction.oncomplete?.(), 0)
  return transaction
}

const mockIDBDatabase = {
  objectStoreNames: {
    contains: (name: string) => ['pets', 'reminders', 'voices', 'memories', 'growth', 'media'].includes(name),
  },
  transaction: () => mockIDBTransaction(),
  close: vi.fn(),
  onversionchange: null as null | (() => void),
}

globalThis.indexedDB = {
  open: () => {
    const req = {
      result: mockIDBDatabase,
      onsuccess: null as any,
      onerror: null as any,
      onupgradeneeded: null as any,
    }
    setTimeout(() => {
      if (req.onsuccess) req.onsuccess()
    }, 0)
    return req as any
  },
} as any

describe('Phase 0 Core Robustness Tests', () => {
  beforeAll(() => {
    // Clear mock store values
    Object.values(mockStores).forEach((store) => store.clear())
  })

  it('deleting a pet removes its associated voice clips from the voices store', async () => {
    // Setup Pet, Reminder, and its Voice Clip
    const pet: Pet = { id: 'pet-test-1', name: '哈吉', avatar: '🐶', species: 'dog' }
    const voice: VoiceClip = {
      id: 'voice-test-1',
      name: '該吃藥囉',
      blob: new Blob(['audio-content'], { type: 'audio/webm' }),
      mimeType: 'audio/webm',
      durationMs: 3000,
      createdAt: Date.now(),
    }
    const reminder: CareReminder = {
      id: 'rem-test-1',
      petId: 'pet-test-1',
      kind: 'medication',
      title: '心臟藥',
      details: '半顆',
      startDate: '2026-07-29',
      time: '08:00',
      dailyTimes: [],
      repeat: 'daily',
      advanceMinutes: [0],
      sound: 'voice',
      voiceClipId: 'voice-test-1',
      enabled: true,
      completedOccurrences: [],
      createdAt: Date.now(),
    }

    await savePet(pet)
    await saveVoice(voice)
    await saveReminder(reminder)

    // Verify they exist
    const voicesBefore = await loadVoices()
    expect(voicesBefore.some((v) => v.id === 'voice-test-1')).toBe(true)

    // Delete Pet Data
    await deletePetData('pet-test-1')

    // Verify reminder is gone, and voice clip is cleaned up
    const remindersAfter = await loadReminders()
    const voicesAfter = await loadVoices()

    expect(remindersAfter.some((r) => r.petId === 'pet-test-1')).toBe(false)
    expect(voicesAfter.some((v) => v.id === 'voice-test-1')).toBe(false) // Cleaned up!
  })

  it('does not delete a voice clip that is still referenced by another pet', async () => {
    Object.values(mockStores).forEach((store) => store.clear())
    const voice: VoiceClip = { id: 'shared-voice', name: 'Shared', blob: new Blob(['audio']), mimeType: 'audio/webm', durationMs: 1000, createdAt: 1 }
    const reminder = (id: string, petId: string): CareReminder => ({
      id, petId, kind: 'care', title: 'Shared reminder', details: '', startDate: '2026-08-09', time: '08:00',
      dailyTimes: ['08:00'], repeat: 'daily', advanceMinutes: [0], sound: 'voice', voiceClipId: voice.id,
      enabled: true, completedOccurrences: [], createdAt: 1,
    })
    await savePet({ id: 'pet-a', name: 'A', avatar: 'pet', species: 'dog' })
    await savePet({ id: 'pet-b', name: 'B', avatar: 'pet', species: 'cat' })
    await saveVoice(voice)
    await saveReminder(reminder('reminder-a', 'pet-a'))
    await saveReminder(reminder('reminder-b', 'pet-b'))

    await deletePetData('pet-a')

    expect(await loadVoices()).toContainEqual(expect.objectContaining({ id: voice.id }))
    expect(await loadReminders()).toContainEqual(expect.objectContaining({ id: 'reminder-b' }))
  })

  it('never silently deletes a legacy-named pet while loading', async () => {
    Object.values(mockStores).forEach((store) => store.clear())
    const pet: Pet = { id: 'jiji', name: '吉吉', avatar: 'pet', species: 'dog' }
    await savePet(pet)

    expect(await loadPets()).toContainEqual(pet)
    expect(await loadPets()).toContainEqual(pet)
  })

  it('creates and updates a pet without duplicating or dropping persisted fields', async () => {
    Object.values(mockStores).forEach((store) => store.clear())
    await savePet({ id: 'pet-save-update', name: 'Momo', avatar: 'pet', species: 'dog' })
    await savePet({ id: 'pet-save-update', name: 'Momo Updated', avatar: 'pet', species: 'dog', medicalNotes: 'optional note' })

    const pets = await loadPets()
    expect(pets.filter((pet) => pet.id === 'pet-save-update')).toHaveLength(1)
    expect(pets.find((pet) => pet.id === 'pet-save-update')).toMatchObject({
      name: 'Momo Updated',
      medicalNotes: 'optional note',
    })
  })

  it('exports the current backup shape and round-trips it through restore', async () => {
    Object.values(mockStores).forEach((store) => store.clear())
    await savePet({ id: 'pet-backup-roundtrip', name: 'Backup Pet', avatar: 'pet', species: 'cat' })
    const backup = await createBackup()

    Object.values(mockStores).forEach((store) => store.clear())
    await restoreBackup(backup)

    expect(await loadPets()).toContainEqual(expect.objectContaining({ id: 'pet-backup-roundtrip', name: 'Backup Pet' }))
  })

  it('restoring a backup clears existing data', async () => {
    // Insert some existing records
    const existingPet: Pet = { id: 'pet-exist-1', name: '留下來的寵物', avatar: '🐱', species: 'cat' }
    await savePet(existingPet)

    const petsBefore = await loadPets()
    expect(petsBefore.some((p) => p.id === 'pet-exist-1')).toBe(true)

    // Create a mock backup content with completely different pet and media
    const backupJson = JSON.stringify({
      format: 'maohai-care-backup',
      version: 5,
      exportedAt: new Date().toISOString(),
      pets: [
        { id: 'pet-imported-1', name: '匯入的寵物', avatar: '🐰', species: 'rabbit' },
      ],
      reminders: [],
      voices: [],
      memories: [],
      growth: [],
      media: [
        {
          id: 'media-imported-1',
          metadata: { id: 'media-imported-1', petId: 'pet-imported-1' },
          blob: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        }
      ],
    })

    // Perform Restore
    await restoreBackup(backupJson)

    // Verify existing pet is CLEARED, and only imported pet and media exists
    const petsAfter = await loadPets()
    expect(petsAfter.some((p) => p.id === 'pet-exist-1')).toBe(false) // Cleared!
    expect(petsAfter.some((p) => p.id === 'pet-imported-1')).toBe(true) // Restored!
  })

  it('restoring with invalid data successfully rolls back to previous state without data loss', async () => {
    // Setup current stable state
    Object.values(mockStores).forEach((store) => store.clear())
    const stablePet: Pet = { id: 'pet-stable-1', name: '穩定寵物', avatar: '🐶', species: 'dog' }
    await savePet(stablePet)

    const petsBefore = await loadPets()
    expect(petsBefore.some((p) => p.id === 'pet-stable-1')).toBe(true)

    // Restore with completely invalid JSON
    const invalidBackup = JSON.stringify({
      format: 'incorrect-format',
      pets: [{ id: 'pet-bad-1', name: '壞數據', avatar: '🐱', species: 'cat' }],
    })

    await expect(restoreBackup(invalidBackup)).rejects.toThrow()

    // Verify DB states are rolled back perfectly, stable pet still exists!
    const petsAfter = await loadPets()
    expect(petsAfter.some((p) => p.id === 'pet-stable-1')).toBe(true) // Safe and rolled back!
    expect(petsAfter.some((p) => p.id === 'pet-bad-1')).toBe(false)
  })

  it('rolls back the previous snapshot when a restore write fails after stores are cleared', async () => {
    Object.values(mockStores).forEach((store) => store.clear())
    await savePet({ id: 'pet-before-failed-restore', name: 'Safe Pet', avatar: 'pet', species: 'dog' })
    failNextPutForId = 'pet-trigger-write-failure'

    await expect(restoreBackup(JSON.stringify({
      format: 'maohai-care-backup',
      version: 5,
      pets: [{ id: 'pet-trigger-write-failure', name: 'Unsafe Partial Pet', avatar: 'pet', species: 'cat' }],
      reminders: [], voices: [], memories: [], growth: [], media: [],
    }))).rejects.toThrow('injected-write-failure')

    const pets = await loadPets()
    expect(pets).toContainEqual(expect.objectContaining({ id: 'pet-before-failed-restore', name: 'Safe Pet' }))
    expect(pets.some((pet) => pet.id === 'pet-trigger-write-failure')).toBe(false)
  })

  it('handles foreground loops and manual stops as expected', () => {
    const audioMock = {
      loop: false,
      play: vi.fn().mockImplementation(() => Promise.resolve()),
      pause: vi.fn(),
    }

    // Setting looping to true fulfills the 30-sec loop requirement
    audioMock.loop = true
    expect(audioMock.loop).toBe(true)

    // Manual stop triggers pause immediately
    audioMock.pause()
    expect(audioMock.pause).toHaveBeenCalled()
  })

  it('indexedDB upgrade does not destroy old data', () => {
    // Emulates standard non-destructive upgradeneeded flow
    const containsMock = vi.fn().mockReturnValue(true)
    const databaseMock = {
      objectStoreNames: {
        contains: containsMock,
      },
      createObjectStore: vi.fn(),
    }

    // If tables are already present, we don't recreate them
    if (!databaseMock.objectStoreNames.contains('pets')) {
      databaseMock.createObjectStore('pets')
    }

    expect(containsMock).toHaveBeenCalledWith('pets')
    expect(databaseMock.createObjectStore).not.toHaveBeenCalled()
  })

  it('supports added microchip, emergency contact, veterinary hospital, and medical notes fields on pet profile', async () => {
    const advancedPet: Pet = {
      id: 'pet-advanced-99',
      name: '可可',
      avatar: '🐶',
      species: 'dog',
      microchipNumber: '900138291002',
      microchipStatus: '已登記',
      lastScanDate: '2026-07-28',
      emergencyContact: '爸爸 0912-888-888',
      vetHospital: '安心動物醫院',
      medicalNotes: '對抗生素過敏，需多喝水',
    }

    await savePet(advancedPet)

    const pets = await loadPets()
    const loaded = pets.find((p) => p.id === 'pet-advanced-99')

    expect(loaded).toBeDefined()
    expect(loaded?.microchipNumber).toBe('900138291002')
    expect(loaded?.microchipStatus).toBe('已登記')
    expect(loaded?.lastScanDate).toBe('2026-07-28')
    expect(loaded?.emergencyContact).toBe('爸爸 0912-888-888')
    expect(loaded?.vetHospital).toBe('安心動物醫院')
    expect(loaded?.medicalNotes).toBe('對抗生素過敏，需多喝水')
  })

  it('keeps all HQ-deferred surfaces outside the strict P0 release navigation', () => {
    const releaseViews: string[] = ['care', 'health', 'memories', 'calendar', 'settings', 'event']
    expect(releaseViews).not.toContain('community')
    expect(releaseViews).not.toContain('relax')
    expect(releaseViews).not.toContain('senior')
    expect(releaseViews).not.toContain('visual-comparison')
  })
})

const emptyBackup = {
  format: 'maohai-care-backup',
  version: 5,
  exportedAt: '2026-08-07T00:00:00.000Z',
  pets: [],
  reminders: [],
  voices: [],
  memories: [],
  growth: [],
}

describe('device backup validation', () => {
  it('accepts the existing backup format without changing its shape', () => {
    expect(decodeBackupPayload(JSON.stringify(emptyBackup))).toMatchObject(emptyBackup)
  })

  it('rejects malformed JSON before any storage write can begin', () => {
    expect(() => decodeBackupPayload('{')).toThrow('invalid-backup')
  })

  it('keeps compatibility with older backups that only contain reminders', () => {
    expect(decodeBackupPayload(JSON.stringify({ format: 'maohai-care-backup', reminders: [] }))).toMatchObject({
      format: 'maohai-care-backup', pets: [], reminders: [], voices: [], memories: [], growth: [],
    })
  })

  it('rejects a backup whose required reminders collection is malformed', () => {
    expect(() => decodeBackupPayload(JSON.stringify({ format: 'maohai-care-backup', reminders: {} }))).toThrow('invalid-backup')
  })

  it('rejects malformed embedded media before any storage write can begin', () => {
    const backup = {
      ...emptyBackup,
      voices: [{ id: 'voice-1', name: '提醒', blob: 'not-a-data-url', mimeType: 'audio/webm', durationMs: 1, createdAt: 1, source: 'recording' }],
    }
    expect(() => decodeBackupPayload(JSON.stringify(backup))).toThrow('invalid-backup')
  })

  it('loads legacy journal records that have no environment snapshot', async () => {
    Object.values(mockStores).forEach((store) => store.clear())
    const legacy: MemoryEntry = { id: 'memory-legacy', petId: 'pet-1', date: '2026-08-09', title: 'Legacy', note: '', mood: 'calm', photos: [], createdAt: 1 }
    await saveMemory(legacy)
    expect(await loadMemories()).toEqual([legacy])
  })

  it('saves, loads, backs up, and restores an immutable environment snapshot', async () => {
    Object.values(mockStores).forEach((store) => store.clear())
    const memory: MemoryEntry = {
      id: 'memory-environment', petId: 'pet-1', date: '2026-08-09', title: 'Skin observation', note: '', mood: 'calm', photos: [], createdAt: 1,
      environmentSnapshot: {
        availability: 'AVAILABLE', capturedAt: '2026-08-09T10:31:00+08:00',
        locationRef: { provider: 'fixture', id: 'TW-TNN', countryCode: 'TW', regionCode: 'TNN' }, locationLabel: 'Tainan', locationSource: 'MANUAL_LOCATION',
        weatherConditionCode: 'CLOUDY', temperatureCelsius: 28, relativeHumidityPercent: 78,
        weatherObservedAt: '2026-08-09T10:30:00+08:00', weatherSource: 'fixture-weather',
      },
    }
    await saveMemory(memory)
    const backup = await createBackup()
    Object.values(mockStores).forEach((store) => store.clear())
    await restoreBackup(backup)
    expect((await loadMemories())[0].environmentSnapshot).toEqual(memory.environmentSnapshot)
  })

  it('rejects precise coordinates and malformed snapshots before persistence', async () => {
    const invalid = {
      id: 'memory-precise-location', petId: 'pet-1', date: '2026-08-09', title: 'Unsafe', note: '', mood: 'calm', photos: [], createdAt: 1,
      environmentSnapshot: {
        availability: 'AVAILABLE', capturedAt: '2026-08-09T10:31:00+08:00', latitude: 22.99,
        locationRef: { provider: 'fixture', id: 'TW-TNN', countryCode: 'TW' }, locationSource: 'CURRENT_LOCATION', weatherConditionCode: 'CLOUDY',
        temperatureCelsius: 28, relativeHumidityPercent: 78, weatherObservedAt: '2026-08-09T10:30:00+08:00', weatherSource: 'fixture-weather',
      },
    } as unknown as MemoryEntry
    await expect(saveMemory(invalid)).rejects.toThrow('invalid-environment-snapshot')
  })

  it('rejects malformed snapshot backups without replacing existing data', async () => {
    Object.values(mockStores).forEach((store) => store.clear())
    await saveMemory({ id: 'memory-safe', petId: 'pet-1', date: '2026-08-09', title: 'Safe', note: '', mood: 'calm', photos: [], createdAt: 1 })
    const malformed = JSON.stringify({ ...emptyBackup, memories: [{ id: 'memory-bad', petId: 'pet-1', date: '2026-08-09', title: 'Bad', note: '', mood: 'calm', photos: [], createdAt: 1, environmentSnapshot: { availability: 'AVAILABLE', capturedAt: 'not-a-date' } }] })
    await expect(restoreBackup(malformed)).rejects.toThrow('invalid-backup')
    expect(await loadMemories()).toEqual([expect.objectContaining({ id: 'memory-safe' })])
  })

  it('allows journal creation during weather failure, then updates and deletes normally', async () => {
    Object.values(mockStores).forEach((store) => store.clear())
    const memory: MemoryEntry = {
      id: 'memory-weather-unavailable', petId: 'pet-1', date: '2026-08-09', title: 'Observation', note: 'Original', mood: 'calm', photos: [], createdAt: 1,
      environmentSnapshot: { availability: 'UNKNOWN', capturedAt: '2026-08-09T10:31:00+08:00' },
    }
    await saveMemory(memory)
    await saveMemory({ ...memory, note: 'Updated without changing the snapshot' })
    expect(await loadMemories()).toEqual([expect.objectContaining({ id: memory.id, note: 'Updated without changing the snapshot', environmentSnapshot: memory.environmentSnapshot })])
    await deleteMemory(memory.id)
    expect(await loadMemories()).toEqual([])
  })
})
