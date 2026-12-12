import { expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { categories, categoryIds, filterRecords, parseSearchQuery, regions, searchParams } from './search-contract'
import { searchCopy } from './search-copy'
import { getDetailGuidance } from './detail-guidance'
import { ServiceDirectory } from './ServiceDirectory'
import { SearchCenter, SearchPage, ResultCard, popularCategoryIds } from './SearchCenter'
import { PlaceDetails } from './PlaceDetails'
import { canonicalUrl, accommodationMetadata, WEBSITE_BASE_URL } from './site-url'
import { internalHref, liveLocales, resolveRoute } from './routes'
import { detail, search, terms, LIST_FIELDS } from '../../functions/api/places/_service'
import type { Context } from '../../functions/api/places/_service'
// Phase 1: paid Google requests are disabled in production code (GOOGLE_PAID_REQUESTS_ENABLED=false).
// This file exercises the LEGACY service logic (filtering/admission/cost shape) with a mocked upstream, so it
// explicitly flips the constant for the test module only. See paid-google-disabled.test.tsx for the real behaviour.
vi.mock('../../functions/api/places/_quota', async importOriginal => ({ ...(await importOriginal<typeof import('../../functions/api/places/_quota')>()), GOOGLE_PAID_REQUESTS_ENABLED: true }))

const ids = ['pet-boarding', 'pet-friendly-stay'] as const
const placeId = 'TEST_ONLY_ACCOMMODATION'
const raw = (id: string, city = '臺北市', country = 'TW') => ({ id, displayName: { text: 'TEST ONLY' }, formattedAddress: 'TEST ONLY', location: { latitude: 25, longitude: 121 }, addressComponents: [{ shortText: country, types: ['country'] }, { longText: city, types: ['administrative_area_level_1'] }] })
function context(path: string, admission?: string): Context {
  return {
    request: new Request('https://example.test/api/places/' + path, { headers: { 'CF-Connecting-IP': '192.0.2.1' } }),
    env: { PLACES_ENABLED: 'true', GOOGLE_PLACES_API_KEY: 'TEST_ONLY', PLACES_GUARD: { prepare: sql => {
      let values: (string | number)[] = []
      const statement = { bind: (...args: (string | number)[]) => { values = args; return statement }, first: async <T,>() => (sql.startsWith('SELECT') ? values[0] === placeId && values[1] === admission ? { place_id: placeId } : null : { count: 1 }) as T | null, run: async () => ({}) }
      return statement
    } } }, waitUntil: () => {},
  }
}

test('canonical taxonomy and legacy stay keep distinct meanings and strict geography', () => {
  expect(categoryIds).not.toContain('stay')
  expect(categories[ids[0]]).not.toEqual(categories[ids[1]])
  for (const category of [...ids, 'stay']) for (const city of ['', ...regions.map(r => r.id)]) {
    const query = parseSearchQuery('?category=' + category + (city ? '&scope=admin1&admin1=' + encodeURIComponent(city) : '&scope=country'))
    expect(query.invalid).toBe(false)
    expect(query.category).toBe(category === 'stay' ? 'pet-friendly-stay' : category)
    expect(parseSearchQuery(searchParams(query))).toEqual(query)
  }
  for (const category of [...ids, 'stay']) for (const invalid of ['&scope=admin1', '&admin1=unknown', '&countryCode=JP', '&district=大安區', '&category=hospital']) expect(parseSearchQuery('?category=' + category + invalid).invalid).toBe(true)
})

test.each([...ids, 'stay'])('%s uses one minimal query and filters the requested city without widening', async category => {
  const upstream = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    const canonical = category === 'stay' ? 'pet-friendly-stay' : category as typeof ids[number]
    const body = JSON.parse(String(init?.body))
    expect(body.textQuery).toBe('台灣 臺北市 ' + terms[canonical])
    expect(body.pageSize).toBe(10)
    expect(new Headers(init?.headers).get('X-Goog-FieldMask')).toBe(LIST_FIELDS)
    return Response.json({ places: [raw(placeId), raw('TEST_OTHER_CITY', '新北市'), raw('TEST_FOREIGN_PLACE', '臺北市', 'JP')] })
  })
  const response = await search(context('search?category=' + category + '&scope=admin1&admin1=臺北市'), upstream)
  expect(response.status).toBe(200)
  const data = await response.json()
  expect(data.records).toHaveLength(1)
  expect(data.records[0].searchCategory).toBe(category === 'stay' ? ids[1] : category)
  expect(upstream).toHaveBeenCalledTimes(1)
  expect(filterRecords(data.records, parseSearchQuery('?category=' + (category === ids[0] ? ids[1] : ids[0])))).toHaveLength(0)
  const html = renderToStaticMarkup(<ResultCard row={data.records[0]} locale="zh-TW"/>)
  expect(html).not.toContain('tel:')
  expect(html).toContain('?category=' + data.records[0].searchCategory)
})

