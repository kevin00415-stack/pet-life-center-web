import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { readSearchState, searchStateKey, writeSearchState } from './search-state'
import { markerKey, markerRows, plottable } from './SearchMap'
import { districtAfterCityChange, taiwanDistricts } from './taiwan-districts'
import { MAX_MAP_MARKERS } from './map-config'
import type { SearchRecord } from './search-contract'

afterEach(() => vi.unstubAllGlobals())
const store = () => { const m = new Map<string, string>(); vi.stubGlobal('sessionStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }); return m }
const row = (id: string, lat: number, lng: number) => ({ id, gps: { lat, lng }, gpsSource: 'government' as const }) as Pick<SearchRecord, 'id' | 'gps' | 'gpsSource'>

describe('Codex P0 — location privacy of the stored search state', () => {
  const LOCATION_QUERIES = [
    '?category=hospital&countryCode=TW&scope=country&latitude=25.0330&longitude=121.5654',   // illegal location params
    '?category=hospital&countryCode=TW&scope=country&LATITUDE=25.0330&Longitude=121.5654',  // mixed case
    '?category=hospital&countryCode=TW&scope=country&%6Cat%69tude=25.0330&%6Cong%69tude=121.5654', // percent-encoded names
    '?category=hospital&countryCode=TW&scope=country&lat=25.033&lng=121.565&q=%E7%B7%AF%E5%BA%A6%2025.033',
    '?category=hospital&countryCode=TW&scope=admin1&admin1=%E8%87%BA%E5%8C%97%E5%B8%82&q=25.0330%2C121.5654', // coordinates typed as keyword
    '?category=hospital&countryCode=TW&scope=country&q=121.5654',
    '?latitude=25.0330&longitude=121.5654', '', '?%zz', '?category=hospital&category=park',
  ]
  test.each(LOCATION_QUERIES)('no key or value built from %s contains the raw query, location words or digits of it', search => {
    const m = store()
    const key = searchStateKey(search)
    if (key) { writeSearchState(key, { selectedId: 'result-1', scrollY: 120 }); expect(readSearchState(key)).toEqual({ selectedId: 'result-1', scrollY: 120 }) }
    for (const [k, v] of m) {
      for (const text of [k, v]) { expect(text).not.toMatch(/lat|lng|lon|latitude|longitude|經|緯|定位|25\.0|121\.5|q=|%/i) }
      expect(k).toMatch(/^pl-search-ui-[0-9a-z]+$/)
    }
  })
  test('invalid or location-bearing queries get no key at all (nothing stored); identical queries share a key; different keywords never do', () => {
    expect(searchStateKey('?category=hospital&countryCode=TW&scope=country&latitude=25&longitude=121')).toBeNull()
    expect(searchStateKey('?latitude=25&longitude=121')).toBeNull()
    const a = searchStateKey('?category=hospital&countryCode=TW&scope=country'), b = searchStateKey('?category=hospital&countryCode=TW&scope=country&q=%E6%9D%BF%E6%A9%8B')
    expect(a).not.toBeNull(); expect(b).not.toBeNull(); expect(a).not.toBe(b) // a keyword is part of the identity (as a digest)
    expect(b).toBe(searchStateKey('?q=%E6%9D%BF%E6%A9%8B&scope=country&countryCode=TW&category=hospital')) // same query, any param order => same key (reload restores)
    expect(searchStateKey('?category=hospital&countryCode=TW&scope=country&q=%E6%9D%BF%E6%A9%8B')).not.toBe(searchStateKey('?category=hospital&countryCode=TW&scope=country&q=%E4%B8%AD%E5%92%8C'))
    expect(searchStateKey('?category=park&countryCode=TW&scope=country')).not.toBe(a)
  })
  test('the page no longer derives its storage key from the raw URL', () => {
    const src = readFileSync('src/public-site/SearchCenter.tsx', 'utf8')
    expect(src).not.toMatch(/pl-search-state:'\s*\+\s*search/); expect(src).toContain('searchStateKey(search)')
    const code = readFileSync('src/public-site/search-state.ts', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    expect(code).not.toMatch(/geolocation|navigator|latitude|longitude|fetch\(|XMLHttpRequest|sendBeacon/)
  })
})

describe('Codex P1 — GPS-suggested city clears the old district', () => {
  test('district is kept only while the city is unchanged, for dropdown and GPS buttons alike', () => {
    expect(districtAfterCityChange('臺北市', '新北市', '大安區')).toBe('')
    expect(districtAfterCityChange('臺北市', '臺北市', '大安區')).toBe('大安區')
    expect(districtAfterCityChange('', '新北市', '大安區')).toBe('')
    expect(taiwanDistricts['新北市']).not.toContain('大安區')
    const src = readFileSync('src/public-site/SearchCenter.tsx', 'utf8')
    expect(src.match(/districtAfterCityChange\(admin1/g)!.length).toBeGreaterThanOrEqual(2) // dropdown + candidate buttons
    expect(src).not.toMatch(/onClick=\{\(\)=>setAdmin1\(id\)\}/)
  })
})

describe('Codex P1 — 301st+ result is still locatable; moved coordinates update the marker', () => {
  const many = Array.from({ length: MAX_MAP_MARKERS + 40 }, (_, i) => row('r' + i, 25 + i / 10000, 121 + i / 10000))
  test('selected row beyond the cap is drawn, total stays at the cap, others keep their order', () => {
    expect(markerRows(many, null)).toHaveLength(MAX_MAP_MARKERS)
    const rows = markerRows(many, 'r320')
    expect(rows).toHaveLength(MAX_MAP_MARKERS); expect(rows.some(r => r.id === 'r320')).toBe(true); expect(rows[0].id).toBe('r0')
    expect(markerRows(many, 'r5').some(r => r.id === 'r299')).toBe(true) // inside the cap: nothing displaced
  })
  test('a selected row without a reliable coordinate adds nothing (no fake position)', () => {
    const list = [...many, { id: 'nogps' } as never]
    expect(markerRows(list, 'nogps')).toHaveLength(MAX_MAP_MARKERS); expect(markerRows(list, 'nogps').some(r => r.id === 'nogps')).toBe(false)
    expect(plottable({ gps: { lat: 25, lng: 121 }, gpsSource: undefined })).toBe(false)
  })
  test('same id with changed coordinates produces a different marker key and shows the new position', () => {
    const before = [row('a', 25.03, 121.56)], after = [row('a', 24.15, 120.67)]
    expect(markerKey(markerRows(before, 'a'))).not.toBe(markerKey(markerRows(after, 'a')))
    expect(markerRows(after, 'a')[0].gps).toEqual({ lat: 24.15, lng: 120.67 })
    expect(readFileSync('src/public-site/SearchMap.tsx', 'utf8')).toContain('const key = markerKey(shown)')
  })
})
