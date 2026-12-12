import { governmentSources, governmentLicense } from './search-contract'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import W1Website from './W1Website'
import { SearchCenter, SearchPage } from './SearchCenter'
import { PlaceDetails } from './PlaceDetails'
import { extendedCopy } from './extended-copy'
import type { ExtendedPageKey } from './extended-copy'
import { internalHref, liveLocales, localeSchema } from './routes'
for (const locale of liveLocales) for (const page of Object.keys(extendedCopy[locale]) as ExtendedPageKey[]) {
 test(`${locale} ${page}: honest availability and structured content`,()=>{
  const html=renderToStaticMarkup(<W1Website pathname={internalHref(page,locale)}/>)
  if(page==='lostPet') {
   expect(html.match(/<h1[ >]/g)).toHaveLength(1)
   expect(html).toContain(locale==='zh-TW'?'毛孩公開協尋':'Lost pet public cases')
   expect(html).toContain(locale==='zh-TW'?'不等於已向政府':'not a report to government')
   expect(html).toContain('https://animal.moa.gov.tw/Frontend/PublicShelter')
   expect(html).toContain(locale==='zh-TW'?'線上提交目前未啟用':'Online submissions are currently unavailable')
   return
  }
  expect(html).toContain(`data-extended-page="${page}"`)
  expect(html.match(/<h1[ >]/g)).toHaveLength(1)
  if(page==='business'){expect(html).toContain('provider-panel');expect(html).toContain('type="password"');expect(html).not.toContain('<iframe')}else expect(html).not.toMatch(/<form|<input|<iframe/)
  const externalHrefs = Array.from(html.matchAll(/href="(https?:\/\/[^"]+)"/g), match => match[1])
  expect(externalHrefs).toEqual(page==='privacy'||page==='terms' ? [...new Set(Object.values(governmentSources).map(s=>s.url)), governmentLicense].map(url=>url.replaceAll('&','&amp;')) : [])
  expect(html).toContain(page==='services'?'service-directory':'product-jumps')
  if(page==='privacy'||page==='terms') {
   expect(html).toContain('data-status="draft"')
   expect(html).toContain(locale==='zh-TW'?'待法務確認':'LEGAL REVIEW')
  } else expect(html).toContain(page==='services'?'data-status="directory"':'data-status="planned"')
  if(page==='business') expect(html).toContain(locale==='zh-TW'?'不會送出洽詢':'does not send an enquiry')
 })
}
test('bilingual content has matching keys and section topology; reserved locales remain disabled',()=>{
 expect(Object.keys(extendedCopy['zh-TW'])).toEqual(Object.keys(extendedCopy['en-US']))
 for(const key of Object.keys(extendedCopy['zh-TW']) as ExtendedPageKey[]) {
  const a=extendedCopy['zh-TW'][key],b=extendedCopy['en-US'][key]
  expect(a.sections.map(s=>s[1].length)).toEqual(b.sections.map(s=>s[1].length))
  expect(a.faq.length).toBe(b.faq.length)
 }
 for(const [locale,state] of Object.entries(localeSchema)) expect(state.enabled).toBe(liveLocales.includes(locale as typeof liveLocales[number]))
})


test.each(liveLocales)('%s government attribution replaces Maps on public search and legal pages', locale => {
 const pages = [
  <W1Website pathname={internalHref('terms', locale)}/>,
  <W1Website pathname={internalHref('privacy', locale)}/>,
  <SearchCenter locale={locale}/>,
  <SearchPage locale={locale} search=""/>,
  <SearchPage locale={locale} search="?category=hospital&scope=country&countryCode=TW"/>,
 ]
 for (const [index,page] of pages.entries()) {
  const html = renderToStaticMarkup(page)
  expect(html).toContain('data-government-source="true"')
  for (const url of index===4 ? ['https://data.gov.tw/dataset/8705', governmentLicense] : [...new Set(Object.values(governmentSources).map(s=>s.url)), governmentLicense]) expect(html).toContain(`href="${url.replaceAll('&','&amp;')}" target="_blank" rel="noopener noreferrer"`)
  expect(html).not.toMatch(/alt="Google Maps"|maps.google.com|policies.google.com/)
 }
 const legacy=renderToStaticMarkup(<PlaceDetails locale={locale} id="TEST_ONLY_PLACE"/>)
 expect(legacy).toContain('data-google-search-retired="true"')
 expect(legacy).toContain(internalHref('search',locale))
 expect(legacy).not.toContain('alt="Google Maps"')
})
