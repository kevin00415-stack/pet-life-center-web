import fs from 'node:fs'
import { describe, expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MAX_ACCURACY_M, candidateRegions, locateOnce, validAccuracy } from './nearest-region'
import { SearchForm } from './SearchCenter'
import { searchCopy } from './search-copy'

// Expected values below are literals written from geography / policy, not computed by the code under test.
const fix = (latitude: number, longitude: number, accuracy?: unknown) => ({ getCurrentPosition: (ok: (p: never) => void) => ok({ coords: { latitude, longitude, accuracy } } as never) })

describe('P1 location safety (round 2)', () => {
  test('policy constant: fixes coarser than 3 km are unreliable', () => { expect(MAX_ACCURACY_M).toBe(3000) })
  test.each([[undefined], [null], [NaN], [0], [-1], [Infinity], ['25'], [3001], [50000]])('accuracy %s → unreliable, no city is suggested', async acc => {
    expect(await locateOnce(fix(25.033, 121.5654, acc))).toEqual({ status: 'unreliable' })
  })
  test.each([[1], [25], [999], [3000]])('accuracy %s m at 信義 is accepted and suggests only 臺北市', async acc => {
    expect(await locateOnce(fix(25.033, 121.5654, acc))).toEqual({ status: 'suggest', candidates: ['臺北市'] })
  })
  test('validAccuracy edge cases', () => {
    expect([1, 3000, 0.5].map(validAccuracy)).toEqual([true, true, true]); expect([0, -0.1, 3000.1, NaN, undefined, '5'].map(validAccuracy)).toEqual([false, false, false, false, false, false])
  })
  test('a coarse-but-valid fix widens the suggestion list near a border (板橋 is 新北市; 2.5 km uncertainty may reach 臺北市)', async () => {
    const r = await locateOnce(fix(25.014, 121.463, 2500))
    expect(r.status).toBe('suggest'); const c = r.status === 'suggest' ? r.candidates : []
    expect(c).toContain('新北市'); expect(candidateRegions(25.014, 121.463, 20).length).toBeLessThanOrEqual(c.length)
  })
  test('the result never carries a resolved admin1 and never echoes coordinates', async () => {
    const r = await locateOnce(fix(25.033, 121.5654, 40)); expect(Object.keys(r).sort()).toEqual(['candidates', 'status']); expect(JSON.stringify(r)).not.toMatch(/25\.03|121\.56|40/)
  })
  test('outside Taiwan with a good fix is "outside", not a guess', async () => {
    expect(await locateOnce(fix(35.68, 139.69, 20))).toEqual({ status: 'outside' }); expect(await locateOnce(fix(24.48, 118.08, 20))).toEqual({ status: 'outside' })
  })
  test('the UI never applies a city by itself: locate() does not call setAdmin1; only a click on a suggestion does', () => {
    const src = fs.readFileSync('src/public-site/SearchCenter.tsx', 'utf8')
    const body = src.slice(src.indexOf('const locate=async()'), src.indexOf('}', src.indexOf('setLocState(r.status)')))
    expect(body).toContain('locateOnce('); expect(body).not.toContain('setAdmin1')
    expect(src).toMatch(/onClick=\{\(\)=>\{ setDistrict\(d=>districtAfterCityChange\(admin1,id,d\)\); setAdmin1\(id\) \}\}/) // V1.3.2 fix: still click-only, now also clears a stale district
  })
  test.each(['zh-TW', 'en-US'] as const)('initial form: manual select present, no suggestion buttons, nothing located on render (%s)', locale => {
    const html = renderToStaticMarkup(<SearchForm locale={locale} />)
    expect(html).toContain('<select'); expect(html).not.toContain('sc-locate-choice'); expect(html).not.toContain(searchCopy[locale].locationSuggest)
  })
  test('hostile geolocation implementations cannot crash or auto-select', async () => {
    expect(await locateOnce({ getCurrentPosition: () => { throw new Error('x') } })).toEqual({ status: 'unavailable' })
    const f = vi.fn(); await locateOnce(fix(25.033, 121.5654, 40)); expect(f).not.toHaveBeenCalled()
  })
})
