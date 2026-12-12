import { afterEach, expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SearchForm } from './SearchCenter'
import { searchCopy } from './search-copy'
import { emptyQuery, parseSearchQuery, searchParams, productionProvider, regions } from './search-contract'
import { search, LIST_FIELDS } from '../../functions/api/places/_service'
import type { Context } from '../../functions/api/places/_service'
// Phase 1: paid Google requests are disabled in production code (GOOGLE_PAID_REQUESTS_ENABLED=false).
// This file exercises the LEGACY service logic (filtering/admission/cost shape) with a mocked upstream, so it
// explicitly flips the constant for the test module only. See paid-google-disabled.test.tsx for the real behaviour.
vi.mock('../../functions/api/places/_quota', async importOriginal => ({ ...(await importOriginal<typeof import('../../functions/api/places/_quota')>()), GOOGLE_PAID_REQUESTS_ENABLED: true }))

afterEach(()=>vi.unstubAllGlobals())
const categories = ['hospital','stay','park','grooming','transport','restaurant']
test.each(categories)('%s country URLs and legacy empty URLs normalize without empty admin1',async category=>{
 for(const suffix of ['', '&admin1=', '&admin1=%20', '&city=', '&scope=country']) {
  const query = parseSearchQuery('?category='+category+suffix)
  expect(query).toMatchObject({scope:'country',countryCode:'TW',admin1:'',invalid:false})
  const params = new URLSearchParams(searchParams(query))
  expect(params.get('scope')).toBe('country'); expect(params.has('admin1')).toBe(false)
  expect(parseSearchQuery(params.toString())).toEqual(query)
 }
 const fetcher = vi.fn(async(_url:string)=>Response.json({records:[]})); vi.stubGlobal('fetch',fetcher)
 await productionProvider({...emptyQuery,scope:'country',category})
 expect(fetcher).toHaveBeenCalledTimes(2)
 expect(fetcher.mock.calls.map(([url])=>new URL(url,'https://example.test').pathname)).toEqual(['/api/places/search','/api/providers/search'])
 for(const [path] of fetcher.mock.calls) {
  const url = new URL(path,'https://example.test')
  expect(url.searchParams.get('scope')).toBe('country'); expect(url.searchParams.has('admin1')).toBe(false)
 }
 expect(new URLSearchParams(searchParams({...emptyQuery,scope:'country',category,admin1:'  '})).has('admin1')).toBe(false)
})
test.each(regions)('$id explicit and legacy city URLs remain strict',region=>{
 for(const prefix of ['', 'scope=admin1&']) {
  const query = parseSearchQuery('?'+prefix+'category=hospital&admin1='+encodeURIComponent(region.id))
  expect(query).toMatchObject({scope:'admin1',admin1:region.id,invalid:false})
  expect(new URLSearchParams(searchParams(query)).get('admin1')).toBe(region.id)
 }
})
test.each([
 'scope=country&category=sos', 'category=sos&admin1=', 'scope=admin1&category=hospital',
 'scope=country&admin1=臺北市', 'scope=country&city=臺北市', 'scope=world', 'scope=',
 'scope=country&scope=admin1', 'scope=country&countryCode=JP', 'scope=country&district=大安區',
])('invalid or ambiguous scope fails closed: %s',async params=>{
 const query = parseSearchQuery('?'+params)
 expect(query.invalid).toBe(true)
 expect(()=>searchParams(query)).toThrow('invalid_search_query')
 const upstream=vi.fn()
 const response=await search({request:new Request('https://example.test/api/places/search?'+params),env:{},waitUntil:()=>{}},upstream)
 expect(response.status).toBe(400); expect(upstream).not.toHaveBeenCalled()
})
test.each(['zh-TW','en-US'] as const)('%s general choices and SOS choices differ without empty admin1 submission',locale=>{
 const general=renderToStaticMarkup(<SearchForm locale={locale} initial={{...emptyQuery,category:'hospital'}}/>)
 expect(general).toContain(searchCopy[locale].countrySearch)
 expect(general).toContain(searchCopy[locale].countryHint)
 expect(general).toContain('name="scope" value="country"')
 expect(general).not.toContain('name="admin1"')
 expect(general).not.toMatch(/<button[^>]*disabled/)
 const sos=renderToStaticMarkup(<SearchForm locale={locale} initial={{...emptyQuery,category:'sos'}}/>)
 expect(sos).not.toContain(searchCopy[locale].countrySearch)
 expect(sos).toContain(searchCopy[locale].cityRequired)
 expect(sos).toMatch(/<button[^>]*disabled/)
 for(const region of regions) for(const html of [general,sos]) expect(html).toContain('value="'+region.id+'"')
})
test.each(categories)('%s country provider makes one bounded request and removes foreign / ambiguous locations',async category=>{
 const statement={bind:()=>statement,first:async<T,>()=>({count:1} as T),run:async()=>({})}
 const context:Context={request:new Request('https://example.test/api/places/search?scope=country&countryCode=TW&category='+category,{headers:{'CF-Connecting-IP':'192.0.2.1'}}),env:{GOOGLE_PLACES_API_KEY:'test-only',PLACES_ENABLED:'true',PLACES_GUARD:{prepare:()=>statement}},waitUntil:()=>{}}
 const place=(id:string,city:string,country='TW')=>({id,displayName:{text:'TEST'},formattedAddress:'TEST',types:category==='park'?['park']:['veterinary_care'],location:{latitude:25,longitude:121},addressComponents:[{shortText:country,types:['country']},{longText:city,types:['administrative_area_level_1']}]})
 const upstream=vi.fn(async(_input:RequestInfo|URL,options?:RequestInit)=>{
  const body=JSON.parse(String(options?.body))
  expect(body).toMatchObject({regionCode:'TW',languageCode:'zh-TW',pageSize:10,locationRestriction:{rectangle:{low:{latitude:20,longitude:118},high:{latitude:27,longitude:123}}}})
  expect(body.textQuery).toMatch(/^台灣 /)
  expect(body).not.toHaveProperty('pageToken')
  expect(new Headers(options?.headers).get('X-Goog-FieldMask')).toBe(LIST_FIELDS)
  return Response.json({places:[place('ChIJ_TEST_TAIPEI','臺北市'),place('ChIJ_TEST_KINMEN','金門縣'),place('ChIJ_TEST_FOREIGN','臺北市','JP'),place('ChIJ_TEST_UNKNOWN','unknown')],nextPageToken:'DO_NOT_FOLLOW'})
 })
 const response=await search(context,upstream)
 expect(response.status).toBe(200)
 expect((await response.json()).records.map((r:{location:{admin1:string}})=>r.location.admin1)).toEqual(['臺北市','金門縣'])
 expect(upstream).toHaveBeenCalledTimes(1)
})
