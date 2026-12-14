import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import { SearchMap, plottable } from './SearchMap'
import { SearchResults } from './SearchCenter'
import W1Website from './W1Website'
import { basemapFor, NLSC_APPROVED, MAX_MAP_MARKERS } from './map-config'
import { readSearchState, writeSearchState } from './search-state'
import { resolveRoute } from './routes'
import type { SearchRecord } from './search-contract'

const src = (f: string) => readFileSync('src/public-site/' + f, 'utf8')
const rec = (id: string, gps?: { lat: number; lng: number }): SearchRecord => ({ id, ...(gps ? { gpsSource: 'merchant-confirmed' as const } : {}), name: { 'zh-TW': '測試店' + id, 'en-US': 'Test ' + id }, address: { 'zh-TW': '臺北市測試路1號', 'en-US': '1 Test Rd, Taipei' }, mainCategory: 'life', subCategory: 'grooming', location: { countryCode: 'TW', admin1: '臺北市' }, services: [], source: { name: { 'zh-TW': 's', 'en-US': 's' }, url: 'https://data.gov.tw/dataset/1' }, ...(gps ? { gps } : {}) } as unknown as SearchRecord)

describe('V1.3 search page and map module', () => {
  test('only finite in-Taiwan coordinates are plottable; nothing is guessed', () => {
    expect(plottable(rec('a', { lat: 25.03, lng: 121.56 }))).toBe(true)
    for (const gps of [undefined, { lat: NaN, lng: 121 }, { lat: 25, lng: Infinity }, { lat: 0, lng: 0 }, { lat: 35.6, lng: 139.7 }, { lat: 91, lng: 121 }]) expect(plottable(rec('b', gps as never))).toBe(false)
    expect(plottable(rec('kinmen', { lat: 24.45, lng: 118.32 }))).toBe(true)
  })
  test('no coordinates → map still shown (Taiwan view) with an honest note, list unaffected, coverage shown', () => {
    const html = renderToStaticMarkup(<SearchMap records={[rec('1'), rec('2')]} selectedId={null} onSelect={() => {}} locale="zh-TW" expanded={false} onExpandedChange={() => {}} />)
    expect(html).toContain('0 / 2'); expect(html).toContain('資料來源未提供座標'); expect(html).toContain('sc-map-canvas'); expect(html).toContain('我的位置')
    // V1.3.5: the map is present even with no results at all (search page entry).
    expect(renderToStaticMarkup(<SearchMap records={[]} selectedId={null} onSelect={() => {}} locale="zh-TW" expanded={false} onExpandedChange={() => {}} />)).toContain('sc-map-canvas')
  })
  test('with coordinates the canvas, coverage and the locate control render; full-screen is a labelled toggle', () => {
    const rows = [rec('1', { lat: 25.03, lng: 121.56 }), rec('2'), rec('3', { lat: 22.99, lng: 120.2 })]
    const closed = renderToStaticMarkup(<SearchMap records={rows} selectedId={null} onSelect={() => {}} locale="en-US" expanded={false} onExpandedChange={() => {}} />)
    expect(closed).toContain('2 of 3 results have coordinates'); expect(closed).toContain('sc-map-canvas'); expect(closed).toContain('Full screen'); expect(closed).toContain('aria-pressed="false"'); expect(closed).toContain('My location')
    const open = renderToStaticMarkup(<SearchMap records={rows} selectedId="1" onSelect={() => {}} locale="en-US" expanded onExpandedChange={() => {}} renderSelected={r => <b>{r.name['en-US']}</b>} />)
    expect(open).toContain('role="dialog"'); expect(open).toContain('aria-modal="true"'); expect(open).toContain('Back to list'); expect(open).toContain('<b>Test 1</b>')
  })
  test('list ↔ map linking: selected card is marked; "show on map" only for plottable rows', () => {
    const records = [rec('1', { lat: 25.03, lng: 121.56 }), rec('2')]
    const html = renderToStaticMarkup(<SearchResults state={{ status: 'ready', records }} locale="zh-TW" retry={() => {}} selectedId="1" onSelect={() => {}} />)
    expect(html).toContain('id="result-1"'); expect(html).toContain('is-selected'); expect(html).toContain('aria-current="true"')
    expect(html.match(/sc-show-on-map/g)).toHaveLength(1)
  })
  test('page order is search form → map → list; no export/bulk controls; list is paged', () => {
    const page = src('SearchCenter.tsx')
    const body = page.slice(page.indexOf('export function SearchPage'))
    const [form, map, list] = [body.indexOf('<SearchForm'), body.indexOf('<SearchMap'), body.indexOf('<SearchResults')]
    expect(form).toBeGreaterThan(0); expect(map).toBeGreaterThan(form); expect(list).toBeGreaterThan(map)
    for (const f of ['SearchCenter.tsx', 'SearchMap.tsx', 'search-state.ts']) expect(src(f)).not.toMatch(/download=|createObjectURL|new Blob|text\/csv|\.xlsx|exportTo|window\.print|navigator\.clipboard/i)
    const many = Array.from({ length: 120 }, (_, i) => rec(String(i)))
    const html = renderToStaticMarkup(<SearchResults state={{ status: 'ready', records: many }} locale="zh-TW" retry={() => {}} />)
    expect(html.match(/data-result-id=/g)).toHaveLength(50); expect(MAX_MAP_MARKERS).toBeLessThanOrEqual(300)
  })
  test('search page carries no marketing/advertising; home carries one search doorway', () => {
    vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED', 'true')
    const search = renderToStaticMarkup(<W1Website pathname="/search" />)
    expect(search).not.toMatch(/homepage-hero-ads|homepage-banner-ads|homepage-products|ad-card|data-section="homepage-ads"/)
    const home = renderToStaticMarkup(<W1Website pathname="/" />)
    expect(home).toContain('sc-entry-card'); expect(home).not.toContain('sc-map')
  })
  test('map uses no paid or Google mapping service; OpenFreeMap is the shared basemap and NLSC stays gated', () => {
    expect(NLSC_APPROVED).toBe(false); expect(basemapFor('TW').kind).toBe('vector'); expect(basemapFor('JP').kind).toBe('vector'); expect(basemapFor('TW', true).kind).toBe('raster')
    for (const f of ['SearchMap.tsx', 'map-config.ts']) expect(src(f)).not.toMatch(/maps\.googleapis|google\.com\/maps|AIza|mapbox|api\.maptiler|tile\.openstreetmap/i)
    expect(src('SearchMap.tsx')).toContain("import('leaflet')") // lazy: the home page never loads the map engine
  })
  test('the App resource URL keeps working: /search/ (with or without trailing slash, both locales)', () => {
    for (const p of ['/search', '/search/', '/en-US/search', '/en-US/search/']) expect(resolveRoute(p).key).toBe('search')
  })
})

describe('search UI state (back keeps the search)', () => {
  const store = new Map<string, string>()
  beforeEach(() => { store.clear(); vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }) })
  test('stores only selectedId and scrollY — never coordinates, query or location', () => {
    writeSearchState('k', { selectedId: 'public-abc', scrollY: 321.6 })
    expect(JSON.parse(store.get('k')!)).toEqual({ selectedId: 'public-abc', scrollY: 322 })
    expect(readSearchState('k')).toEqual({ selectedId: 'public-abc', scrollY: 322 })
  })
  test('hostile or malformed stored values are ignored', () => {
    store.set('k', JSON.stringify({ selectedId: '<script>', scrollY: -5, lat: 25, lng: 121 }))
    expect(readSearchState('k')).toEqual({ selectedId: null, scrollY: 0 })
    store.set('k', '{not json'); expect(readSearchState('k')).toBeNull()
    store.set('k', JSON.stringify({ selectedId: 'ok', scrollY: 1e9 })); expect(readSearchState('k')!.scrollY).toBe(0)
  })
})
