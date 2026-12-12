import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { SearchRecord } from './search-contract'
import type { LiveLocale } from './routes'
import { MAP_BASEMAP, MAX_MAP_MARKERS, TAIWAN_BOUNDS, TAIWAN_VIEW } from './map-config'
import 'leaflet/dist/leaflet.css'
import './search-map.css'

export type Coordinates = { lat: number; lng: number }
/** A record is plottable only with a finite, in-Taiwan coordinate. Missing coordinates are never guessed or geocoded here. */
export function plottable<T extends Pick<SearchRecord, 'gps'>>(row: T): row is T & { gps: Coordinates } {
  const g = row.gps
  return !!g && Number.isFinite(g.lat) && Number.isFinite(g.lng) && g.lat >= TAIWAN_BOUNDS.south && g.lat <= TAIWAN_BOUNDS.north && g.lng >= TAIWAN_BOUNDS.west && g.lng <= TAIWAN_BOUNDS.east
}
export const mapCopy = {
  'zh-TW': { title: '地圖', expand: '全螢幕展開', collapse: '返回清單', coverage: (n: number, t: number) => `${n} / ${t} 筆有座標`,
    none: '此次結果的資料來源未提供座標，地圖暫無標記；請使用下方清單與導覽連結。', noBasemap: '底圖尚未啟用（待授權與成本確認），目前僅顯示標記位置。',
    showOnMap: '在地圖上顯示', capped: (n: number) => `僅標示前 ${n} 筆。`, label: '互動地圖', selected: '已選取', hint: '點選標記可在清單中查看詳細資料。' },
  'en-US': { title: 'Map', expand: 'Full screen', collapse: 'Back to list', coverage: (n: number, t: number) => `${n} of ${t} results have coordinates`,
    none: 'This source does not provide coordinates for these results, so the map has no markers. Use the list and directions links below.', noBasemap: 'Basemap not enabled yet (licence and cost under review); only marker positions are shown.',
    showOnMap: 'Show on map', capped: (n: number) => `Only the first ${n} are marked.`, label: 'Interactive map', selected: 'Selected', hint: 'Select a marker to see its details in the list.' },
} as const

export function SearchMap({ records, selectedId, onSelect, locale, expanded, onExpandedChange, renderSelected }: {
  records: readonly SearchRecord[]; selectedId: string | null; onSelect: (id: string | null) => void; locale: LiveLocale
  expanded: boolean; onExpandedChange: (value: boolean) => void; renderSelected?: (row: SearchRecord) => ReactNode
}) {
  const c = mapCopy[locale]
  const marked = records.filter(plottable)
  const shown = marked.slice(0, MAX_MAP_MARKERS)
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<{ map: import('leaflet').Map; layer: import('leaflet').LayerGroup; L: typeof import('leaflet'); markers: Map<string, import('leaflet').Marker> } | null>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const [ready, setReady] = useState(false)
  const selected = selectedId ? records.find(r => r.id === selectedId) : undefined
  const key = shown.map(r => r.id).join('|')

  // Create the map once, only when there is something to plot (Leaflet is loaded lazily; the home page never pays for it).
  useEffect(() => {
    if (!shown.length || !host.current || engine.current) return
    let cancelled = false
    void import('leaflet').then(L => {
      if (cancelled || !host.current) return
      const map = L.map(host.current, { zoomControl: true, attributionControl: !!MAP_BASEMAP, worldCopyJump: false }).setView([TAIWAN_VIEW.lat, TAIWAN_VIEW.lng], TAIWAN_VIEW.zoom)
      if (MAP_BASEMAP) L.tileLayer(MAP_BASEMAP.tileUrl, { attribution: MAP_BASEMAP.attribution, maxZoom: MAP_BASEMAP.maxZoom }).addTo(map)
      engine.current = { map, layer: L.layerGroup().addTo(map), L, markers: new Map() }
      setReady(true)
    })
    return () => { cancelled = true }
  }, [shown.length > 0])
  useEffect(() => () => { engine.current?.map.remove(); engine.current = null }, [])

  // Markers follow the result set; the view fits them.
  useEffect(() => {
    const e = engine.current
    if (!e || !ready) return
    e.layer.clearLayers(); e.markers.clear()
    for (const row of shown) {
      const marker = e.L.marker([row.gps.lat, row.gps.lng], { icon: e.L.divIcon({ className: '', html: '<span class="sc-pin"></span>', iconSize: [30, 30], iconAnchor: [15, 30] }), title: row.name[locale], keyboard: true, alt: row.name[locale] })
      marker.on('click', () => onSelect(row.id)).addTo(e.layer); e.markers.set(row.id, marker)
    }
    if (shown.length) e.map.fitBounds(e.L.latLngBounds(shown.map(r => [r.gps.lat, r.gps.lng] as [number, number])), { padding: [36, 36], maxZoom: 15 })
  }, [key, ready, locale])

  // Selection highlight + pan.
  useEffect(() => {
    const e = engine.current
    if (!e || !ready) return
    e.markers.forEach((m, id) => m.getElement()?.querySelector('.sc-pin')?.classList.toggle('is-selected', id === selectedId))
    const row = shown.find(r => r.id === selectedId)
    if (row) e.map.panTo([row.gps.lat, row.gps.lng], { animate: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches })
  }, [selectedId, ready, key])

  // Full screen: Esc closes, page scroll locked, map re-measured. Search state (query, selection, list) is untouched.
  useEffect(() => {
    const e = engine.current
    if (e && ready) setTimeout(() => e.map.invalidateSize(), 0)
    if (!expanded) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { onExpandedChange(false); toggle.current?.focus() } }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = previous }
  }, [expanded, ready])

  return <section className={`sc-map${expanded ? ' sc-map--expanded' : ''}`} aria-label={c.label} {...(expanded ? { role: 'dialog', 'aria-modal': true } : {})}>
    <div className="sc-map-head">
      <h2>{c.title}</h2>
      <span className="sc-map-meta" role="status">{c.coverage(marked.length, records.length)}</span>
      <button ref={toggle} type="button" className="sc-map-toggle" aria-pressed={expanded} onClick={() => onExpandedChange(!expanded)}>{expanded ? c.collapse : c.expand}</button>
    </div>
    {shown.length ? <div ref={host} className="sc-map-canvas" aria-label={c.hint}/> : <p className="sc-map-empty">{c.none}</p>}
    {shown.length > 0 && !MAP_BASEMAP && <p className="sc-map-note">{c.noBasemap}</p>}
    {marked.length > shown.length && <p className="sc-map-note">{c.capped(MAX_MAP_MARKERS)}</p>}
    {selected && renderSelected && <div className="sc-map-selected" data-selected-id={selected.id}>{renderSelected(selected)}</div>}
  </section>
}
