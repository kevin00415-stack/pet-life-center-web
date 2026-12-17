#!/usr/bin/env node
// Builds src/public-site/data/friendly-shops.json from the two verified raw files (offline, deterministic).
// Rejected rows are NOT published and are listed with their reason in data/friendly-shops/EXCLUDED.json. Nothing is repaired or guessed.
import { readFileSync, writeFileSync } from 'node:fs'
import { parseCsv, verifyFriendlyShops, FRIENDLY_SOURCES, FRIENDLY_LICENSE } from './lib/friendly-shops.mjs'

const provenance = JSON.parse(readFileSync('data/friendly-shops/PROVENANCE.json', 'utf8'))
const retrieved = (name) => provenance.downloads.find((d) => d.name === name)
const tainanRows = JSON.parse(readFileSync('data/friendly-shops/raw/170207-tainan.json', 'utf8')).data
const chiayiRows = parseCsv(readFileSync('data/friendly-shops/raw/162714-chiayi.csv', 'utf8'))
const jobs = [
  { key: 'tainan', rows: tainanRows, file: '170207-tainan.json', admin1: '臺南市', agency: '臺南市政府農業局', dataset: '寵物友善店家名冊', extra: (r) => [r['提供友善措施'], r['允許入內之寵物'] && `允許入內之寵物：${r['允許入內之寵物']}`] },
  { key: 'chiayi', rows: chiayiRows, file: '162714-chiayi.csv', admin1: '嘉義市', agency: '嘉義市政府', dataset: '寵物友善店家', extra: (r) => [r['入內規定'] && `入內規定：${r['入內規定']}`, ...String(r['寵物服務'] ?? '').split(/\r?\n/)] },
]
const records = [], excluded = [], stats = {}
for (const job of jobs) {
  const result = verifyFriendlyShops(job.rows, job.key), src = FRIENDLY_SOURCES[job.key], meta = retrieved(job.file)
  const byId = new Map(result.accepted.map((a) => [a.id, a]))
  // Re-derive the raw row for each accepted record to attach its descriptive fields (same order as the verifier saw them).
  job.rows.forEach((raw, index) => {
    if (result.rejected.some((r) => r.index === index)) { excluded.push({ source: job.key, datasetUrl: src.datasetUrl, rawIndex: index, name: String(raw[src.fields.name] ?? ''), reason: result.rejected.find((r) => r.index === index).reason, rawLng: raw[src.fields.lng], rawLat: raw[src.fields.lat] }); return }
    if (result.duplicates.some((d) => d.index === index)) { excluded.push({ source: job.key, datasetUrl: src.datasetUrl, rawIndex: index, name: String(raw[src.fields.name] ?? ''), reason: 'duplicate' }); return }
    const name = String(raw[src.fields.name]).trim(), address = String(raw[src.fields.address]).trim()
    const hit = [...byId.values()].find((a) => a.name === name && a.address === address && !a._used)
    if (!hit) return
    hit._used = true
    const services = job.extra(raw).map((s) => String(s ?? '').trim()).filter(Boolean)
    records.push({ id: hit.id, name, address, phone: hit.phone, type: hit.type, admin1: job.admin1, lat: hit.gps.lat, lng: hit.gps.lng, services, agency: job.agency, dataset: job.dataset, datasetUrl: src.datasetUrl, retrievedAt: meta.at.slice(0, 10) })
  })
  stats[job.key] = { ...result.stats, published: records.filter((r) => r.admin1 === job.admin1).length }
}
if (records.length !== stats.tainan.accepted + stats.chiayi.accepted) throw new Error('published count does not match accepted count')
writeFileSync('src/public-site/data/friendly-shops.json', JSON.stringify({ license: FRIENDLY_LICENSE, licenseUrl: 'https://data.gov.tw/license', gpsSource: 'government', stats, records }, null, 1) + '\n')
writeFileSync('data/friendly-shops/EXCLUDED.json', JSON.stringify({ note: 'Rows not published, with the reason. Never auto-corrected.', excluded }, null, 2) + '\n')
console.log(JSON.stringify({ stats, published: records.length, excluded: excluded.length }))
