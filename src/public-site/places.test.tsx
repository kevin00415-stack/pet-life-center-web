import type { SearchRecord } from './search-contract'
import { searchCopy } from './search-copy'
import { describe,test,expect,vi,afterEach } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { search,detail,resolveCity,normalizePlace,LIST_FIELDS,SOS_LIST_FIELDS,DETAIL_FIELDS } from '../../functions/api/places/_service'
import type { Context } from '../../functions/api/places/_service'
import { isCurrent24hVerification,unverified24h,parsePlaceRoute,placesCopy } from './places-contract'
import { productionProvider,emptyQuery } from './search-contract'
import { ResultCard, SearchPage, SearchResults } from './SearchCenter'
import { PlaceDetails, PlaceWebsite, PlacePayments } from './PlaceDetails'
test.each(['zh-TW','en-US'] as const)('website missing, HTTP, HTTPS and unsafe states: %s',locale=>{
 const render=(value?:string)=>renderToStaticMarkup(<PlaceWebsite value={value} locale={locale}/>)
 expect(render()).toContain(locale==='zh-TW'?'店家未提供官方網站':'Business has not provided an official website')
 expect(render('https://example.test')).toContain('href="https://example.test/"')
 expect(render('http://example.test')).toContain('http://example.test/')
 expect(render('http://example.test')).not.toContain('href=')
 for(const value of ['javascript:alert(1)','https://user:pass@example.test','http://user:pass@example.test','invalid']) {
  expect(render(value)).not.toContain('href=')
  expect(render(value)).not.toContain(locale==='zh-TW'?'未提供':'not provided')
 }
 const loading=renderToStaticMarkup(<PlaceDetails id="ChIJTEST_NOT_REAL_PLACE" locale={locale}/>)
 expect(loading).not.toContain(locale==='zh-TW'?'未提供':'not provided')
})
const id='ChIJTEST_NOT_REAL_PLACE'
test.each(['zh-TW','en-US'] as const)('general list hides phone; details retrieve it: %s',locale=>{
 const row=normalizePlace(raw,'hospital',new Date().toISOString())!
 const list=renderToStaticMarkup(<ResultCard row={row} locale={locale}/>)
 expect(list).not.toContain(locale==='zh-TW'?'店家未提供電話':'Business has not provided a phone number')
 expect(list).not.toContain('<dt>'+(locale==='zh-TW'?'電話':'Phone')+'</dt>')
 expect(list).toContain(locale==='zh-TW'?'查看詳情':'View details')
 const details=renderToStaticMarkup(<ResultCard row={row} locale={locale} detail/>)
 expect(details).toContain(locale==='zh-TW'?'店家未提供電話':'Business has not provided a phone number')
 expect(details).toContain(locale==='zh-TW'?'店家未提供營業時間':'Business has not provided opening hours')
 const populated=renderToStaticMarkup(<ResultCard row={{...row,phone:'+886 2 1234 5678',hours:{'zh-TW':'09:00–18:00','en-US':'09:00–18:00'}}} locale={locale} detail/>)
 expect(populated).toContain('tel:+886212345678')
 expect(populated).toContain('09:00–18:00')
 expect(populated).not.toContain(locale==='zh-TW'?'店家未提供':'Business has not provided')
})
const raw = { id,displayName:{text:'測試動物醫院'},formattedAddress:'台灣臺北市測試路',types:['veterinary_care'],location:{latitude:25,longitude:121},addressComponents:[{shortText:'TW',types:['country']},{longText:'臺北市',types:['administrative_area_level_1']}] }
const request=(path:string)=>new Request('https://example.test/api/places/'+path,{headers:{'CF-Connecting-IP':'192.0.2.1'}})
function context(path:string,count=1): Context {
 const statement={bind:()=>statement,first:async()=>({count,place_id:id}),run:async()=>({})}
 return {request:request(path),env:{GOOGLE_PLACES_API_KEY:'test-only',PLACES_ENABLED:'true',PLACES_GUARD:{prepare:()=>statement as never}},waitUntil:()=>{}}
}
afterEach(()=>vi.unstubAllGlobals())
test.each(['zh-TW','en-US'] as const)('UX P0 preserves useful fields and attribution without technical rows: %s',locale=>{
 const row=normalizePlace({...raw,internationalPhoneNumber:'+886 2 1234 5678',attributions:[{provider:'Example provider',providerUri:'https://example.test/credit'}]},'hospital','2026-10-11T02:16:59.480Z')!
 for(const detailView of [false,true]) {
  const html=renderToStaticMarkup(<ResultCard row={row} locale={locale} detail={detailView}/>)
  for(const label of ['Place ID','座標','Coordinates','取得時間','Retrieved at','資料來源','Source']) expect(html).not.toContain('<dt>'+label+'</dt>')
  expect(html).not.toContain(row.fetchedAt)
  expect(html).not.toContain('25, 121')
  expect(html).toContain(raw.displayName.text)
  expect(html).toContain(raw.formattedAddress)
  expect(html).toContain(locale==='zh-TW'?'動物醫院':'Animal hospital')
  expect(html.includes('tel:+886212345678')).toBe(detailView)
  expect(html).toContain('Example provider')
  expect(html).toContain('href="https://example.test/credit"')
  expect(html).not.toContain(locale==='zh-TW'?'電話、營業時間':'Phone, opening hours')
 }
 expect(renderToStaticMarkup(<SearchPage locale={locale} search="?admin1=臺北市&category=hospital"/>)).not.toContain('alt="Google Maps"')
 expect(renderToStaticMarkup(<PlaceDetails locale={locale} id={id}/>)).not.toContain('alt="Google Maps"')
 for(const status of ['error','loading'] as const) {
  const html=renderToStaticMarkup(<SearchResults locale={locale} state={{status,records:[]}} retry={()=>{}}/>)
  expect(html).not.toContain(locale==='zh-TW'?'店家未提供電話':'Business has not provided a phone number')
 }
})
test.each([
 {internationalPhoneNumber:'+886 2 1234 5678',nationalPhoneNumber:'02 1234 5678',expected:'+886 2 1234 5678'},
 {nationalPhoneNumber:'02 1234 5678',expected:'02 1234 5678'},
 {internationalPhoneNumber:'  ',nationalPhoneNumber:'02 1234 5678',expected:'02 1234 5678'},
 {expected:undefined},
])('SOS list returns exact upstream phone or genuine absence in one request: $expected',async sample=>{
 const upstream=vi.fn(async(_input:RequestInfo|URL,options?:RequestInit)=>{
  expect(new Headers(options?.headers).get('X-Goog-FieldMask')).toBe(SOS_LIST_FIELDS)
  expect(JSON.parse(String(options?.body)).pageSize).toBe(10)
  return Response.json({places:[{...raw,...sample}]})
 })
 const response=await search(context('search?admin1=臺北市&category=sos'),upstream)
 expect(response.status).toBe(200)
 expect(response.headers.get('Cache-Control')).toBe('no-store')
 const data=await response.json()
 expect(data.records[0].phone).toBe(sample.expected)
 expect(upstream).toHaveBeenCalledTimes(1)
 expect(JSON.stringify(data)).not.toContain('test-only')
})
describe('Places production boundary',()=>{
 test('source and fetch metadata are explicit without inventing provider edit dates',()=>{
  const now='2026-10-09T04:00:00Z'
  const row=normalizePlace(raw,'hospital',now)!
  expect(row.fetchedAt).toBe(now)
  expect(row.updatedAt).toBe(now)
  expect(row.source.name['zh-TW']).toBe('Google Maps')
 })
 test('rejects upstream redirects without forwarding the API credential to another host',async()=>{
  const upstream=vi.fn(async(_input: RequestInfo | URL, options?: RequestInit)=>{
   expect(options?.redirect).toBe('manual')
   return new Response(null,{status:302,headers:{Location:'https://untrusted.example/'}})
  })
  const response=await search(context('search?admin1=臺北市&category=hospital'),upstream)
  expect(response.status).toBe(503)
  expect(await response.json()).toEqual({error:'source_unavailable'})
  expect(upstream).toHaveBeenCalledTimes(1)
  upstream.mockClear()
  expect((await detail(context(id),id,upstream)).status).toBe(503)
  expect(upstream).toHaveBeenCalledTimes(1)
 })
 test('V1.2.4 P1-03: no field mask contains a high-price (Enterprise/Atmosphere) SKU field',()=>{
  for (const mask of [LIST_FIELDS,SOS_LIST_FIELDS,DETAIL_FIELDS]) expect(mask).not.toMatch(/Phone|Hours|website|payment|price|rating|review/i)
  expect(SOS_LIST_FIELDS).toBe(LIST_FIELDS)
 })
 test('city uses explicit Taiwan components and fails closed for conflicting or missing region',()=>{
  expect(resolveCity(raw)).toBe('臺北市')
  expect(resolveCity({...raw,addressComponents:[]})).toBeNull()
  expect(resolveCity({...raw,addressComponents:[...raw.addressComponents,{longText:'新北市',types:['locality']}]})).toBeNull()
 })
 test('Google emergency candidate cannot become Guardian verification',()=>{
  const row=normalizePlace(raw,'sos',new Date().toISOString())!
  expect(row.verification24h).toEqual(unverified24h)
  expect(renderToStaticMarkup(<ResultCard row={row} locale="zh-TW"/>)).toContain(placesCopy['zh-TW'].candidate)
  expect(isCurrent24hVerification({...unverified24h,is24hVerified:true})).toBe(false)
  expect(isCurrent24hVerification({is24hVerified:true,verifiedAt:'2026-01-01',verificationSource:'review',verificationExpiresAt:'2026-01-02'},Date.parse('2026-02-01'))).toBe(false)
 })
 test('strict city removes fuzzy cross-city results',async()=>{
  const upstream=vi.fn(async()=>Response.json({places:[raw,{...raw,id:'ChIJTEST_OTHER_CITY',addressComponents:[{shortText:'TW',types:['country']},{longText:'新北市',types:['administrative_area_level_1']}]}]}))
  const response=await search(context('search?countryCode=TW&admin1=臺北市&category=sos'),upstream)
  expect(response.status).toBe(200)
  expect((await response.json()).records.map((r:{id:string})=>r.id)).toEqual([id])
  expect(upstream).toHaveBeenCalledTimes(1)
 })
 test.each(['search?city=臺北市&category=x','search?admin1=臺北市&category=park&nearby=true','search?admin1=臺北市&admin1=新北市&category=park','search?scope=admin1&category=park','search?scope=admin1&countryCode=TW&category=hospital&admin1=','search?category=sos&admin1=%20'])('invalid query never spends API calls: %s',async path=>{
  const upstream=vi.fn();expect((await search(context(path),upstream)).status).toBe(400);expect(upstream).not.toHaveBeenCalled()
 })
 test('missing secret, missing shared guard, and disabled service fail closed',async()=>{
  for(const env of [{},{GOOGLE_PLACES_API_KEY:'test-only',PLACES_ENABLED:'true'}]){
   const upstream=vi.fn();expect((await search({...context('search?admin1=臺北市&category=park'),env},upstream)).status).toBe(503);expect(upstream).not.toHaveBeenCalled()
  }
 })
 test('throttled and cross-origin requests never call Google',async()=>{
  const upstream=vi.fn(),limited=context('search?admin1=臺北市&category=park',7)
  expect((await search(limited,upstream)).status).toBe(429)
  const cross=context('search?admin1=臺北市&category=park');cross.request=new Request(cross.request,{headers:{Origin:'https://evil.test'}})
  expect((await search(cross,upstream)).status).toBe(403);expect(upstream).not.toHaveBeenCalled()
 })
 test('details retrieve expensive fields only from dedicated endpoint and do not leak upstream errors',async()=>{
  const upstream=vi.fn(async()=>Response.json({...raw,internationalPhoneNumber:'+886 2 1234 5678',websiteUri:'https://example.test'}))
  const response=await detail(context(id+'?category=hospital'),id,upstream)
  expect((await response.json()).record.phone).toBe('+886 2 1234 5678')
  const failure=await detail(context(id),id,async()=>{throw Error('SECRET')})
  expect(await failure.text()).not.toContain('SECRET')
 })
 test('production provider only calls same-origin proxy for complete explicit query',async()=>{
  const fetcher=vi.fn(async(_url:string,_options?:unknown)=>Response.json({records:[]}));vi.stubGlobal('fetch',fetcher)
  await productionProvider(emptyQuery);expect(fetcher).not.toHaveBeenCalled()
  await productionProvider({...emptyQuery,admin1:'臺北市',category:'hospital'})
  expect(fetcher.mock.calls[0]?.[0]).toMatch(/^\/api\/places\/search\?/)
 })
 test('detail routes accept only one safe place ID',()=>{
  expect(parsePlaceRoute('/en-US/places/'+id)?.locale).toBe('en-US')
  expect(parsePlaceRoute('/places/../../secret')).toBeNull()
  expect(parsePlaceRoute('/places/'+id+'/extra')).toBeNull()
 })
})

