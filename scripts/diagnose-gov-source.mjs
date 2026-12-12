#!/usr/bin/env node
// Diagnose the MOA open-data sources used by /api/places/search (hospital, pet-boarding).
// Usage: node scripts/diagnose-gov-source.mjs [hospital|pet-boarding|all] [--timeout=1000..120000]
// Reports per-stage timing, redirect/status, size, JSON validity, field names and how many rows survive the
// same checks as functions/api/places/search.ts. Read-only; sends no user data.
const SOURCES = { // fixed official endpoints; never printed
  hospital: 'https://data.moa.gov.tw/Service/OpenData/DataFileService.aspx?IsTransData=1&UnitId=078',
  'pet-boarding': 'https://data.moa.gov.tw/Service/OpenData/TransService.aspx?IsTransData=1&UnitId=fNT9RMo8PQRO',
}
// Strict argument parsing. Anything unexpected is rejected with a FIXED error code; the offending input is never echoed.
const fail = code => { console.error(JSON.stringify({ error: code })); process.exit(2) }
const MIN_TIMEOUT = 1000, MAX_TIMEOUT = 120000
let arg = 'all', timeout = 60000, seenSource = false, seenTimeout = false
for (const a of process.argv.slice(2)) {
  if (a.startsWith('--')) {
    const m = /^--timeout=(\d{1,6})$/.exec(a)
    if (!m || seenTimeout) fail('INVALID_ARGUMENT')
    timeout = Number(m[1]); seenTimeout = true
    if (!Number.isSafeInteger(timeout) || timeout < MIN_TIMEOUT || timeout > MAX_TIMEOUT) fail('INVALID_TIMEOUT')
  } else {
    if (seenSource || !['hospital', 'pet-boarding', 'all'].includes(a)) fail('INVALID_SOURCE')
    arg = a; seenSource = true
  }
}
const PROD_TIMEOUT = 15000, PROD_MAX = 5_000_000
// Output safety: only numbers, booleans and fixed tokens are printed. Never upstream bodies/headers/URLs/messages,
// and not the upstream's field names either (they are upstream content).
const SAFE_ERR = new Set(['TimeoutError', 'AbortError', 'TypeError', 'RangeError', 'SyntaxError', 'Error'])
const typeOf = v => (/json/i.test(v ?? '') ? 'json' : /html/i.test(v ?? '') ? 'html' : /text/i.test(v ?? '') ? 'text' : v ? 'other' : 'none')
async function run(name) {
  const out = { source: name }
  const t0 = Date.now()
  try {
    const res = await fetch(SOURCES[name], { redirect: 'manual', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeout) })
    out.status = Number.isInteger(res.status) && res.status >= 100 && res.status <= 599 ? res.status : 0; out.headersMs = Date.now() - t0
    out.contentType = typeOf(res.headers.get('content-type')); const cl = Number(res.headers.get('content-length')); out.contentLength = Number.isFinite(cl) ? cl : -1
    out.hasRedirectLocation = !!res.headers.get('location'); out.encoded = !!res.headers.get('content-encoding')
    const buf = Buffer.from(await res.arrayBuffer()); out.bodyMs = Date.now() - t0; out.bytes = buf.length; const raw = buf.toString('utf8'); out.chars = raw.length
    out.prod = { timeoutMs: PROD_TIMEOUT, exceedsTimeout: out.bodyMs > PROD_TIMEOUT, exceedsMaxBytes: buf.length > PROD_MAX || cl > PROD_MAX, redirected: res.status >= 300 && res.status < 400, notOk: !res.ok }
    let data; try { data = JSON.parse(raw.replace(/^\uFEFF/, '')) } catch { out.json = 'invalid'; return out }
    out.json = Array.isArray(data) ? 'array' : 'other'; if (!Array.isArray(data)) return out
    out.rows = data.length
    const vet = name === 'hospital'
    const ok = r => r && typeof r === 'object' && (vet ? '狀態' in r && '字號' in r : 'state_flag' in r && 'validnum' in r)
    out.badSchemaRows = data.filter(r => !ok(r)).length
    if (vet) { out.openRows = data.filter(r => r['狀態'] === '開業').length; out.cityCount = new Set(data.map(r => r['縣市'])).size }
    else { out.stateNRows = data.filter(r => r.state_flag === 'N').length; out.businessCRows = data.filter(r => /^[ABC]*C[ABC]*$/.test(String(r.busitem ?? ''))).length }
    out.overRowLimit = data.length > 20000
  } catch (e) { out.error = SAFE_ERR.has(e?.name) ? e.name : 'Other'; out.failedAfterMs = Date.now() - t0 }
  return out
}
for (const name of arg === 'all' ? Object.keys(SOURCES) : [arg]) console.log(JSON.stringify(await run(name), null, 2))
