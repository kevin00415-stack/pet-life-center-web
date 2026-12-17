import fs from 'node:fs'
import { describe, expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { candidateRegions, locateOnce, nearestRegion } from './nearest-region'
import { regions } from './search-contract'
import { SearchForm } from './SearchCenter'
import { searchCopy } from './search-copy'

describe('P1-01 user-initiated location', () => {
  test('nearest city for sample points', () => {
    expect(nearestRegion(25.04, 121.55)).toBe('臺北市'); expect(nearestRegion(22.63, 120.3)).toBe('高雄市')
    expect(nearestRegion(24.15, 120.67)).toBe('臺中市'); expect(nearestRegion(24.45, 118.38)).toBe('金門縣'); expect(nearestRegion(23.57, 119.58)).toBe('澎湖縣')
  })
  test('every result is a valid search region; outside Taiwan / invalid input gives null', () => {
    for (const [lat, lng] of [[25.03, 121.56], [23.97, 121.6], [22.76, 121.14]]) expect(regions.some(r => r.id === nearestRegion(lat, lng))).toBe(true)
    expect(nearestRegion(35.68, 139.69)).toBeNull(); expect(nearestRegion(NaN, 121)).toBeNull(); expect(nearestRegion(95, 121)).toBeNull()
  })
  test('permission denied → denied (manual selection remains); timeout / unavailable / no API handled', async () => {
    const mk = (code: number) => ({ getCurrentPosition: (_ok: unknown, fail: (e: { code: number }) => void) => fail({ code }) })
    expect(await locateOnce(mk(1))).toEqual({ status: 'denied' }); expect(await locateOnce(mk(3))).toEqual({ status: 'timeout' }); expect(await locateOnce(mk(2))).toEqual({ status: 'unavailable' })
    expect(await locateOnce(undefined)).toEqual({ status: 'unavailable' })
    expect(await locateOnce({ getCurrentPosition: () => { throw new Error('boom') } })).toEqual({ status: 'unavailable' })
  })
  test('success → admin1 only; coordinates are not returned; request is one-shot, low accuracy, no cache', async () => {
    const spy = vi.fn((ok: (p: { coords: { latitude: number; longitude: number } }) => void, _f: unknown, _o?: object) => ok({ coords: { latitude: 25.033, longitude: 121.5654, accuracy: 40 } }))
    const r = await locateOnce({ getCurrentPosition: spy as never })
    expect(r).toEqual({ status: 'suggest', candidates: ['臺北市'] }); expect(JSON.stringify(r)).not.toMatch(/25\.03|121\.56/)
    expect(spy).toHaveBeenCalledTimes(1); expect(spy.mock.calls[0][2]).toMatchObject({ enableHighAccuracy: false, maximumAge: 0 })
    expect(await locateOnce({ getCurrentPosition: (ok: (p: { coords: { latitude: number; longitude: number; accuracy: number } }) => void) => ok({ coords: { latitude: 35.7, longitude: 139.7, accuracy: 30 } }) })).toEqual({ status: 'outside' })
  })
  test.each(['zh-TW', 'en-US'] as const)('form renders a manual button, keeps the city select, and never locates on render: %s', locale => {
    const html = renderToStaticMarkup(<SearchForm locale={locale} />)
    expect(html).toContain('<button type="button"'); expect(html).toContain(searchCopy[locale].useMyLocation); expect(html).toContain('<select'); expect(html).toContain(searchCopy[locale].locationNote)
  })
  test('source never uses watchPosition, background hooks or persistence for coordinates', () => {
    const src = ['src/public-site/nearest-region.ts', 'src/public-site/SearchCenter.tsx'].map(f => fs.readFileSync(f, 'utf8')).join('\n')
    expect(src).not.toMatch(/watchPosition|localStorage|sessionStorage|indexedDB|serviceWorker|sendBeacon/)
    expect(src.match(/\.getCurrentPosition\(/g)).toHaveLength(1)
  })
  test('copy exists for every location state in both locales', () => {
    for (const l of ['zh-TW', 'en-US'] as const) for (const k of ['useMyLocation', 'locating', 'locationReady', 'locationAmbiguous', 'locationDenied', 'locationUnavailable', 'locationOutside', 'locationNote'] as const) expect(searchCopy[l][k].length).toBeGreaterThan(2)
  })
  test('city-border points never confidently pick the wrong city (新北 wraps 臺北 and 基隆)', () => {
    const cases: [string, number, number, string][] = [['中和',24.999,121.545,'新北市'],['新店',24.968,121.541,'新北市'],['汐止',25.063,121.66,'新北市'],['瑞芳',25.108,121.805,'新北市'],['萬里',25.179,121.689,'新北市'],['貢寮',25.022,121.908,'新北市'],['三峽',24.934,121.369,'新北市'],['鶯歌',24.954,121.354,'新北市'],['金山',25.222,121.637,'新北市'],['深坑',25.002,121.615,'新北市'],['信義區',25.033,121.5654,'臺北市'],['基隆車站',25.132,121.739,'基隆市'],['暖暖',25.1,121.74,'基隆市'],['七堵',25.093,121.711,'基隆市']]
    for (const [, la, lo, truth] of cases) { const c = candidateRegions(la, lo); expect(c.includes(truth)).toBe(true); if (c.length === 1) expect(c[0]).toBe(truth) }
  })
  test('a point on the 臺北/新北 line is only ever a suggestion list, never an auto-applied city', async () => {
    const r = await locateOnce({ getCurrentPosition: (ok: (p: { coords: { latitude: number; longitude: number } }) => void) => ok({ coords: { latitude: 25.0, longitude: 121.5, accuracy: 30 } }) })
    expect(r.status).toBe('suggest'); expect(r.status === 'suggest' && r.candidates).toContain('新北市')
  })
  test('far south of the mainland box and Japan/China coasts are outside; 恆春 and 金門 are inside', () => {
    expect(candidateRegions(22.003, 120.744)).toContain('屏東縣'); expect(candidateRegions(24.432, 118.317)[0]).toBe('金門縣')
    expect(candidateRegions(24.48, 118.08)).toEqual([]); expect(candidateRegions(24.45, 123.0)).toEqual([]); expect(candidateRegions(35.68, 139.69)).toEqual([])
  })
})