test.each(['hospital'])('Taipei %s provider contract returns records through proxy',async category=>{
 const fetcher=vi.fn(async(url:string)=>Response.json({records:url.startsWith('/api/providers/')?[]:[normalizePlace(raw,category as 'hospital'|'sos',new Date().toISOString())]}))
 vi.stubGlobal('fetch',fetcher)
 const records=await productionProvider({...emptyQuery,category,admin1:'臺北市'})
 expect(records).toHaveLength(1)
 expect(records[0].location.admin1).toBe('臺北市')
 const url=new URL(String(fetcher.mock.calls[0]?.[0]),'https://example.test')
 expect(url.pathname).toBe('/api/places/search')
 expect(url.searchParams.get('admin1')).toBe('臺北市')
})

test.each(['hospital','stay','park','grooming','transport','restaurant'])('general %s uses Pro mask with one search and no details',async category=>{
 const upstream=vi.fn(async(_url:RequestInfo|URL,options?:RequestInit)=>{
  expect(new Headers(options?.headers).get('X-Goog-FieldMask')).toBe(LIST_FIELDS)
  return Response.json({places:[raw]})
 })
 expect((await search(context('search?admin1=臺北市&category='+category),upstream)).status).toBe(200)
 expect(upstream).toHaveBeenCalledTimes(1)
})
test.each(['zh-TW','en-US'] as const)('payments true-only, missing omitted, SOS immediate phone: %s',locale=>{
 const value={acceptsCreditCards:true,acceptsDebitCards:true,acceptsCashOnly:false,acceptsNfc:true}
 const html=renderToStaticMarkup(<PlacePayments value={value} locale={locale}/>)
 for(const label of (locale==='zh-TW'?['付款方式','信用卡','簽帳金融卡','NFC 感應付款']:['Payment methods','Credit cards','Debit cards','NFC payments'])) expect(html).toContain(label)
 expect(html).not.toContain(locale==='zh-TW'?'僅收現金':'Cash only')
 expect(renderToStaticMarkup(<PlacePayments locale={locale}/>)).toBe('')
 expect(renderToStaticMarkup(<PlacePayments value={{acceptsCreditCards:false}} locale={locale}/>)).toBe('')
 const row=normalizePlace({...raw,internationalPhoneNumber:'+886 2 1234 5678'},'sos','2026-10-11')!
 const card=renderToStaticMarkup(<ResultCard row={row} locale={locale}/>)
 expect(card).toContain('tel:+886212345678')
 expect(card).toContain('https://www.google.com/maps/dir/')
 expect(card).toContain(locale==='zh-TW'?'出發前請電話確認':'Call before travelling')
 const general=renderToStaticMarkup(<ResultCard row={{...row,...{mainCategory:'medical',subCategory:'hospital'},hours:{'zh-TW':'HOURS_SENTINEL','en-US':'HOURS_SENTINEL'}}} locale={locale}/>)
 expect(general).not.toMatch(/tel:|HOURS_SENTINEL|Payment methods|付款方式/)
})
test('details request and preserve payment booleans and hours',async()=>{
 const upstream=vi.fn(async(_url:RequestInfo|URL,options?:RequestInit)=>{
  expect(new Headers(options?.headers).get('X-Goog-FieldMask')).toBe(DETAIL_FIELDS)
  return Response.json({...raw,paymentOptions:{acceptsCashOnly:true,acceptsCreditCards:false},regularOpeningHours:{weekdayDescriptions:['Monday: 09:00–18:00']}})
 })
 const data=await (await detail(context(id),id,upstream)).json()
 expect(data.record.paymentOptions).toEqual({acceptsCashOnly:true,acceptsCreditCards:false})
 expect(data.record.hours['zh-TW']).toContain('09:00–18:00')
 expect(upstream).toHaveBeenCalledTimes(1)
})

