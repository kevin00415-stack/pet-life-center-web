import { afterEach, describe, expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ResultCard } from './SearchCenter'
import { PlaceDetails } from './PlaceDetails'
import { getDetailGuidance } from './detail-guidance'
import { categories } from './search-contract'
import { isCurrent24hVerification, placesCopy, unverified24h } from './places-contract'
import type { PlaceRecord, Verification24h } from './places-contract'

const now = Date.parse('2026-10-09T04:00:00Z')
const current: Verification24h = {
  is24hVerified: true,
  verifiedAt: '2026-10-08T04:00:00Z',
  verificationSource: 'test-only Guardian review',
  verificationExpiresAt: '2026-10-10T04:00:00Z',
}
const row: PlaceRecord = {
  ...categories.sos,
  id: 'TEST_ONLY_24H_PLACE', placeId: 'TEST_ONLY_24H_PLACE',
  name: { 'zh-TW': '測試資料', 'en-US': 'Test fixture' },
  address: { 'zh-TW': '測試地址', 'en-US': 'Test address' },
  location: { countryCode: 'TW', admin1: '臺北市' },
  services: [], updatedAt: '2026-10-09T04:00:00Z',
  source: { name: { 'zh-TW': '測試', 'en-US': 'Test' }, url: 'https://example.test' },
  is24hCandidate: true, verification24h: unverified24h, attribution: [],
}

afterEach(() => vi.restoreAllMocks())
describe('24H verification labels in result and detail cards', () => {
  test('non-24H records never receive candidate or verified badges', () => {
    for (const locale of ['zh-TW', 'en-US'] as const) {
      const html = renderToStaticMarkup(<ResultCard row={{...row,is24hCandidate:false,is24h:false}} locale={locale}/>)
      expect(html).not.toContain(placesCopy[locale].candidate)
      expect(html).not.toContain(placesCopy[locale].verified)
    }
  })
  test('detail entry always includes call-before-travelling guidance in both locales', () => {
    for (const locale of ['zh-TW', 'en-US'] as const) {
      expect(renderToStaticMarkup(<PlaceDetails id={row.id} locale={locale}/>)).toContain(getDetailGuidance('hospital', locale))
    }
  })
  test('candidate label does not hide supplied opening hours', () => {
    const record: PlaceRecord = { ...row, hours: { 'zh-TW': '星期一 09:00–18:00', 'en-US': 'Monday 09:00–18:00' } }
    for (const locale of ['zh-TW', 'en-US'] as const) {
      const html = renderToStaticMarkup(<ResultCard row={record} locale={locale} detail/>)
      expect(html).toContain(record.hours![locale])
      expect(html).toContain(placesCopy[locale].candidate)
    }
  })
  const cases = [
    ['candidate', true, false, unverified24h, false],
    ['unverified legacy 24H claim', false, true, unverified24h, false],
    ['expired', true, false, { ...current, verificationExpiresAt: '2026-10-09T04:00:00Z' }, false],
    ['verified', true, false, current, true],
    ['missing source', true, false, { ...current, verificationSource: ' ' }, false],
    ['missing verifiedAt', true, false, { ...current, verifiedAt: null }, false],
    ['missing expiry', true, false, { ...current, verificationExpiresAt: null }, false],
    ['future verification', true, false, { ...current, verifiedAt: '2026-10-10T04:00:00Z' }, false],
  ] as const
  test.each(cases)('%s cannot bypass verification metadata', (_name, candidate, legacy, verification, verified) => {
    vi.spyOn(Date, 'now').mockReturnValue(now)
    expect(isCurrent24hVerification(verification, now)).toBe(verified)
    for (const locale of ['zh-TW', 'en-US'] as const) {
      for (const detail of [false, true]) {
        const record: PlaceRecord = { ...row, is24hCandidate: candidate, is24h: legacy, verification24h: verification }
        const html = renderToStaticMarkup(<ResultCard row={record} locale={locale} detail={detail} />)
        expect(html).toContain(verified ? placesCopy[locale].verified : placesCopy[locale].candidate)
        expect(html).not.toContain(verified ? placesCopy[locale].candidate : placesCopy[locale].verified)
      }
    }
  })
})
