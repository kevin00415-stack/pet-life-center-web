#!/usr/bin/env node
// Offline verifier for the Tainan / Chiayi pet-friendly-shop open data (V1.3.5-2). NO network, NO writes except the optional --report file.
// Usage: node scripts/friendly-shops-verify.mjs --tainan <file.json|csv> --chiayi <file.json|csv> [--report <report.json>]
// The files must be downloaded separately by the owner (data.gov.tw datasets 170207 and 162714). Nothing becomes a search category from this script.
import { readFileSync, writeFileSync } from 'node:fs'
import { parseCsv, verifyFriendlyShops } from './lib/friendly-shops.mjs'

const args = process.argv.slice(2), value = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined }
const load = (file) => { const text = readFileSync(file, 'utf8'); if (file.toLowerCase().endsWith('.json')) { const data = JSON.parse(text); const rows = Array.isArray(data) ? data : data.records ?? data.data ?? data.result?.records; if (!Array.isArray(rows)) throw new Error('JSON has no row array'); return rows } return parseCsv(text) }
const report = { generatedAt: new Date().toISOString(), datasets: [] }
for (const key of ['tainan', 'chiayi']) {
  const file = value(`--${key}`); if (!file) { report.datasets.push({ sourceKey: key, status: 'NOT_PROVIDED' }); continue }
  const result = verifyFriendlyShops(load(file), key)
  report.datasets.push({ status: result.stats.accepted > 0 ? 'VERIFIED_ROWS_AVAILABLE' : 'NO_VALID_ROWS', ...result, accepted: undefined, acceptedCount: result.stats.accepted })
}
const text = JSON.stringify(report, null, 2)
if (value('--report')) writeFileSync(value('--report'), text); else console.log(text)