test('payment copy has locale parity and price level is not requested as payment',async()=>{
 const {placesCopy}=await import('./places-contract')
 expect(Object.keys(placesCopy['zh-TW']).sort()).toEqual(Object.keys(placesCopy['en-US']).sort())
 expect(DETAIL_FIELDS.split(',')).not.toContain('priceLevel')
 expect(placesCopy['zh-TW'].payment).toBe('付款方式')
})

// Active routes now use government registries; _service tests above cover retained legacy helpers only.
import { resourceSearch, governmentRecords, publicNoticeRecords, permitDate, onRequest as registryRoute } from '../../functions/api/places/search'
import { onRequest as retiredDetailRoute } from '../../functions/api/places/[placeId]'
import { governmentSources } from './search-contract'
// Phase 1: paid Google requests are disabled in production code (GOOGLE_PAID_REQUESTS_ENABLED=false).
// This file exercises the LEGACY service logic (filtering/admission/cost shape) with a mocked upstream, so it
// explicitly flips the constant for the test module only. See paid-google-disabled.test.tsx for the real behaviour.
vi.mock('../../functions/api/places/_quota', async importOriginal => ({ ...(await importOriginal<typeof import('../../functions/api/places/_quota')>()), GOOGLE_PAID_REQUESTS_ENABLED: true }))
const registryNow = new Date('2026-11-30T00:00:00Z')
const vetRegistryRow = { '縣市':'台北市', '字號':'TEST-LICENSE', '執照類別':'獸醫師', '狀態':'開業', '機構名稱':'測試動物醫院', '機構地址':'臺北市測試路1號', '機構電話':'(02)00000000', '負責獸醫':'DO_NOT_PUBLISH' }
const boardingRegistryRow = { ID:'TEST_ONLY', legaltype:'A010', legalname:'測試寄養', legaladdress:'臺北市測試路2號', busitem:'BC', state_flag:'N', validnum:'TEST-BOARDING-PERMIT', validdate:'2026/11/30 上午 12:00:00', own_name:'DO_NOT_PUBLISH', bos_name:'DO_NOT_PUBLISH' }
const registryRequest = (params:string, init?:RequestInit) => new Request('https://example.test/api/places/search?'+params,init)
test('government vet records require explicit open status and a license; private fields and Google IDs are omitted',()=>{
 const rows=governmentRecords([vetRegistryRow,{...vetRegistryRow,'狀態':'補發'},{...vetRegistryRow,'字號':''},{...vetRegistryRow,'執照類別':'unknown'},{...vetRegistryRow,'縣市':'unknown'}],'hospital',registryNow)
 expect(rows).toHaveLength(1);expect(rows[0].location.admin1).toBe('臺北市')
 expect(rows[0].registration?.licenseNumber).toBe('TEST-LICENSE')
 expect(rows[0].placeId).toBeUndefined();expect(rows[0].gps).toBeUndefined();expect(rows[0].is24hCandidate).toBeUndefined()
 expect(JSON.stringify(rows)).not.toContain('DO_NOT_PUBLISH')
 expect(rows[0].source.url).toBe('https://data.gov.tw/dataset/8705')
})
test('government duplicate removal preserves distinct licenses and addresses',()=>{
 const rows=governmentRecords([vetRegistryRow,vetRegistryRow,{...vetRegistryRow,'字號':'OTHER'},{...vetRegistryRow,'機構地址':'臺北市另一地址'}],'hospital',registryNow)
 expect(rows).toHaveLength(3);expect(new Set(rows.map(row=>row.id)).size).toBe(3)
})
test('boarding requires operating status, boarding permission, and inclusive valid expiry on Taiwan date',()=>{
 const rows=governmentRecords([boardingRegistryRow,...['P','S','B','X'].map(state_flag=>({...boardingRegistryRow,state_flag})),{...boardingRegistryRow,busitem:'AB'},{...boardingRegistryRow,busitem:'UNKNOWN_C'},{...boardingRegistryRow,validdate:'2026/11/29 上午 12:00:00'},{...boardingRegistryRow,validdate:'2026/2/30 上午 12:00:00'},{...boardingRegistryRow,validnum:''}],'pet-boarding',registryNow)
 expect(rows).toHaveLength(1);expect(rows[0].registration?.expiresOn).toBe('2026-11-30')
 expect(rows[0].phone).toBeUndefined();expect(JSON.stringify(rows)).not.toContain('DO_NOT_PUBLISH')
 expect(governmentRecords([boardingRegistryRow],'pet-boarding',new Date('2026-11-30T16:00:00Z'))).toEqual([])
})
test.each(['2026/2/30','2026/13/1','invalid','2026-11/30','2026/0/10'])('invalid permit date fails closed: %s',value=>expect(permitDate(value)).toBeNull())
test('leap day and single-digit permit dates normalize without a local machine timezone assumption',()=>{
 expect(permitDate('2028/2/29 上午 12:00:00')).toBe('2028-02-29')
 expect(permitDate('2026/9/1 上午 12:00:00')).toBe('2026-09-01')
 expect(permitDate('2029-09-10T00:00:00')).toBe('2029-09-10')
 expect(governmentRecords([{...boardingRegistryRow,validdate:'2029-09-10T00:00:00'}],'pet-boarding',registryNow)).toHaveLength(1)
})
test('government route fetches only a fixed public export; keyword and city stay out of the upstream request',async()=>{
 const upstream=vi.fn(async(input:RequestInfo|URL,options?:RequestInit)=>{
  expect(String(input)).toBe(governmentSources.hospital.endpoint);expect(String(input)).not.toContain('PRIVATE_QUERY')
  expect(options?.redirect).toBe('manual');expect(new Headers(options?.headers).has('X-Goog-Api-Key')).toBe(false)
  return Response.json([vetRegistryRow,{...vetRegistryRow,'縣市':'新北市'}])
 })
 const response=await resourceSearch(registryRequest('category=hospital&scope=admin1&admin1='+encodeURIComponent('臺北市')),upstream)
 expect(response.status).toBe(200);expect(response.headers.get('Cache-Control')).toBe('no-store')
 const data=await response.json();expect(data.records).toHaveLength(1);expect(upstream).toHaveBeenCalledTimes(1)
 const query=await resourceSearch(registryRequest('category=hospital&scope=country&q=PRIVATE_QUERY'),upstream)
 expect((await query.json()).records).toEqual([])
})
test.each(['park','grooming','pet-friendly-stay','home-care','rescue-shelter','transport','restaurant','supplies','training','photography','pet-memorial'] as const)('public notices for %s are searchable without Google or external queries',async category=>{
 const upstream=vi.fn();const response=await resourceSearch(registryRequest('category='+category+'&scope=country'),upstream)
 expect(response.status).toBe(200);const {records}=await response.json();expect(records.length).toBeGreaterThan(0)
 expect(records.every((r:SearchRecord)=>r.searchCategory===category && r.publication && r.source.url?.startsWith('https://'))).toBe(true)
 expect(upstream).not.toHaveBeenCalled()
})
test.each(['category=hospital&countryCode=JP','category=hospital&admin1=unknown','category=hospital&url=https://evil.test','category=hospital&category=hospital','category=hospital&q='+('x'.repeat(101))])('government trust boundary rejects invalid input without upstream: %s',async params=>{
 const upstream=vi.fn();expect((await resourceSearch(registryRequest(params),upstream)).status).toBe(400);expect(upstream).not.toHaveBeenCalled()
})
test('government route rejects cross-origin and non-GET requests without spending upstream calls',async()=>{
 const upstream=vi.fn()
 expect((await resourceSearch(registryRequest('category=hospital',{method:'POST'}),upstream)).status).toBe(405)
 expect((await resourceSearch(registryRequest('category=hospital',{headers:{Origin:'https://evil.test'}}),upstream)).status).toBe(403)
 expect(upstream).not.toHaveBeenCalled()
})
test.each([{},[null],[{}],'not an array'])('malformed government source is an error, never a fabricated zero result: %j',async payload=>{
 const response=await resourceSearch(registryRequest('category=hospital'),async()=>Response.json(payload))
 expect(response.status).toBe(503);expect(await response.text()).not.toContain('DO_NOT_PUBLISH')
})
test('old Google detail endpoint is gone and active search route accepts no Google configuration',async()=>{
 expect((await retiredDetailRoute()).status).toBe(410)
 // V1.3.4: the public route reads the deployed snapshot only. It must answer 200 WITHOUT any outgoing request
 // (government or Google), and Google configuration present in the environment is still ignored.
 const upstream=vi.fn(async(_input:RequestInfo|URL)=>Response.json([vetRegistryRow]));vi.stubGlobal('fetch',upstream)
 const { buildSnapshot }=await import('../../functions/api/places/gov-snapshot-contract');const { resetSnapshotMemoryForTests }=await import('../../functions/api/places/gov-snapshot-reader');resetSnapshotMemoryForTests()
 const snapshot=await buildSnapshot('hospital',governmentRecords([vetRegistryRow],'hospital',new Date()),{rawRows:1,upstreamFetchedAt:new Date().toISOString(),publishedAt:new Date().toISOString()})
 const env={ASSETS:{fetch:async()=>Response.json(snapshot)},PLACES_ENABLED:'true',GOOGLE_PLACES_API_KEY:'must-be-ignored'}
 const response=await registryRoute({request:registryRequest('category=hospital'),env} as never)
 expect(response.status).toBe(200)
 expect((await response.json() as {records:unknown[]}).records).toHaveLength(1)
 expect(upstream).not.toHaveBeenCalled()
})
test.each(['zh-TW','en-US'] as const)('%s government list card keeps only name, phone, address and source link',locale=>{
 const row=governmentRecords([boardingRegistryRow],'pet-boarding',registryNow)[0]
 const html=renderToStaticMarkup(<ResultCard row={row} locale={locale}/>)
 expect(html).toContain(row.name[locale]);expect(html).toContain(row.address[locale])
 expect(html).toContain('<dt>'+searchCopy[locale].phone+'</dt>');expect(html).toContain(searchCopy[locale].unknown)
 expect(html).toContain('https://data.gov.tw/dataset/97070');expect(html).toContain('>'+searchCopy[locale].source+'</a>')
 expect(html).not.toContain('TEST-BOARDING-PERMIT');expect(html).not.toContain('2026-11-30')
 expect(html).not.toMatch(/\/places\/|business-hours-label|w2-actions/) // V1.2.4 P1-02: free Google/Apple Maps direction links are the only maps hosts allowed
 expect(html.match(/https:\/\/(www\.google\.com\/maps\/dir\/|maps\.apple\.com\/)/g)).toHaveLength(2)
})
test.each(['zh-TW','en-US'] as const)('%s public park category is enabled with its source and loading state',locale=>{
 const html=renderToStaticMarkup(<SearchPage locale={locale} search="?category=park&scope=country"/>)
 expect(html).toContain('opendata.tycg.gov.tw/datalist/')
 expect(html).toContain(searchCopy[locale].loading)
 expect(html).toMatch(/value="park" selected=""/)
 expect(html).not.toContain('data-government-coverage="true"')
})
test('large government result sets retain total count and a show-more control instead of silent truncation',()=>{
 const row=governmentRecords([vetRegistryRow],'hospital',registryNow)[0]
 const html=renderToStaticMarkup(<SearchResults locale="en-US" state={{status:'ready',records:Array.from({length:51},(_,i)=>({...row,id:String(i)}))}} retry={()=>{}}/>)
 expect(html.match(/class="sc-result"/g)).toHaveLength(50);expect(html).toContain('51');expect(html).toContain('Show more')
})

