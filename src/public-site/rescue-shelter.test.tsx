import { expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { AdoptionPage } from './AdoptionPage'
import { SearchPage, SearchCenter } from './SearchCenter'
import { PlaceDetails } from './PlaceDetails'
import { parseSearchQuery, searchParams, categories, regions } from './search-contract'
import { searchCopy } from './search-copy'
import { internalHref, liveLocales, localeSchema } from './routes'
import { detail, search, LIST_FIELDS } from '../../functions/api/places/_service'
import type { Context } from '../../functions/api/places/_service'
// Phase 1: paid Google requests are disabled in production code (GOOGLE_PAID_REQUESTS_ENABLED=false).
// This file exercises the LEGACY service logic (filtering/admission/cost shape) with a mocked upstream, so it
// explicitly flips the constant for the test module only. See paid-google-disabled.test.tsx for the real behaviour.
vi.mock('../../functions/api/places/_quota', async importOriginal => ({ ...(await importOriginal<typeof import('../../functions/api/places/_quota')>()), GOOGLE_PAID_REQUESTS_ENABLED: true }))

test('legacy search normalizes at every scope without widening geography', () => {
 for (const city of ['', ...regions.map(r => r.id)]) {
  const query = parseSearchQuery('?category=dog-park'+(city?'&scope=admin1&admin1='+encodeURIComponent(city):'&scope=country'))
  expect(query).toMatchObject({ category:'rescue-shelter', admin1:city, invalid:false })
  expect(searchParams(query)).toContain('category=rescue-shelter')
 }
 expect(parseSearchQuery('?category=dog-park&scope=admin1').invalid).toBe(true)
 expect(categories.park).toEqual({mainCategory:'life',subCategory:'park'})
})

test.each(['rescue-shelter','dog-park'])('%s API returns canonical rescue records with one low-cost request', async category => {
 const statement = {bind:()=>statement,first:async<T,>()=>({count:1} as T),run:async()=>({})}
 const ctx:Context={request:new Request('https://example.test/api/places/search?category='+category+'&scope=country',{headers:{'CF-Connecting-IP':'192.0.2.1'}}),env:{GOOGLE_PLACES_API_KEY:'test-only',PLACES_ENABLED:'true',PLACES_GUARD:{prepare:()=>statement}},waitUntil:()=>{}}
 const upstream=vi.fn(async (_url:RequestInfo|URL,init?:RequestInit)=>{
  expect(JSON.parse(String(init?.body)).textQuery).toBe('台灣 動物收容所 犬貓救援 認養')
  expect(new Headers(init?.headers).get('X-Goog-FieldMask')).toBe(LIST_FIELDS)
  return Response.json({places:[{id:'TEST_RESCUE_PLACE',displayName:{text:'TEST shelter'},formattedAddress:'TEST address',location:{latitude:25,longitude:121},addressComponents:[{shortText:'TW',types:['country']},{longText:'臺北市',types:['administrative_area_level_1']}]}]})
 })
 const response=await search(ctx,upstream)
 expect(response.status).toBe(200)
 expect((await response.json()).records[0]).toMatchObject({searchCategory:'rescue-shelter',subCategory:'rescue-shelter'})
 expect(upstream).toHaveBeenCalledTimes(1)
})

test('legacy detail redirects to rescue search without reading old park admissions', async () => {
 const upstream=vi.fn()
 const response=await detail({request:new Request('https://example.test/api/places/TEST_OLD_PLACE?category=dog-park'),env:{},waitUntil:()=>{}},'TEST_OLD_PLACE',upstream)
 expect(response.status).toBe(307)
 expect(response.headers.get('Location')).toBe('https://example.test/api/places/search?category=rescue-shelter&scope=country&countryCode=TW')
 expect(upstream).not.toHaveBeenCalled()
 const html=renderToStaticMarkup(<PlaceDetails id="TEST_OLD_PLACE" locale="zh-TW" search="?category=dog-park"/>)
 expect(html).toContain('/search?category=rescue-shelter')
 expect(html).not.toContain('店家詳情')
})

test.each(liveLocales)('%s has honest rescue guidance and independent adoption cross-links', locale => {
 const c=searchCopy[locale]
 const home=renderToStaticMarkup(<SearchCenter locale={locale}/>)
 expect(home).toContain(c.rescuePopular.replaceAll('&','&amp;'))
 expect(home).not.toContain('category=dog-park')
 const results=renderToStaticMarkup(<SearchPage locale={locale} search="?category=dog-park"/>)
 expect(results).toContain(c.rescueHint)
 expect(results).toContain('href="'+internalHref('adoption',locale)+'"')
 const adoption=renderToStaticMarkup(<AdoptionPage locale={locale}/>)
 expect(adoption).toContain('data-status="directory"')
 expect(adoption).toContain('https://animal.moa.gov.tw/Frontend/PublicShelter')
 expect(adoption).toContain(internalHref('search',locale)+'?category=rescue-shelter')
 expect(adoption).not.toContain('sc-results')
})

test('search translations preserve all locale keys',()=>{
 expect(Object.keys(searchCopy)).toEqual(Object.keys(localeSchema))
 for(const copy of Object.values(searchCopy)) expect(Object.keys(copy)).toEqual(Object.keys(searchCopy['zh-TW']))
})
