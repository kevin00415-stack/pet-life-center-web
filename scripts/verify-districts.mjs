#!/usr/bin/env node
// Cross-checks src/public-site/taiwan-districts.ts against the official 內政部/NLSC 代碼服務-鄉鎮市區清單(戶政)
// (data.gov.tw/dataset/102011, API https://api.nlsc.gov.tw/other/ListTown1/<縣市代碼>, free, 政府資料開放授權條款-第1版).
// Needs network access to api.nlsc.gov.tw (blocked in the Claude workspace). Read-only: prints differences, never edits files.
// County letter codes are the 戶政 codes; they were NOT verified from a live response — fix this table if the API disagrees.
import { readFileSync } from 'node:fs'
const CODES = { 臺北市: 'A', 臺中市: 'B', 基隆市: 'C', 臺南市: 'D', 高雄市: 'E', 新北市: 'F', 宜蘭縣: 'G', 桃園市: 'H', 嘉義市: 'I', 新竹縣: 'J', 苗栗縣: 'K', 南投縣: 'M', 彰化縣: 'N', 新竹市: 'O', 雲林縣: 'P', 嘉義縣: 'Q', 屏東縣: 'T', 花蓮縣: 'U', 臺東縣: 'V', 金門縣: 'W', 澎湖縣: 'X', 連江縣: 'Z' }
const src = readFileSync(new URL('../src/public-site/taiwan-districts.ts', import.meta.url), 'utf8')
const ours = Object.fromEntries([...src.matchAll(/'([^']+)': \[([^\]]*)\]/g)].map(m => [m[1], [...m[2].matchAll(/'([^']+)'/g)].map(x => x[1])]))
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
