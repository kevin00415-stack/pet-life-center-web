import { countryConfigs, enabledCountries, resolveCountryConfig, nearbyConfig } from './location-contract'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { filterRecords, emptyQuery, parseSearchQuery, runSearch, productionRecords, regions, regionCoverage, navigationUrl, safeSourceUrl, phoneUrl, searchParams } from './search-contract'
import type { SearchRecord } from './search-contract'
import { SearchResults, ResultCard, SearchForm, SearchPage } from './SearchCenter'
import { searchCopy, searchTranslationStatus } from './search-copy'
import { localeSchema, resolveRoute } from './routes'
import W1Website from './W1Website'

beforeEach(() => vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED', 'true'))
afterEach(() => vi.unstubAllEnvs())

// Synthetic test fixtures: never imported by production modules.
const text = (s: string) => ({'zh-TW':s,'en-US':s})
const row: SearchRecord = { id:'fixture-1', name:text('TEST Hospital'), mainCategory:'medical', subCategory:'hospital', location:{countryCode:'TW',admin1:'臺北市',admin2:'大安區'}, address:text('TEST address'), phone:'02-0000-0000', is24h:true, services:[text('TEST care')], source:{name:text('TEST source'),url:'https://example.test/source'}, gps:{lat:25,lng:121}, distanceKm:0, updatedAt:'2026-10-08', fixture:true }
const records = [row,{...row,id:'fixture-2',location:{...row.location,admin2:'信義區'}},{...row,id:'fixture-3',location:{...row.location,admin1:'新北市'}},{...row,id:'fixture-4',subCategory:'stay',mainCategory:'life'}, {...row,id:'fixture-5',is24h:false}]
describe('Search Center P0',()=>{
 test('strict city filter includes all districts but never another city',()=>{
  const result=filterRecords(records,{...emptyQuery,category:'hospital',admin1:'台北市'})
  expect(result.map(r=>r.id)).toEqual(['fixture-1','fixture-2','fixture-5'])
  expect(filterRecords(records,{...emptyQuery,admin1:'澎湖縣'})).toEqual([])
  expect(filterRecords(records,{...emptyQuery,admin1:'臺北'})).toEqual([])
 })
 test('SOS requires medical classification and explicit 24-hour availability',()=>{
  expect(filterRecords(records,{...emptyQuery,category:'sos',admin1:'臺北市'}).map(r=>r.id)).toEqual(['fixture-1','fixture-2'])
 })
 test('all keyword tokens must match; empty result stays empty',()=>{
  expect(filterRecords(records,{...emptyQuery,admin1:'臺北市',q:'hospital care'})).toHaveLength(4)
  expect(filterRecords(records,{...emptyQuery,q:'hospital absent'})).toEqual([])
 })
 test.each(['?category=unknown','?city=unknown','?district=大安區','?city=臺北市&city=新北市','?category=hospital&category=stay'])('invalid URL fails closed: %s',search=>{
  const query=parseSearchQuery(search)
  expect(query.invalid).toBe(true)
  expect(filterRecords(records,query)).toEqual([])
 })
 test('V1.3.1 district narrows a city search by address text; never without a city, never widening',()=>{
  const ok=parseSearchQuery('?category=hospital&scope=admin1&admin1=臺北市&district=大安區')
  expect(ok.invalid).toBe(false);expect(ok.district).toBe('大安區')
  expect(parseSearchQuery(searchParams(ok)).district).toBe('大安區')
  for(const bad of ['?district=大安區','?category=hospital&district=大安區','?category=hospital&scope=admin1&admin1=臺北市&district=大安區&district=信義區','?category=hospital&scope=admin1&admin1=臺北市&district=<b>','?category=hospital&scope=admin1&admin1=臺北市&district=大安路']) expect(parseSearchQuery(bad).invalid).toBe(true)
  const rows=[{...records[0],address:{'zh-TW':'臺北市大安區測試路1號','en-US':'1 Test Rd'}},{...records[0],id:'x2',address:{'zh-TW':'臺北市信義區測試路2號','en-US':'2 Test Rd'}},{...records[0],id:'x3',address:{'zh-TW':'','en-US':'no address'}}] as typeof records
  const city={...ok,district:undefined}
  expect(filterRecords(rows,city).length).toBeGreaterThanOrEqual(filterRecords(rows,ok).length)
  expect(filterRecords(rows,ok).map(r=>r.id)).toEqual([rows[0].id])
 })
 test('queries round-trip and preserve unicode',()=>{
  const query={...emptyQuery,category:'hospital',admin1:'臺北市',q:'貓 & dog'}
  expect(parseSearchQuery(searchParams(query))).toEqual({...query,scope:'admin1',invalid:false})
 })
 test('production has no fixtures or data; adapter rejects test-only rows',async()=>{
  expect(productionRecords).toEqual([])
  expect(await runSearch(emptyQuery)).toEqual([])
  expect(await runSearch(emptyQuery,async()=>records)).toEqual([])
  await expect(runSearch({...emptyQuery,admin1:'臺北市'},async()=>{throw Error('test failure')})).rejects.toThrow('test failure')
 })
 test('22 cities are complete for Taiwan admin1',()=>{
  expect(regions).toHaveLength(22);expect(new Set(regions.map(r=>r.id)).size).toBe(22)
  expect(regionCoverage.level).toBe('admin1')
  expect(regions.every(r=>r.name['en-US'] && r.name['zh-TW'])).toBe(true)
 })
 test('all locale keys match; only Chinese and English are claimed translated',()=>{
  expect(Object.keys(searchCopy)).toEqual(Object.keys(localeSchema))
  for(const c of Object.values(searchCopy)) expect(Object.keys(c)).toEqual(Object.keys(searchCopy['zh-TW']))
  expect(Object.values(searchTranslationStatus).filter(s=>s==='complete')).toHaveLength(2)
 })
 for(const locale of ['zh-TW','en-US'] as const) {
  test(locale+' home IA and eight shortcuts',()=>{
   const html=renderToStaticMarkup(<W1Website pathname={locale==='zh-TW'?'/':'/en-US'}/> )
   const positions=['hero','search','guardian'].map(s=>html.indexOf('data-section="'+s+'"'))
   expect(positions.every((n,i)=>n>=0 && (!i || n>positions[i-1]))).toBe(true)
   expect(html.match(/\?category=/g)).toHaveLength(8)
   expect(html).toContain('aria-label="'+searchCopy[locale].popular+'"')
   // V1.3: home is brand/advertising with one search doorway; the form and the government-source attribution live on /search/.
   expect(html).not.toContain('role="search"'); expect(html).toContain('href="'+(locale==='zh-TW'?'/search':'/en-US/search')+'"')
   const page=renderToStaticMarkup(<W1Website pathname={locale==='zh-TW'?'/search':'/en-US/search'}/>)
   expect(page).toContain('role="search"'); expect(page).toContain('data-government-source="true"')
  })
  test(locale+' loading/error/zero/result states and complete card fields',()=>{
   for(const status of ['loading','error','ready'] as const) {
    const html=renderToStaticMarkup(<SearchResults locale={locale} state={{status,records:[]}} retry={()=>{}}/>)
    expect(html).toContain(searchCopy[locale][status==='ready'?'empty':status])
    expect(html).not.toContain('TEST Hospital')
   }
   const card=renderToStaticMarkup(<ResultCard row={row} locale={locale}/>)
   for(const key of ['address','navigate'] as const) expect(card).toContain(searchCopy[locale][key])
   for(const key of ['gps','updated','source'] as const) expect(card).not.toContain('<dt>'+searchCopy[locale][key]+'</dt>')
   expect(card).not.toContain('0 km');expect(card).toContain('noopener noreferrer')
  })
 }
 test('source/contact/navigation links fail closed for unsafe input',()=>{
  expect(safeSourceUrl('javascript:alert(1)')).toBeNull();expect(safeSourceUrl('https://u:p@example.test')).toBeNull()
  expect(navigationUrl({lat:91,lng:121})).toBeNull();expect(navigationUrl({lat:NaN,lng:121})).toBeNull()
  expect(phoneUrl('javascript:12345')).toBeNull()
 })
 test('search routes and unknown child routes respect 404; language links keep filters',()=>{
  for(const prefix of ['', '/zh-TW','/en-US']) expect(resolveRoute(prefix+'/search?category=park').key).toBe('search')
  expect(resolveRoute('/search/missing').key).toBeNull()
  const html=renderToStaticMarkup(<W1Website pathname="/search?category=park&city=臺北市"/>)
  expect(html).toContain('/en-US/search?category=park&amp;city=臺北市')
 })
})

describe('Search P1-A location contract',()=>{
 test.each(['?countryCode=JP','?countryCode=US','?countryCode=XX','?countryCode=', '?countryCode=TW&countryCode=TW','?admin1=臺北市&admin1=臺北市','?city=新北市&admin1=臺北市','?city=臺北市&district=大安','?admin2=大安區','?nearby=true'])('unsupported or ambiguous filter fails closed: %s',search=>{
  const query=parseSearchQuery(search);expect(query.invalid).toBe(true);expect(filterRecords(records,query)).toEqual([])
 })
 test('legacy city URL maps to admin1 and serializes to global keys',()=>{
  const query=parseSearchQuery('?city=台北市&category=hospital');expect(query.invalid).toBe(false);expect(query.admin1).toBe('台北市');expect(searchParams(query)).toContain('admin1=');expect(searchParams(query)).not.toContain('city=')
  expect(parseSearchQuery('?city=台北市&admin1=臺北市').invalid).toBe(false)
 })
 test('country is enforced even for direct callers and all-city searches',()=>{
  const foreign={...row,location:{countryCode:'JP',admin1:'臺北市'}}
  expect(filterRecords([foreign],emptyQuery)).toEqual([])
  expect(filterRecords(records,{...emptyQuery,countryCode:'JP'})).toEqual([])
  expect(filterRecords(records,{...emptyQuery,admin1:'新北市',q:'absent'})).toEqual([])
 })
 test('only Taiwan is enabled; future region configurations and Nearby remain inactive',()=>{
  expect(enabledCountries.map(c=>c.code)).toEqual(['TW'])
  expect(resolveCountryConfig('TW')?.requiredRegions).toEqual(['admin1'])
  expect(resolveCountryConfig('JP')?.requiredRegions).toEqual(['admin1'])
  expect(resolveCountryConfig('SG')?.requiredRegions).toEqual([])
  expect(resolveCountryConfig('SG')?.optionalRegions).toEqual(['admin1'])
  expect(resolveCountryConfig('US')?.requiredRegions).toEqual(['admin1','locality'])
  expect(countryConfigs.filter(c=>c.code!=='TW').every(c=>!c.enabled)).toBe(true)
  expect(nearbyConfig.enabled).toBe(false)
 })
 test.each(['zh-TW','en-US'] as const)('%s form has no district input and only Taiwan is selectable',locale=>{
  const html=renderToStaticMarkup(<SearchForm locale={locale}/>)
  expect(html).toContain('name="countryCode"');expect(html).toContain('name="scope"')
  expect(html).not.toContain('name="district"');expect(html).not.toContain('<datalist');expect(html).not.toContain('value="JP"')
  expect(renderToStaticMarkup(<ResultCard row={row} locale={locale}/>)).toContain('TEST address')
 })
})

describe('SOS required Taiwan city P0',()=>{
 test.each(['sos'])('%s rejects missing city before calling provider',async category=>{
  for(const suffix of ['', '&admin1=', '&admin1=%20', '&city=']) {
   const query=parseSearchQuery('?countryCode=TW&category='+category+suffix),provider=vi.fn(async()=>[])
   expect(query.invalid).toBe(true)
   expect(await runSearch(query,provider)).toEqual([])
   expect(provider).not.toHaveBeenCalled()
   expect(filterRecords(records,{...emptyQuery,category})).toEqual([])
  }
 })
 test.each(['zh-TW','en-US'] as const)('%s empty city renders validation, disabled submit and no results',locale=>{
  const html=renderToStaticMarkup(<SearchPage locale={locale} search="?category=sos&countryCode=TW&admin1="/>)
  expect(html).toContain(searchCopy[locale].cityRequired)
  expect(html).toMatch(/<button[^>]*disabled=""/)
  expect(html).toMatch(/<option value="" disabled="" selected=""/)
  expect(html).not.toContain(searchCopy[locale].empty)
  expect(html).not.toContain(searchCopy[locale].loading)
  const valid=renderToStaticMarkup(<SearchForm locale={locale} initial={{...emptyQuery,admin1:'臺北市',category:'hospital'}}/>)
  expect(valid).not.toMatch(/<button[^>]*disabled/)
 })
 test('URL serializer refuses empty-city submissions and preserves Taipei',()=>{
  expect(()=>searchParams({...emptyQuery,scope:'admin1',category:'hospital'})).toThrow('invalid_search_query')
  const params=searchParams({...emptyQuery,admin1:'臺北市',category:'hospital'})
  expect(new URLSearchParams(params).get('admin1')).toBe('臺北市')
 })
})
