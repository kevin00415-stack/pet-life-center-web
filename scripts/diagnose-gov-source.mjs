#!/usr/bin/env node
// Diagnose the MOA open-data sources used by /api/places/search (hospital, pet-boarding).
// Usage: node scripts/diagnose-gov-source.mjs [hospital|pet-boarding|all] [--timeout=60000]
// Reports per-stage timing, redirect/status, size, JSON validity, field names and how many rows survive the
// same checks as functions/api/places/search.ts. Read-only; sends no user data.
const SOURCES = {
  hospital: 'https://data.moa.gov.tw/Service/OpenData/DataFileService.aspx?IsTransData=1&UnitId=078',
  'pet-boarding': 'https://data.moa.gov.tw/Service/OpenData/TransService.aspx?IsTransData=1&UnitId=fNT9RMo8PQRO',
}
const arg = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'all'
const timeout = Number((process.argv.find(a => a.startsWith('--timeout=')) ?? '--timeout=60000').split('=')[1])
const PROD_TIMEOUT = 15000, PROD_MAX = 5_000_000
async function run(name) {
  const url = SOURCES[name], out = { source: name, url }
  const t0 = Date.now()
  try {
    const res = await fetch(url, { redirect: 'manual', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeout) })
    out.status = res.status; out.headersMs = Date.now() - t0
    out.contentType = res.headers.get('content-type'); out.contentLength = res.headers.get('content-length'); out.location = res.headers.get('location')
    out.contentEncoding = res.headers.get('content-encoding'); out.cacheControl = res.headers.get('cache-control')
    const raw = await res.text(); out.bodyMs = Date.now() - t0; out.chars = raw.length
    out.prod = { timeoutMs: PROD_TIMEOUT, exceedsTimeout: out.bodyMs > PROD_TIMEOUT, exceedsMaxBytes: raw.length > PROD_MAX || Number(out.contentLength) > PROD_MAX, redirected: res.status >= 300 && res.status < 400, notOk: !res.ok }
    let data; try { data = JSON.parse(raw.replace(/^﻿/, '')) } catch (e) { out.json = 'INVALID: ' + e.message; out.head = raw.slice(0, 200); return out }
    out.json = Array.isArray(data) ? 'array' : typeof data; if (!Array.isArray(data)) return out
    out.rows = data.length; out.fieldNames = data[0] ? Object.keys(data[0]) : []
    const vet = name === 'hospital'
    const ok = r => r && typeof r === 'object' && (vet ? '狀態' in r && '字號' in r : 'state_flag' in r && 'validnum' in r)
    out.badSchemaRows = data.filter(r => !ok(r)).length
    if (vet) { out.open = data.filter(r => r['狀態'] === '開業').length; out.licenseTypes = [...new Set(data.map(r => r['執照類別']))].slice(0, 10); out.cities = [...new Set(data.map(r => r['縣市']))].length }
    else { out.stateN = data.filter(r => r.state_flag === 'N').length; out.withC = data.filter(r => /^[ABC]*C[ABC]*$/.test(String(r.busitem ?? ''))).length }
    out.overRowLimit = data.length > 20000
  } catch (e) { out.error = `${e.name}: ${e.message}`; out.failedAfterMs = Date.now() - t0 }
  return out
}
for (const name of arg === 'all' ? Object.keys(SOURCES) : [arg]) console.log(JSON.stringify(await run(name), null, 2))
