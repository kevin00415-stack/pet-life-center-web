import { areaView } from './map-area'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { SearchRecord } from './search-contract'
import type { LiveLocale } from './routes'
import { GPS_SOURCES } from './search-contract'
import { resolveMaplibreFactory } from './maplibre-factory'
import { basemapFor, TILE_ERROR_LIMIT, MAX_MAP_MARKERS, TAIWAN_BOUNDS, TAIWAN_VIEW, USER_LOCATION_ZOOM } from './map-config'
import 'leaflet/dist/leaflet.css'
import 'maplibre-gl/dist/maplibre-gl.css'
// Bundled worker file: without an explicit URL the bundler does not emit the worker and the vector basemap never starts.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import './search-map.css'

export type Coordinates = { lat: number; lng: number }
/** A record is plottable only with a finite, in-Taiwan coordinate. Missing coordinates are never guessed or geocoded here. */
export function plottable<T extends Pick<SearchRecord, 'gps' | 'gpsSource'>>(row: T): row is T & { gps: Coordinates } {
  const g = row.gps
  return !!g && !!row.gpsSource && (GPS_SOURCES as readonly string[]).includes(row.gpsSource) && Number.isFinite(g.lat) && Number.isFinite(g.lng) && g.lat >= TAIWAN_BOUNDS.south && g.lat <= TAIWAN_BOUNDS.north && g.lng >= TAIWAN_BOUNDS.west && g.lng <= TAIWAN_BOUNDS.east
}
/** Markers to draw: the first MAX_MAP_MARKERS plottable rows, plus the selected row if it lies beyond the cap (it replaces the
 *  last unselected marker, so the total never exceeds the cap and "show on map" always works for a plottable row). */
export function markerRows<T extends Pick<SearchRecord, 'id' | 'gps' | 'gpsSource'>>(records: readonly T[], selectedId: string | null, max = MAX_MAP_MARKERS): (T & { gps: Coordinates })[] {
  const marked = records.filter(plottable), base = marked.slice(0, max)
  const sel = selectedId ? marked.find(r => r.id === selectedId) : undefined
  return sel && !base.some(r => r.id === sel.id) ? [...base.slice(0, Math.max(0, max - 1)), sel] : base
}
/** Identity of a marker set: ids AND coordinates, so a same-id record whose position changed rebuilds its marker. */
export const markerKey = (rows: readonly { id: string; gps: Coordinates }[]) => rows.map(r => `${r.id}@${r.gps.lat},${r.gps.lng}`).join('|')
export const mapCopy = {
  'zh-TW': { title: '地圖', expand: '全螢幕展開', collapse: '返回清單', coverage: (n: number, t: number) => `${n} / ${t} 筆有座標`,
    tilesFailed: '底圖無法載入，仍可搜尋並查看清單。',
    none: '此次結果的資料來源未提供座標，地圖暫無標記；請使用下方清單與導覽連結。', noBasemap: '底圖尚未啟用（待授權與成本確認），目前僅顯示標記位置。',
    locate: '顯示我的位置', locating: '定位中…', locateDenied: '無法取得位置，請在瀏覽器允許定位後再試；地圖與清單仍可使用。', youAreHere: '您的位置', showOnMap: '在地圖上顯示', capped: (n: number) => `僅標示前 ${n} 筆。`, label: '互動地圖', selected: '已選取', hint: '點選標記可在清單中查看詳細資料。' },
  'en-US': { title: 'Map', expand: 'Full screen', collapse: 'Back to list', coverage: (n: number, t: number) => `${n} of ${t} results have coordinates`,
    tilesFailed: 'Map unavailable. Search still works.',
    none: 'This source does not provide coordinates for these results, so the map has no markers. Use the list and directions links below.', noBasemap: 'Basemap not enabled yet (licence and cost under review); only marker positions are shown.',
    locate: 'My location', locating: 'Locating…', locateDenied: 'Location unavailable. Allow location access in your browser and try again; the map and list still work.', youAreHere: 'Your location', showOnMap: 'Show on map', capped: (n: number) => `Only the first ${n} are marked.`, label: 'Interactive map', selected: 'Selected', hint: 'Select a marker to see its details in the list.' },
} as const