test('government route rejects redirects using the Cloudflare-compatible manual mode',async()=>{
 const upstream=vi.fn(async(_input:RequestInfo|URL,options?:RequestInit)=>{
  expect(options?.redirect).toBe('manual')
  return new Response(null,{status:302,headers:{Location:'https://untrusted.example/'}})
 })
 expect((await resourceSearch(registryRequest('category=hospital'),upstream)).status).toBe(503)
 expect(upstream).toHaveBeenCalledTimes(1)
})

test('public retail snapshots exclude closed registrations and retain the actual business number',()=>{
 const rows=publicNoticeRecords('supplies')
 expect(rows).toHaveLength(12293)
 expect(rows.some(r=>r.registration?.licenseNumber==='00051980')).toBe(false)
 expect(rows.every(r=>/^\d{8}$/.test(r.registration!.licenseNumber))).toBe(true)
})
test('public notices preserve city and keyword filters without widening to unavailable regions',async()=>{
 const req=registryRequest('category=park&scope=admin1&admin1='+encodeURIComponent('臺北市'))
 const {records}=await (await resourceSearch(req,vi.fn())).json();expect(records).toEqual([])
 const absent=await resourceSearch(registryRequest('category=park&scope=country&q=TEST_NONEXISTENT_PARK'),vi.fn())
 expect((await absent.json()).records).toEqual([])
})
test.each(['zh-TW','en-US'] as const)('%s public card removes duplicate notices and uses one source link',locale=>{
 const row=publicNoticeRecords('home-care')[0]
 const html=renderToStaticMarkup(<ResultCard row={row} locale={locale}/>)
 expect(html).toContain(row.name[locale]);expect(html).toContain(row.address[locale]);expect(html).toContain('data.gcis.nat.gov.tw')
 expect(html.match(/target="_blank"/g)).toHaveLength(3) // one source link + Google Maps + Apple Maps directions (V1.2.4 P1-02)
 expect(html).not.toContain('83799298');expect(html).not.toContain(row.publication![locale]);expect(html).not.toContain(row.fetchedAt!)
 expect(html).not.toContain('fluv.com');expect(html).not.toContain('w2-actions');expect(html).not.toContain(placesCopy[locale].verified)
})
test('night notices require a unique currently open government registration, without certifying 24-hour service',async()=>{
 const notice=publicNoticeRecords('sos')[0]
 const vet={...vetRegistryRow,'機構名稱':notice.name['zh-TW'],'機構地址':'臺北市更新後地址'}
 const response=await resourceSearch(registryRequest('category=sos&scope=admin1&admin1='+encodeURIComponent('臺北市')),async()=>Response.json([vet]))
 expect(response.status).toBe(200);const {records}=await response.json();expect(records).toHaveLength(1)
 expect(records[0].registration.licenseNumber).toBe('TEST-LICENSE');expect(records[0].address['zh-TW']).toBe('臺北市更新後地址')
 expect(records[0].is24hCandidate).toBe(true);expect(records[0].is24h).toBeUndefined();expect(records[0].verification24h).toBeUndefined()
 const closed=await resourceSearch(registryRequest('category=sos&scope=admin1&admin1='+encodeURIComponent('臺北市')),async()=>Response.json([{...vet,'狀態':'歇業'}]))
 expect((await closed.json()).records).toEqual([])
 const ambiguous=await resourceSearch(registryRequest('category=sos&scope=admin1&admin1='+encodeURIComponent('臺北市')),async()=>Response.json([vet,{...vet,'字號':'OTHER'}]))
 expect((await ambiguous.json()).records).toEqual([])
})

