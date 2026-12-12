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
})