export function SearchMap({ records, selectedId, onSelect, locale, expanded, onExpandedChange, renderSelected, toolbarExtra, city = '', district = '', countryCode = 'TW' }: {
  city?: string; district?: string
  toolbarExtra?: ReactNode
  countryCode?: string
  records: readonly SearchRecord[]; selectedId: string | null; onSelect: (id: string | null) => void; locale: LiveLocale
  expanded: boolean; onExpandedChange: (value: boolean) => void; renderSelected?: (row: SearchRecord) => ReactNode
}) {
  const c = mapCopy[locale]
  const marked = records.filter(plottable)
  const shown = markerRows(records, selectedId)
  const baseKey = markerKey(marked.slice(0, MAX_MAP_MARKERS))
  const fitted = useRef('')
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<{ map: import('leaflet').Map; layer: import('leaflet').LayerGroup; L: typeof import('leaflet'); markers: Map<string, import('leaflet').Marker> } | null>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const userDot = useRef<import('leaflet').CircleMarker | null>(null)
  // Automatic move to the user (permission already granted) only on an empty map; with results the view must show them. A tap on the button always moves.
  const area = countryCode === 'TW' ? areaView(city,district) : null
  const areaKey = city+'|'+district
  const locationEpoch = useRef(0)
  const hasMarkers = useRef(false); hasMarkers.current = shown.length > 0 || !!area
  const [ready, setReady] = useState(false)
  const basemap = basemapFor(countryCode)
  const [tilesFailed, setTilesFailed] = useState(false)
  const [locate, setLocate] = useState<'idle' | 'busy' | 'denied'>('idle')
  const selected = selectedId ? records.find(r => r.id === selectedId) : undefined
  const key = markerKey(shown)

  // Map lifecycle: one Leaflet map per "has something to plot" run. When the data empties (canvas unmounts) or the component
  // unmounts, the map and its markers are destroyed and the engine reference cleared; new data builds a fresh map on the new canvas.
  useEffect(() => {
    if (!host.current) return
    let cancelled = false
    let created: NonNullable<typeof engine.current> | null = null
    void import('leaflet').then(L => {
      if (cancelled || !host.current) return
      const map = L.map(host.current, { zoomControl: true, attributionControl: true, worldCopyJump: false }).setView([TAIWAN_VIEW.lat, TAIWAN_VIEW.lng], TAIWAN_VIEW.zoom)
      map.attributionControl.setPrefix(false)
      if (basemap.kind === 'vector') {
        // Vector basemap (OpenFreeMap) through MapLibre. Any load/WebGL failure drops the basemap; markers, list and navigation links stay.
        void (async () => {
          try {
            const ml = await import('maplibre-gl'); ml.setWorkerUrl(workerUrl); await import('@maplibre/maplibre-gl-leaflet')
            if (cancelled) return
            const factory = resolveMaplibreFactory(L)
            if (!factory) throw new Error('maplibre-gl-leaflet factory not found')
            const layer = factory({ style: basemap.styleUrl, attribution: basemap.attribution }).addTo(map)
            let errors = 0
            const gl = layer.getMaplibreMap()
            gl.on('data', () => { errors = 0 })
            // V135-R2: a style that never loads (HTTP error, blocked host) is a basemap failure at once; only tile errors after a good style are counted.
            let styleLoaded = false
            gl.on('data', () => { styleLoaded = true })
            gl.on('error', () => { if (!styleLoaded || ++errors >= TILE_ERROR_LIMIT) { map.removeLayer(layer); setTilesFailed(true) } })
          } catch { if (!cancelled) setTilesFailed(true) }
        })()
      } else {
        // Failure fallback: after TILE_ERROR_LIMIT consecutive tile errors drop the basemap; markers, list and navigation links stay.
        let errors = 0
        const tiles = L.tileLayer(basemap.tileUrl, { attribution: basemap.attribution, maxZoom: basemap.maxZoom, crossOrigin: false }).addTo(map)
        tiles.on('tileload', () => { errors = 0 })
        tiles.on('tileerror', () => { if (++errors >= TILE_ERROR_LIMIT) { map.removeLayer(tiles); setTilesFailed(true) } })
      }
      created = { map, layer: L.layerGroup().addTo(map), L, markers: new Map() }
      engine.current = created; fitted.current = ''
      setReady(true)
    })
    return () => {
      cancelled = true
      if (created) { created.layer.clearLayers(); created.markers.clear(); created.map.remove() }
      if (engine.current === created) engine.current = null
      fitted.current = ''; setReady(false)
    }
  }, [])

  // User location: only on an explicit tap, or silently when the browser permission is ALREADY granted. Never stored, sent, logged or put in a URL.
  const goToUser = (position: GeolocationPosition) => {
    const e = engine.current
    if (!e) return
    const { latitude, longitude } = position.coords
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) { setLocate('denied'); return }
    userDot.current?.remove()
    userDot.current = e.L.circleMarker([latitude, longitude], { radius: 8, color: '#fff', weight: 3, fillColor: '#2f6fed', fillOpacity: 1 }).addTo(e.map).bindTooltip(c.youAreHere)
    e.map.flyTo([latitude, longitude], USER_LOCATION_ZOOM, { animate: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches })
    setLocate('idle')
  }
  const requestLocation = () => {
    if (!navigator.geolocation) { setLocate('denied'); return }
    setLocate('busy')
    const epoch = ++locationEpoch.current
    navigator.geolocation.getCurrentPosition(p => { if (epoch === locationEpoch.current) goToUser(p) }, () => { if (epoch === locationEpoch.current) setLocate('denied') }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 })
  }
  useEffect(() => {
    if (!ready || !navigator.permissions?.query) return
    let live = true
    void navigator.permissions.query({ name: 'geolocation' as PermissionName }).then(status => { if (live && status.state === 'granted' && !hasMarkers.current) requestLocation() }, () => undefined)
    return () => { live = false }
  }, [ready])

  // A selected area takes precedence over a pending automatic GPS fix.
  useEffect(() => {
    const e = engine.current
    if (!ready || !e) return
    locationEpoch.current++
    setLocate('idle')
    fitted.current = ''
    if (!shown.length) {
      const view = area ?? TAIWAN_VIEW
      e.map.stop().setView([view.lat,view.lng],view.zoom,{animate:false})
    }
  }, [ready, areaKey, !!shown.length])

  // Markers follow the result set; the view fits them.
  useEffect(() => {
    const e = engine.current
    if (!e || !ready) return
    e.layer.clearLayers(); e.markers.clear()
    for (const row of shown) {
      const marker = e.L.marker([row.gps.lat, row.gps.lng], { icon: e.L.divIcon({ className: '', html: '<span class="sc-pin"></span>', iconSize: [30, 30], iconAnchor: [15, 30] }), title: row.name[locale], keyboard: true, alt: row.name[locale] })
      marker.on('click', () => onSelect(row.id)).addTo(e.layer); e.markers.set(row.id, marker)
    }
    // Fit only when the base set changed, not when selecting a row (which may swap one marker in).
    if (shown.length && fitted.current !== baseKey) { fitted.current = baseKey; e.map.fitBounds(e.L.latLngBounds(shown.map(r => [r.gps.lat, r.gps.lng] as [number, number])), { padding: [36, 36], maxZoom: 15 }) }
  }, [key, ready, locale, areaKey])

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
      <button type="button" className="sc-map-locate" disabled={locate === 'busy'} onClick={requestLocation}>{locate === 'busy' ? c.locating : c.locate}</button>
      <button ref={toggle} type="button" className="sc-map-toggle" aria-pressed={expanded} onClick={() => onExpandedChange(!expanded)}>{expanded ? c.collapse : c.expand}</button>
      {(records.length > 0 || toolbarExtra) && <div className="sc-map-meta">
        {records.length > 0 && <span role="status">{c.coverage(marked.length, records.length)}</span>}
        {toolbarExtra}
      </div>}
    </div>
    {tilesFailed && <p className="sc-map-note sc-map-warning" role="status">{c.tilesFailed}</p>}
    <div ref={host} className="sc-map-canvas" aria-label={c.hint}/>
    {locate === 'denied' && <p className="sc-map-note" role="status">{c.locateDenied}</p>}
    {records.length > 0 && shown.length === 0 && <p className="sc-map-note" role="status">{c.none}</p>}
    {marked.length > shown.length && <p className="sc-map-note">{c.capped(MAX_MAP_MARKERS)}</p>}
    {selected && renderSelected && <div className="sc-map-selected" data-selected-id={selected.id}>{renderSelected(selected)}</div>}
  </section>
}
