import { describe, expect, test } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { navigationLinks } from './search-contract'
import { ResultCard } from './SearchCenter'
import { governmentRecords } from '../../functions/api/places/search'

describe('P1-02 free Google Maps / Apple Maps navigation links', () => {
  test('coordinates are preferred and encoded', () => {
    const l = navigationLinks({ gps: { lat: 25.033, lng: 121.5654 }, address: { 'zh-TW': '台北市某路1號' } })!
    expect(l.google).toBe('https://www.google.com/maps/dir/?api=1&destination=25.033%2C121.5654')
    expect(l.apple).toBe('https://maps.apple.com/?daddr=25.033%2C121.5654&dirflg=d')
  })
  test('address is used when there are no coordinates (government data)', () => {
    const l = navigationLinks({ address: { 'zh-TW': '臺北市大安區和平東路1號', 'en-US': '' } })!
    expect(l.google).toContain('destination=' + encodeURIComponent('臺北市大安區和平東路1號'))
    expect(l.apple).toContain('daddr=' + encodeURIComponent('臺北市大安區和平東路1號'))
  })
  test('no destination, invalid coordinates or oversized input produce no link', () => {
    expect(navigationLinks({})).toBeNull()
    expect(navigationLinks({ gps: { lat: 999, lng: 0 }, address: { 'zh-TW': '' } })).toBeNull()
    expect(navigationLinks({ address: { 'zh-TW': 'x'.repeat(301) } })).toBeNull()
  })
  test('links are free deep links: no API key, no Directions/Routes API host, no user location', () => {
    const l = navigationLinks({ address: { 'zh-TW': '臺北市某路1號' } })!
    for (const url of [l.google, l.apple]) { expect(url).not.toMatch(/key=|googleapis|routes|directions\/v2|origin=|saddr=/i); expect(new URL(url).protocol).toBe('https:') }
  })
  test.each(['zh-TW', 'en-US'] as const)('government card renders both external links safely: %s', locale => {
    const row = governmentRecords([{ 縣市: '臺北市', 字號: 'T-1', 執照類別: '獸醫師', 狀態: '開業', 機構名稱: '測試動物醫院', 機構地址: '臺北市大安區和平東路1號', 機構電話: '02-1234' }], 'hospital', new Date('2026-12-01'))[0]
    const html = renderToStaticMarkup(<ResultCard row={row} locale={locale} />)
    expect(html).toContain('https://www.google.com/maps/dir/?api=1&amp;destination=')
    expect(html).toContain('https://maps.apple.com/?daddr=')
    expect(html.match(/rel="noopener noreferrer"/g)!.length).toBe(html.match(/target="_blank"/g)!.length)
  })

  const loc = (admin1: string) => ({ countryCode: 'TW', admin1 })
  test('GPS wins over a full address; kind is precise', () => {
    const l = navigationLinks({ gps: { lat: 25.03, lng: 121.56 }, address: { 'zh-TW': '臺北市大安區和平東路一段1號' }, name: { 'zh-TW': '甲' }, location: loc('臺北市') })!
    expect(l.kind).toBe('precise'); expect(l.google).toContain('25.03'); expect(l.google).not.toContain(encodeURIComponent('和平'))
  })
  test('invalid GPS falls back to the full address', () => {
    const l = navigationLinks({ gps: { lat: NaN, lng: 1 }, address: { 'zh-TW': '臺北市大安區和平東路一段1號' }, name: { 'zh-TW': '甲' }, location: loc('臺北市') })!
    expect(l.kind).toBe('precise'); expect(l.google).toContain(encodeURIComponent('和平東路一段1號'))
  })
  test.each([['餐廳', '寵物友善餐廳', '臺北市大安區'], ['攝影店', '毛孩攝影工作室', '新北市板橋區']])('%s with district-only address → approximate map SEARCH (name + district), never claimed precise', (_c, name, district) => {
    const l = navigationLinks({ address: { 'zh-TW': district }, name: { 'zh-TW': name }, location: loc(district.slice(0, 3)) })!
    expect(l.kind).toBe('approximate')
    expect(l.google).toBe('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(name + ' ' + district))
    expect(l.apple).toBe('https://maps.apple.com/?q=' + encodeURIComponent(name + ' ' + district))
    expect(l.google).not.toContain('/dir/'); expect(l.apple).not.toContain('daddr')
  })
  test('name + city only (no address) → approximate search; no name, or nothing → no link', () => {
    expect(navigationLinks({ address: { 'zh-TW': '' }, name: { 'zh-TW': '某店' }, location: loc('臺北市') })!.kind).toBe('approximate')
    expect(navigationLinks({ address: { 'zh-TW': '臺北市大安區' }, name: { 'zh-TW': '' }, location: loc('臺北市') })).toBeNull()
    expect(navigationLinks({ address: { 'zh-TW': '' }, name: { 'zh-TW': '某店' }, location: loc('') })).toBeNull()
    expect(navigationLinks({ address: { 'zh-TW': '' }, name: { 'zh-TW': '' } })).toBeNull()
  })
  test('street-level address heuristics', () => {
    for (const a of ['臺北市大安區和平東路一段1號', '新北市板橋區文化路2段100巷5弄', '100 Main Street, Taipei']) expect(navigationLinks({ address: { 'zh-TW': a, 'en-US': a }, name: { 'zh-TW': 'x', 'en-US': 'x' } }, a.startsWith('100') ? 'en-US' : 'zh-TW')!.kind).toBe('precise')
    for (const a of ['臺北市', '大安區', '新北市板橋區']) expect(navigationLinks({ address: { 'zh-TW': a }, name: { 'zh-TW': 'x' } })!.kind).toBe('approximate')
  })
  test('rendered card: approximate shows "map search" label, precise shows "directions"; exactly one Google and one Apple link', () => {
    const base = { id: 'r1', mainCategory: 'life', subCategory: 'restaurant', searchCategory: 'restaurant', location: loc('臺北市'), services: [], source: { name: { 'zh-TW': '來源', 'en-US': 'Source' } }, phone: undefined }
    const approx = renderToStaticMarkup(<ResultCard locale="zh-TW" row={{ ...base, name: { 'zh-TW': '某餐廳', 'en-US': 'R' }, address: { 'zh-TW': '臺北市大安區', 'en-US': 'Da’an' } } as never} />)
    expect(approx).toContain('地圖搜尋'); expect(approx.match(/google\.com\/maps/g)).toHaveLength(1); expect(approx.match(/maps\.apple\.com/g)).toHaveLength(1)
    const withGps = renderToStaticMarkup(<ResultCard locale="zh-TW" row={{ ...base, gps: { lat: 25.03, lng: 121.56 }, name: { 'zh-TW': '某餐廳', 'en-US': 'R' }, address: { 'zh-TW': '臺北市大安區和平東路一段1號', 'en-US': '' } } as never} />)
    expect(withGps).not.toContain('地圖搜尋'); expect(withGps.match(/google\.com\/maps/g)).toHaveLength(1); expect(withGps.match(/>導航 · /g)).toHaveLength(2)
  })
  test('no link, no button when nothing identifies the place', () => {
    const row = { id: 'r2', mainCategory: 'life', subCategory: 'restaurant', searchCategory: 'restaurant', location: { countryCode: 'TW', admin1: '' }, services: [], source: { name: { 'zh-TW': '來源', 'en-US': 'Source' } }, name: { 'zh-TW': '', 'en-US': '' }, address: { 'zh-TW': '', 'en-US': '' } }
    const html = renderToStaticMarkup(<ResultCard locale="zh-TW" row={row as never} />)
    expect(html).not.toContain('google.com/maps'); expect(html).not.toContain('maps.apple.com')
  })
})
