import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { plottable } from './SearchMap'
import { SearchForm } from './SearchCenter'
import { basemapFor, BASEMAPS, TAIWAN_BOUNDS } from './map-config'
import { taiwanDistricts } from './taiwan-districts'
import { emptyQuery, regions, DISTRICT_PATTERN, GPS_SOURCES } from './search-contract'
import { readFileSync } from 'node:fs'

const ok = { lat: 25.03, lng: 121.56 }
describe('V1.3.2 decisions', () => {
  test('a coordinate is plotted only with a recognised source; unknown, missing or centroid-like sources never', () => {
    for (const gpsSource of GPS_SOURCES) expect(plottable({ gps: ok, gpsSource })).toBe(true)
    for (const gpsSource of [undefined, 'centroid', 'district-center', 'google', '']) expect(plottable({ gps: ok, gpsSource } as never)).toBe(false)
    expect(plottable({ gps: { lat: 0, lng: 0 }, gpsSource: 'government' })).toBe(false)
    expect(GPS_SOURCES.some(s => /cent|district|city/i.test(s))).toBe(false)
  })
  test('basemap follows the searched country, not the UI language; NLSC raster gated until confirmed, OpenFreeMap shared default', () => {
    expect(basemapFor('TW').kind).toBe('vector'); expect(basemapFor('JP').kind).toBe('vector')
    const tw = basemapFor('tw', true) as Extract<ReturnType<typeof basemapFor>, { kind: 'raster' }>
    expect(tw.tileUrl).toMatch(/^https:\/\/wmts\.nlsc\.gov\.tw\//); expect(tw.attribution).toContain('國土測繪中心'); expect(tw.maxZoom).toBe(15)
    expect(basemapFor('JP', true).kind).toBe('vector'); expect(Object.keys(BASEMAPS)).toEqual(['TW'])
    expect(readFileSync('src/public-site/map-config.ts', 'utf8').match(/export function basemapFor[^\n]*/)![0]).not.toMatch(/locale/i)
    expect(JSON.parse(readFileSync('package.json', 'utf8')).dependencies?.['maplibre-gl']).toBeDefined() // V1.3.5: loaded lazily by SearchMap only
  })
  test('district data: every city has options, names are valid, unique per city, no coordinates', () => {
    expect(Object.keys(taiwanDistricts).sort()).toEqual(regions.map(r => r.id).sort())
    for (const [city, list] of Object.entries(taiwanDistricts)) { expect(list.length, city).toBeGreaterThan(1); expect(new Set(list).size, city).toBe(list.length); for (const d of list) expect(DISTRICT_PATTERN.test(d), city + d).toBe(true) }
    expect(Object.values(taiwanDistricts).flat()).toHaveLength(368)
    expect(Object.fromEntries(Object.entries(taiwanDistricts).map(([k, v]) => [k, v.length]))).toEqual({ 臺北市: 12, 新北市: 29, 桃園市: 13, 臺中市: 29, 臺南市: 37, 高雄市: 38, 基隆市: 7, 新竹市: 3, 嘉義市: 2, 新竹縣: 13, 苗栗縣: 18, 彰化縣: 26, 南投縣: 13, 雲林縣: 20, 嘉義縣: 18, 屏東縣: 33, 宜蘭縣: 12, 花蓮縣: 13, 臺東縣: 16, 澎湖縣: 6, 金門縣: 6, 連江縣: 4 })
    expect(taiwanDistricts['臺北市']).toHaveLength(12); expect(taiwanDistricts['新北市']).toHaveLength(29); expect(taiwanDistricts['高雄市']).toHaveLength(38)
  })
  test.each(['zh-TW', 'en-US'] as const)('district is a dropdown that appears only after a city is chosen and lists that city (%s)', locale => {
    expect(renderToStaticMarkup(<SearchForm locale={locale} />)).not.toContain('name="district"')
    const html = renderToStaticMarkup(<SearchForm locale={locale} initial={{ ...emptyQuery, category: 'hospital', admin1: '臺北市', scope: 'admin1', district: '大安區' }} />)
    expect(html).toMatch(/<select name="district"/); expect(html).toContain('<option value="大安區" selected="">大安區</option>'); expect(html).not.toContain('value="板橋區"')
    const wrong = renderToStaticMarkup(<SearchForm locale={locale} initial={{ ...emptyQuery, category: 'hospital', admin1: '新北市', scope: 'admin1', district: '大安區' }} />)
    expect(wrong).toMatch(/<button[^>]*sc-submit[^>]*disabled/)
  })
})
