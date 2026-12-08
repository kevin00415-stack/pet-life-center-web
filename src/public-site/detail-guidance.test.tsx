import { expect, test } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { categoryIds } from './search-contract'
import { PlaceDetails } from './PlaceDetails'
import { AdoptionPage, adoptionCopy } from './AdoptionPage'
import { categoryGuidance, detailGuidanceCopy, getDetailGuidance } from './detail-guidance'
import { liveLocales, localeSchema } from './routes'

test.each(categoryIds)('%s detail renders its guidance in both live languages', category => {
  for (const locale of liveLocales) {
    const html = renderToStaticMarkup(<PlaceDetails id="TEST_ONLY_PLACE" locale={locale} search={'?category=' + category}/>)
    expect(html).toContain(getDetailGuidance(category, locale))
    if (category !== 'hospital' && category !== 'sos') {
      expect(html).not.toMatch(/接診|急診|SOS|emergency|accepting patients/i)
    }
  }
})

test('category groups preserve service-specific meanings', () => {
  expect(categoryGuidance.hospital).toBe('medical')
  expect(categoryGuidance.sos).toBe('sos')
  expect(categoryGuidance['pet-boarding']).toBe('boarding')
  expect(categoryGuidance['pet-friendly-stay']).toBe('stay')
  for (const category of ['home-care', 'grooming', 'transport'] as const) expect(categoryGuidance[category]).toBe('booking')
  expect(categoryGuidance['rescue-shelter']).toBe('rescue')
  expect(categoryGuidance.park).toBe('park')
  expect(categoryGuidance['pet-memorial']).toBe('memorial')
  for (const category of ['restaurant', 'supplies', 'training', 'photography'] as const) expect(categoryGuidance[category]).toBe('general')
})

test('SOS retains explicit unverified 24H and no-report warning', () => {
  expect(getDetailGuidance('sos', 'zh-TW')).toContain('政府名冊無法核對 24H')
  expect(getDetailGuidance('sos', 'zh-TW')).toContain('未提供 24H 搜尋')
  expect(getDetailGuidance('sos', 'en-US')).toContain('do not verify 24-hour')
  expect(getDetailGuidance('sos', 'en-US')).toContain('does not accept SOS reports')
})

test('adoption remains an independent official-source directory without Places guidance', () => {
  for (const locale of liveLocales) {
    expect(getDetailGuidance('adoption', locale)).toBeNull()
    const html = renderToStaticMarkup(<AdoptionPage locale={locale}/>)
    expect(html).toContain(adoptionCopy[locale].intro)
    expect(html).toContain('data-status="directory"')
    for (const text of Object.values(detailGuidanceCopy[locale])) expect(html).not.toContain(text)
    expect(html).not.toMatch(/接診|急診|SOS|emergency/i)
  }
})

test('missing category preserves hospital default; invalid categories stay neutral', () => {
  for (const locale of liveLocales) {
    expect(renderToStaticMarkup(<PlaceDetails id="TEST_ONLY_PLACE" locale={locale}/>)).toContain(getDetailGuidance('hospital', locale))
    for (const value of ['', 'unknown', '__proto__', 'constructor']) expect(getDetailGuidance(value, locale)).toBe(detailGuidanceCopy[locale].general)
  }
})

test('all locale guidance keys retain parity', () => {
  expect(Object.keys(detailGuidanceCopy).sort()).toEqual(Object.keys(localeSchema).sort())
  for (const copy of Object.values(detailGuidanceCopy)) {
    expect(Object.keys(copy).sort()).toEqual(Object.keys(detailGuidanceCopy['zh-TW']).sort())
    expect(Object.values(copy).every(text => text.trim().length > 0)).toBe(true)
  }
})

