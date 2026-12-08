import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import contract from './integration.json'
import { routes, liveLocales, internalHref, localeSchema } from './routes'
import { integrationCopy } from './integration-copy'
import W1Website from './W1Website'
describe('Website App P0 contract', () => {
 test('preserves the 14-route App contract while search and adoption remain website-only', () => {
  expect(contract.routes).toHaveLength(14)
  expect(Object.fromEntries(contract.routes.map(r=>[r.key,r.websiteRoute]))).toEqual(Object.fromEntries(Object.entries(routes).filter(([key])=>key !== 'ai' && key !== 'search' && key !== 'adoption' && key !== 'guardian')))
  expect(contract.websiteOrigin).toBe("https://pet-life-center-web.pages.dev"); expect(contract.externalLinksEnabled).toBe(false)
  expect(contract.stores).toEqual({ios:null,android:null}); expect(contract.deepLinks.enabled).toBe(false)
  expect(contract.features).toHaveLength(15); expect(contract.features.filter(f=>f.home)).toHaveLength(6)
 })
 test('all seven integration dictionaries have complete translated keys', () => {
  expect(Object.keys(integrationCopy).sort()).toEqual(Object.keys(localeSchema).sort())
  for(const c of Object.values(integrationCopy)) {
   expect(Object.keys(c).sort()).toEqual(Object.keys(integrationCopy['en-US']).sort())
   expect(Object.keys(c.features).sort()).toEqual(contract.features.map(f=>f.id).sort())
   expect(Object.keys(c.descriptions).sort()).toEqual(contract.features.map(f=>f.id).sort())
   for(const description of Object.values(c.descriptions)) expect(description.trim()).not.toBe('')
   expect(JSON.stringify(c)).not.toMatch(/TODO|TBD|placeholder/)
   for(const text of Object.values(c.features)) expect(text.trim()).not.toBe('')
   for(const value of Object.values(c)) if(typeof value === 'string') expect(value.trim()).not.toBe('')
  }
 })
 for(const locale of liveLocales) test(locale+' renders features, statuses and community entries',()=>{
  const home=renderToStaticMarkup(<W1Website pathname={internalHref('guardian',locale)}/>)
  const all=renderToStaticMarkup(<W1Website pathname={internalHref('features',locale)}/>)
  expect(home.match(/data-feature=/g)).toHaveLength(6); expect(all.match(/data-feature=/g)).toHaveLength(15)
  for(const key of ['lostPet','knowledge','business'] as const) expect(home).toContain('href="'+internalHref(key,locale)+'"')
  expect(home).toContain('data-status="planned"'); expect(home).not.toContain('guardian://')
  for(const f of contract.features) expect(all).toContain(integrationCopy[locale].features[f.id as keyof typeof integrationCopy['en-US']['features']])
 })
 test('homepage feature anchors resolve to actual feature elements',()=>{
  for(const locale of liveLocales) {
   const html=renderToStaticMarkup(<W1Website pathname={internalHref('features',locale)}/>);
   for(const feature of contract.features.filter(f=>f.home)) expect(html).toContain('id="feature-'+feature.id+'"');
  }
 })
 test('the contract is maintained as local JSON without a remote dependency',()=>{expect(readFileSync('src/public-site/integration.json','utf8')).not.toContain('127.0.0.1')})
})
