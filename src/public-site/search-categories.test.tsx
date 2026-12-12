import { afterEach, expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { categories, parseSearchQuery, regions, searchParams, visibleCategoryIds } from './search-contract'
import { SearchCenter, popularCategoryIds, ResultCard } from './SearchCenter'
import { ServiceDirectory } from './ServiceDirectory'
import { adoptionCopy, adoptionSources } from './AdoptionPage'
import W1Website from './W1Website'
import { internalHref, liveLocales, localeSchema, resolveRoute } from './routes'
import { searchCopy } from './search-copy'
import { search, LIST_FIELDS } from '../../functions/api/places/_service'
import type { Context } from '../../functions/api/places/_service'

afterEach(()=>vi.unstubAllEnvs())
test.each(['home-care','rescue-shelter','pet-memorial'] as const)('%s supports Taiwan and all 22 cities with stable mapping',category=>{
 for(const city of ['',...regions.map(r=>r.id)]) {
  const query=parseSearchQuery('?category='+category+(city?'&scope=admin1&admin1='+encodeURIComponent(city):'&scope=country'))
  expect(query.invalid).toBe(false)
  expect(parseSearchQuery(searchParams(query))).toEqual(query)
 }
 expect(categories[category].mainCategory).toBe('life')
})
test('legacy park mapping survives without duplicating the visible catalogue',()=>{
 expect(categories['rescue-shelter']).not.toEqual(categories.park)
 expect(parseSearchQuery('?category=dog-park').category).toBe('rescue-shelter')
 expect(parseSearchQuery('?category=park').invalid).toBe(false)
 expect(visibleCategoryIds).toContain('park')
 expect(visibleCategoryIds).toHaveLength(14)
 expect(parseSearchQuery('?category=adoption').invalid).toBe(true)
})
test.each([
 ['home-care','','寵物到府照護'],['rescue-shelter','臺北市','動物收容所 犬貓救援 認養'],['pet-memorial','桃園市','寵物火化 寵物生命紀念'],['park','臺北市','狗狗運動公園 寵物活動公園 dog park'],
])('%s uses one text query, preserves cost and strict geographic filtering',async(category,city,term)=>{
 const statement={bind:()=>statement,first:async<T,>()=>({count:1} as T),run:async()=>({})}
 const ctx:Context={request:new Request('https://example.test/api/places/search?category='+category+(city?'&scope=admin1&admin1='+encodeURIComponent(city):'&scope=country'),{headers:{'CF-Connecting-IP':'192.0.2.1'}}),env:{GOOGLE_PLACES_API_KEY:'test-only',PLACES_ENABLED:'true',PLACES_GUARD:{prepare:()=>statement}},waitUntil:()=>{}}
 const place=(id:string,admin1:string,country='TW')=>({id,types:['park'],displayName:{text:'TEST'},formattedAddress:'TEST',location:{latitude:25,longitude:121},addressComponents:[{shortText:country,types:['country']},{longText:admin1,types:['administrative_area_level_1']}]})
 const upstream=vi.fn(async(_url:RequestInfo|URL,init?:RequestInit)=>{
  const body=JSON.parse(String(init?.body))
  expect(body.textQuery).toBe(['台灣',city,term].filter(Boolean).join(' '))
  expect(body).not.toHaveProperty('includedType');expect(body).not.toHaveProperty('strictTypeFiltering')
  expect(body.pageSize).toBe(10)
  expect(new Headers(init?.headers).get('X-Goog-FieldMask')).toBe(LIST_FIELDS)
  return Response.json({places:[place('ChIJ_TEST_MATCH',city||'臺北市'),place('ChIJ_TEST_OTHER','金門縣'),place('ChIJ_TEST_FOREIGN',city||'臺北市','JP')]})
 })
 const response=await search(ctx,upstream)
 expect(response.status).toBe(200);expect(upstream).toHaveBeenCalledTimes(1)
 const {records}=await response.json();expect(records).toHaveLength(city?1:2)
 expect(records[0]).toMatchObject(categories[category as keyof typeof categories])
 const html=renderToStaticMarkup(<ResultCard row={records[0]} locale="zh-TW"/>)
 expect(html).not.toContain('tel:');expect(html).not.toContain('<dt>電話</dt>')
 expect(html).toContain('?category='+category)
})
test.each(liveLocales)('%s eight popular entries, sixteen directory entries, adoption route and honest availability',locale=>{
 vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED','true')
 expect(popularCategoryIds).toEqual(['sos','hospital','pet-boarding','home-care','rescue-shelter','grooming','pet-friendly-stay','park'])
 const home=renderToStaticMarkup(<SearchCenter locale={locale}/>)
 expect(home).toContain(searchCopy[locale].allServices)
 const popular=home.match(/<nav class="sc-popular"[^>]*>(.*?)<\/nav>/s)![1]
 expect(popular.match(/<a /g)).toHaveLength(8)
 expect(popular).not.toContain('pet-memorial');expect(popular).not.toContain('/adoption')
 const directory=renderToStaticMarkup(<ServiceDirectory locale={locale}/>)
 expect(directory.match(/<a /g)).toHaveLength(16)
 expect(directory).toContain(internalHref('adoption',locale))
 const adoption=renderToStaticMarkup(<W1Website pathname={internalHref('adoption',locale)}/>)
 expect(resolveRoute(internalHref('adoption',locale)).key).toBe('adoption')
 expect(adoption).toContain(adoptionCopy[locale].intro)
 expect(adoption).not.toMatch(/<form|<input|sc-result/)
 expect(resolveRoute(internalHref('adoption',locale)+'/missing').key).toBeNull()
 expect(adoptionSources.filter(s=>s.url).map(s=>s.url)).toEqual(['https://animal.moa.gov.tw/Frontend/PublicShelter'])
})
test('adoption copy has seven-locale key parity with English reserved-language fallback',()=>{
 expect(Object.keys(adoptionCopy)).toEqual(Object.keys(localeSchema))
 for(const c of Object.values(adoptionCopy)) expect(Object.keys(c)).toEqual(Object.keys(adoptionCopy['zh-TW']))
})

// Phase 1: paid Google requests are disabled in production code (GOOGLE_PAID_REQUESTS_ENABLED=false).
// This file exercises the LEGACY service logic (filtering/admission/cost shape) with a mocked upstream, so it
// explicitly flips the constant for the test module only. See paid-google-disabled.test.tsx for the real behaviour.
vi.mock('../../functions/api/places/_quota', async importOriginal => ({ ...(await importOriginal<typeof import('../../functions/api/places/_quota')>()), GOOGLE_PAID_REQUESTS_ENABLED: true }))
