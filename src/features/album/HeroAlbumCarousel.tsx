import { useEffect, useRef, useState } from 'react'
import { CaretLeft, CaretRight, X } from '@phosphor-icons/react'
import { useTranslation } from '../../i18n/translations'
import type { AlbumMediaItem } from './album-media'
import { useAlbumMediaUrls } from './useAlbumMediaUrls'

export function HeroAlbumCarousel({ items, petName }: { items: readonly AlbumMediaItem[]; petName: string }) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)
  const [previewOpen, setPreviewOpen] = useState(false)
  const pointerStart = useRef<number | null>(null)
  const suppressClick = useRef(false)
  const urls = useAlbumMediaUrls(items)
  const current = items[index]

  useEffect(() => {
    setIndex((currentIndex) => Math.min(currentIndex, Math.max(0, items.length - 1)))
  }, [items.length])

  useEffect(() => {
    if (!previewOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [previewOpen])

  const move = (direction: -1 | 1) => {
    if (items.length < 2) return
    setIndex((currentIndex) => (currentIndex + direction + items.length) % items.length)
  }

  const finishSwipe = (clientX: number) => {
    if (pointerStart.current === null) return
    const delta = clientX - pointerStart.current
    pointerStart.current = null
    if (Math.abs(delta) < 44) return
    suppressClick.current = true
    move(delta < 0 ? 1 : -1)
  }

  return <>
    <button
      className={`album-hero-media ${current ? '' : 'is-empty'}`}
      type="button"
      aria-label={current ? t('albumOpenFullscreen') : t('albumEmpty')}
      disabled={!current}
      onPointerDown={(event) => { pointerStart.current = event.clientX; suppressClick.current = false }}
      onPointerUp={(event) => finishSwipe(event.clientX)}
      onPointerCancel={() => { pointerStart.current = null }}
      onClick={() => {
        if (suppressClick.current) { suppressClick.current = false; return }
        if (current) setPreviewOpen(true)
      }}
      data-testid="hero-album-media"
    >
      {current && urls[current.id]
        ? current.type === 'photo'
          ? <img className="album-hero-image" src={urls[current.id]} alt={`${petName} · ${current.name}`} draggable={false} />
          : <video className="album-hero-image" src={urls[current.id]} muted playsInline preload="metadata" aria-label={current.name} />
        : <span className="album-hero-empty-copy">{t('albumEmpty')}</span>}
    </button>
    {items.length > 1 && <>
      <button className="album-pet-arrow previous" type="button" aria-label={t('albumPreviousMedia')} onClick={() => move(-1)} data-testid="hero-album-previous"><CaretLeft size={21} /></button>
      <button className="album-pet-arrow next" type="button" aria-label={t('albumNextMedia')} onClick={() => move(1)} data-testid="hero-album-next"><CaretRight size={21} /></button>
    </>}
    <span className="album-carousel-count" aria-live="polite" data-testid="hero-album-indicator">{items.length ? `${index + 1} / ${items.length}` : '0 / 0'}</span>
    {previewOpen && current && urls[current.id] && <div className="album-preview-backdrop" role="presentation" onClick={() => setPreviewOpen(false)}>
      <section className="album-preview-dialog" role="dialog" aria-modal="true" aria-label={t('albumOpenFullscreen')} onClick={(event) => event.stopPropagation()}>
        <button className="album-preview-close" type="button" aria-label={t('albumClosePreview')} onClick={() => setPreviewOpen(false)}><X size={24} /></button>
        {current.type === 'photo'
          ? <img src={urls[current.id]} alt={`${petName} · ${current.name}`} />
          : <video src={urls[current.id]} controls autoPlay playsInline aria-label={current.name} />}
        {items.length > 1 && <div className="album-preview-navigation">
          <button type="button" aria-label={t('albumPreviousMedia')} onClick={() => move(-1)}><CaretLeft size={24} /></button>
          <span>{index + 1} / {items.length}</span>
          <button type="button" aria-label={t('albumNextMedia')} onClick={() => move(1)}><CaretRight size={24} /></button>
        </div>}
      </section>
    </div>}
  </>
}
