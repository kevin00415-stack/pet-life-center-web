import { afterEach, expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import W1Website from './W1Website'
import { SearchForm, SearchPage } from './SearchCenter'
import { isParkPlace, normalizePlace, search, detail, LIST_FIELDS } from '../../functions/api/places/_service'
import type { Context } from '../../functions/api/places/_service'
import { businessInfoStatus, businessInfoBlockers } from './business-info'
// Phase 1: paid Google requests are disabled in production code (GOOGLE_PAID_REQUESTS_ENABLED=false).
// This file exercises the LEGACY service logic (filtering/admission/cost shape) with a mocked upstream, so it
// explicitly flips the constant for the test module only. See paid-google-disabled.test.tsx for the real behaviour.
vi.mock('../../functions/api/places/_quota', async importOriginal => ({ ...(await importOriginal<typeof import('../../functions/api/places/_quota')>()), GOOGLE_PAID_REQUESTS_ENABLED: true }))

afterEach(()=>vi.unstubAllEnvs())
const park = { id:'TEST_ONLY_PARK', displayName:{text:'合成公園測試'}, formattedAddress:'TEST ONLY', types:['dog_park','park'], location:{latitude:25,longitude:121}, addressComponents:[{shortText:'TW',types:['country']},{longText:'臺北市',types:['administrative_area_level_1']}] }
test.each([['park'],['dog_park'],['hiking_area'],['national_park'],['state_park'],['picnic_ground']])('accepts outdoor evidence %s',type=>{
 expect(normalizePlace({...park,types:[type]},'park','TEST')?.searchCategory).toBe('park')
})
test.each([[],['pet_store'],['pet_grooming'],['store'],['shopping_mall'],['point_of_interest'],['park','pet_store'],['dog_park','store'],['park','pet_groomer'],['park','clothing_store']])('rejects same-name retail or missing outdoor evidence %j',(...types)=>{
 expect(isParkPlace(types)).toBe(false)
 expect(normalizePlace({...park,types,displayName:{text:'寵物公園某某店'}},'park','TEST')).toBeNull()
})
function ctx(path:string):Context {
 const statement={bind:()=>statement,first:async<T,>()=>({count:1,place_id:park.id} as T),run:async()=>({})}
 return {request:new Request('https://example.test/api/places/'+path,{headers:{'CF-Connecting-IP':'192.0.2.1'}}),env:{PLACES_ENABLED:'true',GOOGLE_PLACES_API_KEY:'TEST_ONLY',PLACES_GUARD:{prepare:()=>statement}},waitUntil:()=>{}}
}
test('park filters upstream retail while retaining one Pro request and rescue semantics',async()=>{
 const fetcher=vi.fn(async(_url:RequestInfo|URL,init?:RequestInit)=>{
  expect(new Headers(init?.headers).get('X-Goog-FieldMask')).toBe(LIST_FIELDS)
  expect(JSON.parse(String(init?.body))).toMatchObject({pageSize:10,textQuery:'台灣 狗狗運動公園 寵物活動公園 dog park'})
  return Response.json({places:[park,{...park,id:'TEST_RETAIL',displayName:{text:'寵物公園品牌店'},types:['pet_store','store']}]})
 })
 const res=await search(ctx('search?category=park&scope=country'),fetcher)
 expect((await res.json()).records.map((r:{id:string})=>r.id)).toEqual([park.id])
 expect(fetcher).toHaveBeenCalledTimes(1)
 expect(normalizePlace({...park,types:[]},'rescue-shelter','TEST')?.searchCategory).toBe('rescue-shelter')
})
test('previously admitted retail cannot bypass park filter through details',async()=>{
 const res=await detail(ctx(park.id+'?category=park'),park.id,async()=>Response.json({...park,types:['pet_store']}))
 expect(res.status).toBe(404)
})
test.each(['zh-TW','en-US'] as const)('%s platform CTA, Guardian preservation, public search order',locale=>{
 vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED','true')
 const prefix=locale==='en-US'?'/en-US':''
 const home=renderToStaticMarkup(<W1Website pathname={prefix||'/'}/>)
 const hero = home.match(/<section[^>]+data-section="hero"[^>]*>(.*?)<\/section>/s)?.[1]
 expect(hero).toContain(`href="${prefix}/search">${locale==='zh-TW'?'找毛孩服務':'Find pet services'}</a>`)
 expect(home).toContain('id="search-center"')
 expect(home).toContain('Pet Life Center')
 expect(home).toContain('platform-hero-visual')
 expect(home).toContain('home-pet-portrait.jpg')
 const nav=home.match(/<nav class="sc-popular"[^>]*>(.*?)<\/nav>/s)![1]
 for(const category of ['pet-boarding','pet-friendly-stay','park'])expect(nav).toContain('category='+category)
 expect(nav).not.toContain('lost-pet')
 const product=renderToStaticMarkup(<W1Website pathname={prefix+'/guardian'}/>)
 for(const section of ['hero','services','features','why','community','download'])expect(product).toContain('data-section="'+section+'"')
 const form=renderToStaticMarkup(<SearchForm locale={locale}/>)
 expect(form.indexOf('name="category"')).toBeLessThan(form.indexOf('value="臺北市"'))
 expect(form.indexOf('value="臺北市"')).toBeLessThan(form.indexOf('name="q"'))
 expect(form).not.toContain('<select name="countryCode"')
 expect(form).toContain('type="hidden" name="countryCode" value="TW"')
 expect(form).toContain('role="status"')
 const sos=renderToStaticMarkup(<SearchPage locale={locale} search="?category=sos&scope=admin1&admin1=臺北市"/>)
 expect(sos).toContain('class="sc-panel sc-refine"')
 expect(sos).not.toContain('<details open')
})
test('missing business details stay blocked and are never invented',()=>{
 expect(businessInfoStatus).toBe('BLOCKED_BY_BUSINESS_INFO')
 expect(businessInfoBlockers).toHaveLength(5)
 for(const path of ['/support','/privacy','/terms']){
  const html=renderToStaticMarkup(<W1Website pathname={path}/>)
  expect(html).toContain('data-business-status="BLOCKED_BY_BUSINESS_INFO"')
  expect(html).toContain('mailto:service@mcjcpet.com.tw')
 }
})
