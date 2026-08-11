import { describe, expect, test } from 'vitest'
import type { MemoryEntry, Pet } from '../../domain'
import type { MediaStorageItem } from '../../device-store'
import { buildPetAlbumMedia } from './album-media'

const pet: Pet = { id: 'pet-1', name: 'Momo', avatar: '🐶', species: 'dog' }
const photoBlob = new Blob(['photo'], { type: 'image/jpeg' })
const videoBlob = new Blob(['video'], { type: 'video/mp4' })

const library: MediaStorageItem = {
  id: 'library-photo',
  metadata: { id: 'library-photo', petId: pet.id, createdAt: 20, type: 'photo', mimeType: photoBlob.type, fileName: 'library.jpg', fileSize: photoBlob.size, source: 'gallery', context: 'album', entityType: 'pet-album', entityId: pet.id },
  blob: photoBlob,
}
const memory: MemoryEntry = { id: 'memory-1', petId: pet.id, date: '2026-08-11', title: 'Walk', note: '', mood: 'happy', photos: [{ id: 'memory-photo', blob: photoBlob, mimeType: photoBlob.type, name: 'walk.jpg' }], videos: [{ id: 'memory-video', blob: videoBlob, mimeType: videoBlob.type, name: 'walk.mp4', size: videoBlob.size }], createdAt: 10 }

describe('Guardian pet album adapter', () => {
  test('uses the existing cover first, then shared media and Life Journal media', () => {
    const result = buildPetAlbumMedia({ ...pet, coverPhoto: photoBlob }, [memory], [library])
    expect(result.map((item) => item.source.type)).toEqual(['cover', 'library', 'memory', 'memory'])
    expect(result.map((item) => item.type)).toEqual(['photo', 'photo', 'photo', 'video'])
  })

  test('uses a referenced gallery photo as cover without duplicating it', () => {
    const result = buildPetAlbumMedia({ ...pet, coverPhoto: photoBlob, coverMediaId: library.id }, [memory], [library])
    expect(result[0].id).toBe(library.id)
    expect(result.filter((item) => item.id === library.id)).toHaveLength(1)
  })

  test('never exposes another pet media or non-album shared media', () => {
    const hidden = { ...library, id: 'event-photo', metadata: { ...library.metadata, id: 'event-photo', entityType: 'abnormal-event' } }
    const other = { ...library, id: 'other-photo', metadata: { ...library.metadata, id: 'other-photo', petId: 'pet-2' } }
    expect(buildPetAlbumMedia(pet, [], [hidden, other])).toEqual([])
  })
})
