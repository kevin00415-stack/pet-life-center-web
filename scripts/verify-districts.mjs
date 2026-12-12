#!/usr/bin/env node
// Cross-checks src/public-site/taiwan-districts.ts against the official 內政部/NLSC 代碼服務-鄉鎮市區清單(戶政)
// (data.gov.tw/dataset/102011, API https://api.nlsc.gov.tw/other/ListTown1/<縣市代碼>, free, 政府資料開放授權條款-第1版).
// Needs network access to api.nlsc.gov.tw (blocked in the Claude workspace). Read-only: prints differences, never edits files.
import { readFileSync } from 'node:fs'
const roster = JSON.parse(readFileSync(new URL('../src/public-site/taiwan-administrative-areas.json', import.meta.url), 'utf8'))
const CODES = Object.fromEntries(roster.counties.map(c => [c.countyname, c.countycode]))
const ours = Object.fromEntries(roster.counties.map(c => [c.countyname, c.districts.map(t => t.townname)]))
const norm = s => s.replace(/台/g, '臺').trim()
let diffs = 0
for (const [city, code] of Object.entries(CODES)) {
  const res = await fetch(`https://api.nlsc.gov.tw/other/ListTown1/${code}`, { signal: AbortSignal.timeout(20000) })
  if (!res.ok) { console.log(`${city}: HTTP ${res.status}`); diffs++; continue }
  const official = [...(await res.text()).matchAll(/<townname>([^<]+)<\/townname>/g)].map(m => norm(m[1]))
  if (!official.length) { console.log(`${city}: no <townname> parsed — check response format`); diffs++; continue }
  const mine = new Set(ours[city] ?? []), theirs = new Set(official)
  const missing = [...theirs].filter(x => !mine.has(x)), extra = [...mine].filter(x => !theirs.has(x))
  if (missing.length || extra.length) { diffs++; console.log(`${city}: missing=${missing.join('、') || '-'} extra=${extra.join('、') || '-'}`) } else console.log(`${city}: OK (${official.length})`)
}
console.log(diffs ? `DIFFERENCES: ${diffs}` : 'ALL MATCH'); process.exit(diffs ? 1 : 0)
