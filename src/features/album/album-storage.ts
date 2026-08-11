import type { MemoryEntry, Pet } from '../../domain'
import { deleteMediaItem, saveMediaItem, saveMemory, savePet } from '../../device-store'
import { prepareLocalPhoto } from '../../local-photo'
import { sharedMediaService } from '../../services/SharedMediaService'
import type { AlbumMediaItem } from './album-media'

export async function addPetAlbumFiles(pet: Pet, files: readonly File[]) {
  for (const file of files) {
    const validation = sharedMediaService.validateMedia(file)
    if (!validation.valid) throw new Error(validation.error || 'invalid-album-media')
    const type = file.type.startsWith('video/') ? 'video' : 'photo'
    const blob = type === 'photo' ? await prepareLocalPhoto(file) : file
    const metadata = sharedMediaService.createMetadata({
      petId: pet.id,
      type,
      mimeType: blob.type || file.type,
      fileName: file.name,
      fileSize: blob.size,
      source: 'gallery',
      context: 'album',
      entityType: 'pet-album',
      entityId: pet.id,
    })
    await saveMediaItem({ id: metadata.id, metadata, blob })
  }
}

export async function setPetAlbumCover(pet: Pet, item: AlbumMediaItem) {
  if (item.type !== 'photo') throw new Error('video-cannot-be-cover')
  await savePet({
    ...pet,
    coverPhoto: item.blob,
    coverMimeType: item.mimeType,
    coverPosition: undefined,
    coverMediaId: item.id,
  })
}

export async function deletePetAlbumItem(
  pet: Pet,
  item: AlbumMediaItem,
  memories: readonly MemoryEntry[],
) {
  const clearsCover = item.source.type === 'cover' || pet.coverMediaId === item.id
  if (clearsCover) {
    await savePet({
      ...pet,
      coverPhoto: undefined,
      coverMimeType: undefined,
      coverPosition: undefined,
      coverMediaId: undefined,
    })
  }

  if (item.source.type === 'library') {
    await deleteMediaItem(item.source.storageId)
    return
  }

  if (item.source.type === 'memory') {
    const source = item.source
    const memory = memories.find((entry) => entry.id === source.memoryId)
    if (!memory) return
    await saveMemory({
      ...memory,
      photos: memory.photos.filter((photo) => photo.id !== source.mediaId),
      videos: (memory.videos || []).filter((video) => video.id !== source.mediaId),
    })
  }
}
