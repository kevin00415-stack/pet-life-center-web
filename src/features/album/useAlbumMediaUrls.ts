import { useEffect, useState } from 'react'
import type { AlbumMediaItem } from './album-media'

export function useAlbumMediaUrls(items: readonly AlbumMediaItem[]) {
  const [urls, setUrls] = useState<Record<string, string>>({})

  useEffect(() => {
    const next = Object.fromEntries(items.map((item) => [item.id, URL.createObjectURL(item.blob)]))
    setUrls(next)
    return () => Object.values(next).forEach((url) => URL.revokeObjectURL(url))
  }, [items])

  return urls
}
