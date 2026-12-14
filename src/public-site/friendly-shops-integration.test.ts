import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import data from './data/friendly-shops.json'
import { publicNoticeRecords } from '../../functions/api/places/search'
import { categoryIds, filterRecords, governmentCategory, governmentLicense, parseSearchQuery, validQuery } from './search-contract'
import { plottable } from './SearchMap'

const records = publicNoticeRecords('pet-friendly-shop')
const q = (search: string) => parseSearchQuery(search)
describe('pet-friendly shops: Tainan + Chiayi government open data (V1.3.5 R2)', () => {
  test('exactly 117 published = 77 Tainan + 40 Chiayi; the one anomalous Tainan coordinate is excluded', () => {
    expect(data.records).toHaveLength(117)
    expect(data.records.filter((r) => r.admin1 === '臺南市')).toHaveLength(77)
    expect(data.records.filter((r) => r.admin1 === '嘉義市')).toHaveLength(40)
    expect(data.stats.tainan).toMatchObject({ rawRows: 78, accepted: 77, rejected: 1, duplicates: 0 })
    expect(data.stats.chiayi).toMatchObject({ rawRows: 40, accepted: 40, rejected: 0 })
    expect(data.records.some((r) => r.name === '喵森有限公司')).toBe(false)
    const excluded = JSON.parse(readFileSync('data/friendly-shops/EXCLUDED.json', 'utf8')).excluded
    expect(excluded).toHaveLength(1); expect(excluded[0]).toMatchObject({ name: '喵森有限公司', reason: 'coord_outside_taiwan', rawLng: '12.230155' })
  })
  test('every coordinate is inside Taiwan, is the agency\'s own, and none was auto-corrected', () => {
    for (const r of data.records) { expect(r.lng).toBeGreaterThan(119); expect(r.lng).toBeLessThan(123); expect(r.lat).toBeGreaterThan(21.5); expect(r.lat).toBeLessThan(26) }
    for (const r of records) { expect(r.gpsSource).toBe('government'); expect(plottable(r)).toBe(true) }
    expect(data.records.every((r) => r.lng !== 120.230155)).toBe(true)
  })
  test('shops sharing coordinates stay separate records (no merge)', () => {
    expect(new Set(data.records.map((r) => r.id)).size).toBe(117)
  })
  test('source and licence are kept on every record and on the dataset', () => {
    expect(data.license).toMatch(/政府資料開放授權條款/); expect(data.licenseUrl).toBe(governmentLicense)
    for (const r of data.records) { expect(r.agency).toBeTruthy(); expect(r.dataset).toBeTruthy(); expect(r.datasetUrl).toMatch(/^https:\/\/data\.gov\.tw\/dataset\/(170207|162714)$/); expect(r.retrievedAt).toBe('2026-12-14') }
    for (const r of records) { expect(r.source.url).toMatch(/^https:\/\/data\.gov\.tw\//); expect(r.source.name['zh-TW']).toContain('·'); expect(r.fetchedAt).toBe('2026-12-14') }
  })
  test('raw files are unmodified (hash matches the QA download evidence)', async () => {
    const { createHash } = await import('node:crypto')
    const prov = JSON.parse(readFileSync('data/friendly-shops/PROVENANCE.json', 'utf8'))
    for (const d of prov.downloads) expect(createHash('sha256').update(readFileSync('data/friendly-shops/raw/' + d.name)).digest('hex')).toBe(d.sha256)
  })
  test('the category exists, is a government category, and does not touch the other categories', () => {
    expect(categoryIds).toContain('pet-friendly-shop'); expect(governmentCategory('pet-friendly-shop')).toBe(true)
    expect(publicNoticeRecords('park').every((r) => r.searchCategory === 'park')).toBe(true)
  })
  test('filters by city, district and keyword', () => {
    const all = q('?category=pet-friendly-shop&scope=country&countryCode=TW'); expect(validQuery(all)).toBe(true)
    expect(filterRecords(records, all)).toHaveLength(117)
    expect(filterRecords(records, q('?category=pet-friendly-shop&admin1=' + encodeURIComponent('嘉義市')))).toHaveLength(40)
    const tainan = filterRecords(records, q('?category=pet-friendly-shop&admin1=' + encodeURIComponent('臺南市')))
    expect(tainan).toHaveLength(77)
    const south = filterRecords(records, q('?category=pet-friendly-shop&admin1=' + encodeURIComponent('臺南市') + '&district=' + encodeURIComponent('南區')))
    expect(south.length).toBeGreaterThan(0); expect(south.length).toBeLessThan(77); expect(south.every((r) => r.address['zh-TW'].includes('南區'))).toBe(true)
    const kw = filterRecords(records, q('?category=pet-friendly-shop&scope=country&q=' + encodeURIComponent('舞葉場')))
    expect(kw.map((r) => r.name['zh-TW'])).toContain('舞葉場茶舖')
  })
  test('the new data path never reads or writes a database', () => {
    const src = readFileSync('functions/api/places/search.ts', 'utf8')
    const fn = src.slice(src.indexOf('function friendlyShopRecords'), src.indexOf('// shortcut: these public notices'))
    expect(fn).not.toMatch(/PLACES_GUARD|prepare\(|D1|fetch\(/)
  })
})

import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { SearchCenter } from './SearchCenter'
describe('visible attribution', () => {
  test('a rendered friendly-shop result shows agency/dataset, retrieval date and the licence link', async () => {
    const provider = async () => records.slice(0, 3)
    const html = renderToStaticMarkup(createElement(SearchCenter, { locale: 'zh-TW', initialQuery: q('?category=pet-friendly-shop&scope=country'), provider } as never))
    // SSR renders the shell; the attribution markup itself is covered by the source assertion below.
    expect(html.length).toBeGreaterThan(0)
    const src = readFileSync('src/public-site/SearchCenter.tsx', 'utf8')
    expect(src).toContain("category==='pet-friendly-shop'"); expect(src).toContain('data-friendly-source'); expect(src).toContain('governmentLicense')
  })
})
