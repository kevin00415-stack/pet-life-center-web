import { useMemo, useRef, useState } from 'react'
import { ArrowLeft, Camera, CheckCircle, Plus, Trash } from '@phosphor-icons/react'
import type { MemoryEntry, Pet } from '../../domain'
import type { MediaStorageItem } from '../../device-store'
import { useTranslation } from '../../i18n/translations'
import { addPetAlbumFiles, deletePetAlbumItem, setPetAlbumCover } from './album-storage'
import { buildPetAlbumMedia, type AlbumMediaItem } from './album-media'
import { useAlbumMediaUrls } from './useAlbumMediaUrls'

type Props = {
  pet?: Pet
  memories: MemoryEntry[]
  media: MediaStorageItem[]
  onBack: () => void
  onChanged: () => Promise<void>
}

export function AlbumManagerView({ pet, memories, media, onBack, onChanged }: Props) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const baseItems = useMemo(() => buildPetAlbumMedia(pet, memories, media), [pet, memories, media])
  const coverId = pet?.coverMediaId || baseItems.find((item) => item.source.type === 'cover')?.id
  const items = useMemo(() => {
    const cover = coverId ? baseItems.find((item) => item.id === coverId) : undefined
    const rest = baseItems.filter((item) => item.id !== cover?.id).sort((left, right) => sort === 'newest' ? right.createdAt - left.createdAt : left.createdAt - right.createdAt)
    return cover ? [cover, ...rest] : rest
  }, [baseItems, coverId, sort])
  const urls = useAlbumMediaUrls(items)

  const chooseFiles = async (files: FileList | null) => {
    if (!pet || !files?.length) return
    setBusy(true); setError('')
    try {
      await addPetAlbumFiles(pet, Array.from(files))
      await onChanged()
    } catch {
      setError(t('albumUploadFailed'))
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const setCover = async (item: AlbumMediaItem) => {
    if (!pet || item.type !== 'photo') return
    setBusy(true); setError('')
    try { await setPetAlbumCover(pet, item); await onChanged() } catch { setError(t('loadFailed')) } finally { setBusy(false) }
  }

  const remove = async (item: AlbumMediaItem) => {
    if (!pet || !window.confirm(t('albumDeleteConfirm'))) return
    setBusy(true); setError('')
    try { await deletePetAlbumItem(pet, item, memories); await onChanged() } catch { setError(t('loadFailed')) } finally { setBusy(false) }
  }

  return <section className="album-manager" data-testid="album-manager">
    <header className="album-manager-header">
      <button type="button" aria-label={t('back')} onClick={onBack}><ArrowLeft size={21} /></button>
      <div><span className="eyebrow">GUARDIAN ALBUM</span><h1>{t('albumTitle')}</h1><p>{t('albumSubtitle')}</p></div>
    </header>
    <div className="album-manager-toolbar">
      <button type="button" className="album-add-media" onClick={() => inputRef.current?.click()} disabled={!pet || busy}><Plus size={19} />{t('albumAddMedia')}</button>
      <label>{t('albumSort')}<select value={sort} onChange={(event) => setSort(event.target.value as 'newest' | 'oldest')}><option value="newest">{t('albumNewest')}</option><option value="oldest">{t('albumOldest')}</option></select></label>
      <input ref={inputRef} className="visually-hidden" type="file" accept="image/*,video/*" multiple onChange={(event) => void chooseFiles(event.target.files)} data-testid="album-file-input" />
    </div>
    {error && <p className="field-error" role="alert">{error}</p>}
    {items.length ? <div className="album-manager-grid">{items.map((item) => <article key={item.id} data-media-id={item.id}>
      <button className="album-manager-preview" type="button" aria-label={item.name}>
        {item.type === 'photo' ? <img src={urls[item.id]} alt={item.name} /> : <video src={urls[item.id]} muted playsInline preload="metadata" aria-label={item.name} />}
        {item.id === coverId && <span className="album-cover-badge"><CheckCircle size={14} weight="fill" />{t('albumCover')}</span>}
      </button>
      <div className="album-manager-actions">
        {item.type === 'photo' && item.id !== coverId && <button type="button" onClick={() => void setCover(item)} disabled={busy}>{t('albumSetCover')}</button>}
        <button type="button" className="danger" aria-label={t('albumDeleteMedia')} onClick={() => void remove(item)} disabled={busy}><Trash size={16} /></button>
      </div>
    </article>)}</div> : <div className="album-manager-empty"><Camera size={34} /><b>{t('albumEmpty')}</b><p>{t('albumEmptyHelp')}</p></div>}
  </section>
}
