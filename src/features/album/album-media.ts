import type { MemoryEntry, Pet } from '../../domain'
import type { MediaStorageItem } from '../../device-store'

export type AlbumMediaItem = {
  id: string
  petId: string
  type: 'photo' | 'video'
  blob: Blob
  mimeType: string
  name: string
  createdAt: number
  source:
    | { type: 'cover' }
    | { type: 'library'; storageId: string }
    | { type: 'memory'; memoryId: string; mediaId: string }
}
export function buildPetAlbumMedia(
  pet: Pet | undefined,
  memories: readonly MemoryEntry[],
  media: readonly MediaStorageItem[],
): AlbumMediaItem[] {
  if (!pet) return []

  const libraryItems = media
    .filter((item) => item.metadata.petId === pet.id && item.metadata.entityType === 'pet-album')
    .map<AlbumMediaItem>((item) => ({
      id: item.id,
      petId: pet.id,
      type: item.metadata.type,
      blob: item.blob,
      mimeType: item.metadata.mimeType,
      name: item.metadata.fileName,
      createdAt: item.metadata.createdAt,
      source: { type: 'library', storageId: item.id },
    }))

  const memoryItems = memories
    .filter((memory) => memory.petId === pet.id)
    .flatMap<AlbumMediaItem>((memory) => [
      ...memory.photos.map((photo) => ({
        id: `memory:${memory.id}:photo:${photo.id}`,
        petId: pet.id,
        type: 'photo' as const,
        blob: photo.blob,
        mimeType: photo.mimeType,
        name: photo.name,
        createdAt: memory.createdAt,
        source: { type: 'memory' as const, memoryId: memory.id, mediaId: photo.id },
      })),
      ...(memory.videos || []).map((video) => ({
        id: `memory:${memory.id}:video:${video.id}`,
        petId: pet.id,
        type: 'video' as const,
        blob: video.blob,
        mimeType: video.mimeType,
        name: video.name,
        createdAt: memory.createdAt,
        source: { type: 'memory' as const, memoryId: memory.id, mediaId: video.id },
      })),
    ])

  const storedItems = [...libraryItems, ...memoryItems]
    .sort((left, right) => right.createdAt - left.createdAt || left.id.localeCompare(right.id))
  const referencedCover = pet.coverMediaId
    ? storedItems.find((item) => item.id === pet.coverMediaId)
    : undefined

  if (referencedCover) {
    return [referencedCover, ...storedItems.filter((item) => item.id !== referencedCover.id)]
  }

  if (!pet.coverPhoto) return storedItems

  return [{
    id: `cover:${pet.id}`,
    petId: pet.id,
    type: 'photo',
    blob: pet.coverPhoto,
    mimeType: pet.coverMimeType || pet.coverPhoto.type || 'image/jpeg',
    name: `${pet.name}-cover`,
    createdAt: Number.MAX_SAFE_INTEGER,
    source: { type: 'cover' },
  }, ...storedItems]
}