test.each(['zh-TW','en-US'] as const)('%s all fourteen public categories render two fields and one source link',locale=>{
 const samples=[governmentRecords([vetRegistryRow],'hospital',registryNow)[0],governmentRecords([boardingRegistryRow],'pet-boarding',registryNow)[0],...(['sos','pet-friendly-stay','home-care','rescue-shelter','grooming','transport','restaurant','supplies','training','photography','pet-memorial','park'] as const).map(category=>publicNoticeRecords(category)[0])]
 expect(samples).toHaveLength(14)
 for(const row of samples){
  const html=renderToStaticMarkup(<ResultCard row={row} locale={locale}/>)
  expect(html.match(/<dt>/g)).toHaveLength(2);expect(html).toContain('<dt>'+searchCopy[locale].phone+'</dt>');expect(html).toContain('<dt>'+searchCopy[locale].address+'</dt>')
  const i=samples.indexOf(row)
  // Fixed expectations (independent of navigationLinks): every sample has a name and either a street address or a city,
  // so each card has exactly 3 external links = 1 source + Google Maps + Apple Maps. Samples 7,8,11,13 have no street address
  // (transport / restaurant / photography / park) and must be labelled as an approximate map SEARCH, never as directions.
  expect(html.match(/target="_blank"/g)).toHaveLength(3);expect(html).toContain('>'+searchCopy[locale].source+'</a>')
  const approximateLabel=locale==='zh-TW'?'地圖搜尋（位置僅供參考）':'Map search (approximate location)', directionsLabel=locale==='zh-TW'?'導航':'Directions'
  const googleLabel=locale==='zh-TW'?'Google 地圖':'Google Maps', appleLabel=locale==='zh-TW'?'Apple 地圖':'Apple Maps'
  const approximate=[7,8,11,13].includes(i)
  expect(html.match(new RegExp((approximate?approximateLabel:directionsLabel).replace(/[()]/g,'\\$&')+' · ('+googleLabel+'|'+appleLabel+')</a>','g'))).toHaveLength(2)
  expect(html.includes(approximateLabel)).toBe(approximate)
  expect(html.match(/https:\/\/www\.google\.com\/maps\//g)).toHaveLength(1);expect(html.match(/https:\/\/maps\.apple\.com\//g)).toHaveLength(1)
  expect(html.includes('/maps/search/?api=1')).toBe(approximate);expect(html.includes('/maps/dir/?api=1')).toBe(!approximate)
  if(i===0)expect(html).toContain('https://www.google.com/maps/dir/?api=1&amp;destination=%E8%87%BA%E5%8C%97%E5%B8%82%E6%B8%AC%E8%A9%A6%E8%B7%AF1%E8%99%9F')
  if(i===8)expect(html).toContain('https://www.google.com/maps/search/?api=1&amp;query=%E6%9C%88%E5%85%89%E8%B3%9E%E8%8C%B6%E6%95%85%E4%BA%8B%E9%A4%A8%20%E8%87%BA%E5%8C%97%E5%B8%82%E6%96%87%E5%B1%B1%E5%8D%80')
  expect(html).not.toContain('w2-actions')
 }
 const unsafe={...samples[0],source:{...samples[0].source,url:'javascript:alert(1)'}}
 expect(renderToStaticMarkup(<ResultCard row={unsafe} locale={locale}/>)).not.toContain('href="javascript:')
})