test.each(ids)('%s country search preserves country restriction and one Pro request', async category => {
  const upstream = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body))
    expect(body.locationRestriction.rectangle).toBeTruthy()
    expect(body.textQuery).toBe('台灣 ' + terms[category])
    expect(new Headers(init?.headers).get('X-Goog-FieldMask')).toBe(LIST_FIELDS)
    return Response.json({ places: [raw(placeId), raw('TEST_OTHER_CITY', '金門縣'), raw('TEST_FOREIGN_PLACE', '臺北市', 'JP')] })
  })
  const response = await search(context('search?category=' + category + '&scope=country'), upstream)
  expect((await response.json()).records).toHaveLength(2)
  expect(upstream).toHaveBeenCalledTimes(1)
})

test('query vocabulary separates boarding from human accommodation', () => {
  expect(terms[ids[0]]).toMatch(/寵物寄宿/)
  expect(terms[ids[0]]).toMatch(/pet boarding pet hotel/)
  expect(terms[ids[0]]).not.toMatch(/友善|pet-friendly/)
  expect(terms[ids[1]]).toMatch(/寵物友善民宿/)
  expect(terms[ids[1]]).not.toMatch(/寄宿|安親|pet boarding/)
})

test.each(['stay', 'pet-friendly-stay'])('%s detail accepts legacy stay admission with canonical output', async category => {
  const upstream = vi.fn(async () => Response.json(raw(placeId)))
  const response = await detail(context(placeId + '?category=' + category, 'stay'), placeId, upstream)
  expect(response.status).toBe(200)
  expect((await response.json()).record.searchCategory).toBe('pet-friendly-stay')
  expect(upstream).toHaveBeenCalledTimes(1)
})

test.each([['pet-boarding', 'stay'], ['pet-boarding', 'pet-friendly-stay'], ['pet-friendly-stay', 'pet-boarding']])('detail admission cannot cross from %s to %s', async (requested, admission) => {
  const upstream = vi.fn()
  expect((await detail(context(placeId + '?category=' + requested, admission), placeId, upstream)).status).toBe(404)
  expect(upstream).not.toHaveBeenCalled()
})

test.each(liveLocales)('%s labels, guidance, routes and directory distinguish both use cases', locale => {
  const copy = searchCopy[locale]
  const directory = renderToStaticMarkup(<ServiceDirectory locale={locale}/>)
  for (const id of ids) {
    expect(directory).toContain(copy[id])
    const href = internalHref('search', locale) + '?category=' + id
    expect(resolveRoute(href).key).toBe('search')
    expect(resolveRoute(internalHref('search', locale) + '/missing').key).toBeNull()
    const resultHtml = renderToStaticMarkup(<SearchPage locale={locale} search={'?category=' + id}/>)
    expect(resultHtml).toContain(copy[id])
    expect(resultHtml).toContain('class="sc-breadcrumb"')
    expect(resultHtml).toContain('aria-current="page"')
    const detailHtml = renderToStaticMarkup(<PlaceDetails id={placeId} locale={locale} search={'?category=' + id}/>)
    expect(detailHtml).toContain(copy[id])
    expect(detailHtml).toContain('class="sc-breadcrumb"')
    expect(detailHtml).toContain('href="'+internalHref('services', locale)+'"')
    expect(detailHtml).toContain(getDetailGuidance(id, locale))
    expect(detailHtml).not.toMatch(/接診|急診|SOS|emergency/)
  }
  expect(directory).toContain(copy.boardingHint)
  expect(directory).toContain(copy.stayHint)
  expect(getDetailGuidance('stay', locale)).toBe(getDetailGuidance(ids[1], locale))
  expect(getDetailGuidance(ids[0], locale)).not.toBe(getDetailGuidance(ids[1], locale))
  const popular = renderToStaticMarkup(<SearchCenter locale={locale}/>).match(/<nav class="sc-popular"[^>]*>(.*?)<\/nav>/s)![1]
  expect(popularCategoryIds).toHaveLength(8)
  expect(popular).toContain('category=pet-boarding')
  expect(popular).toContain('category=pet-friendly-stay')
})

test('locale parity and category-aware canonical metadata preserve the legacy meaning', () => {
  for (const copy of Object.values(searchCopy)) expect(Object.keys(copy).sort()).toEqual(Object.keys(searchCopy['zh-TW']).sort())
  for (const locale of liveLocales) for (const category of [...ids, 'stay']) {
    const canonical = category === 'stay' ? ids[1] : category
    for (const path of [internalHref('search', locale), (locale === 'en-US' ? '/en-US' : '') + '/places/' + placeId]) expect(canonicalUrl(path + '?category=' + category)).toBe(WEBSITE_BASE_URL + path + '?category=' + canonical)
    expect(accommodationMetadata('?category=' + category, locale)?.title).toBe(searchCopy[locale][canonical as typeof ids[number]])
  }
  expect(accommodationMetadata('?category=stay&category=pet-boarding', 'zh-TW')).toBeNull()
  expect(accommodationMetadata('?category=stay&admin1=unknown', 'zh-TW')).toBeNull()
})
