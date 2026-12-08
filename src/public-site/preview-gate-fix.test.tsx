import { expect, test } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { SearchResults, SearchForm } from './SearchCenter'
import { PlaceDetails } from './PlaceDetails'
import { ExtendedPage } from './ExtendedPages'
import { parseSearchQuery, searchParams } from './search-contract'
import type { SearchRecord } from './search-contract'

const row: SearchRecord = { id:'TEST_ONLY_PLACE', placeId:'TEST_ONLY_PLACE', name:{'zh-TW':'測試醫院','en-US':'Test hospital'}, mainCategory:'medical', subCategory:'emergency24h', searchCategory:'sos', location:{countryCode:'TW',admin1:'臺北市'}, address:{'zh-TW':'測試','en-US':'Test'}, services:[], source:{name:{'zh-TW':'測試','en-US':'Test'}} }
const decode = (s:string) => s.replaceAll('&amp;','&')
test.each(['臺北市','新北市','高雄市'])('result -> detail -> return preserves %s and canonical filters',city=>{
 const query=parseSearchQuery('?category=sos&scope=admin1&countryCode=TW&admin1='+encodeURIComponent(city)+'&q='+encodeURIComponent('急診 & 夜間'))
 const html=renderToStaticMarkup(<SearchResults state={{status:'ready',records:[row]}} locale="zh-TW" retry={()=>{}} query={query}/>)
 const href=decode(html.match(/href="([^"]*\/places\/TEST_ONLY_PLACE[^"]*)"/)![1])
 const detailUrl=new URL(href,'https://example.test')
 expect(parseSearchQuery(detailUrl.search)).toEqual(query)
 const detail=renderToStaticMarkup(<PlaceDetails id={row.placeId!} locale="zh-TW" search={detailUrl.search}/>)
 const back=decode(detail.match(/class="w2-button w2-button--secondary" href="([^"]*)"/)![1])
 const restored=parseSearchQuery(new URL(back,'https://example.test').search)
 expect(restored).toEqual(query)
 expect(back).toBe('/search?'+searchParams(query))
 expect(renderToStaticMarkup(<SearchForm locale="zh-TW" initial={restored}/>)).toContain('value="'+city+'" selected=""')
})
test.each(['','?category=sos','?category=sos&admin1=invalid','?category=sos&admin1=臺北市&admin1=高雄市','?returnTo=https://evil.example'])('direct or invalid detail entry returns safely: %s',search=>{
 const html=renderToStaticMarkup(<PlaceDetails id={row.placeId!} locale="en-US" search={search}/>)
 expect(html).toContain('class="w2-button w2-button--secondary" href="/en-US/search"')
})
test('legacy city source and country search preserve existing canonical routing',()=>{
 for(const search of ['?category=sos&city=新北市','?category=park&scope=country&countryCode=TW']){
  const query=parseSearchQuery(search)
  const html=renderToStaticMarkup(<PlaceDetails id={row.placeId!} locale="zh-TW" search={search}/>)
  expect(decode(html)).toContain('href="/search?'+searchParams(query)+'"')
 }
})
test.each(['support','privacy','terms'] as const)('%s contact link uses 44px touch-area contract',page=>{
 const html=renderToStaticMarkup(<ExtendedPage page={page} locale="zh-TW"/>)
 expect(html).toContain('class="product-contact-email" href="mailto:service@mcjcpet.com.tw"')
 const css=readFileSync(new URL('./product-pages.css',import.meta.url),'utf8')
 const rule=css.match(/\.product-contact-email\s*\{([^}]+)\}/)![1]
 expect(rule).toMatch(/display:\s*inline-flex/)
 expect(rule).toMatch(/min-height:\s*44px/)
 expect(rule).toMatch(/box-sizing:\s*border-box/)
})
