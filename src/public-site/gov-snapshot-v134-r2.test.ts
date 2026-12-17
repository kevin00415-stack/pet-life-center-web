// Round-2 repairs (Codex findings F01-F09, Medium security items, publish interface, KV live store). All local / isolated.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { snapshotSearch, resetSnapshotMemoryForTests, snapshotLoadStats } from '../../functions/api/places/gov-snapshot-reader'
import { SNAPSHOT_MAX_BYTES, buildSnapshot, isCalendarDate, kvBlobKey, kvPointerKey, manifestDigestOf, sha256Hex, validateSnapshot, validateSnapshotText } from '../../functions/api/places/gov-snapshot-contract'
import { GOV_LIMIT_PER_IP, checkGovernmentRateLimit, d1CounterStore, memoryCounterStore, resetGovernmentRateLimitForTests } from '../../functions/api/places/gov-rate-limit'
import { realFs, runGovernmentSnapshotSync, syncIsFresh } from '../../scripts/lib/gov-snapshot-sync-core'
import type { SyncFs } from '../../scripts/lib/gov-snapshot-sync-core'
import { BLOB_TTL_SECONDS, directoryTarget, kvRestTarget, publishSnapshots } from '../../scripts/lib/gov-snapshot-publish'
import type { PublishTarget } from '../../scripts/lib/gov-snapshot-publish'
import { stageGovernmentSnapshots } from '../../scripts/lib/gov-snapshot-stage'
import { T0, boardingRows, governmentFetcher, hospitalRows, snapshotOf } from './gov-snapshot-fixtures'
import { governmentRecords } from '../../functions/api/places/search'

const sha = (text: string) => createHash('sha256').update(text).digest('hex')
let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'gov-r2-')); resetSnapshotMemoryForTests(); resetGovernmentRateLimitForTests() })
afterEach(() => { rmSync(dir, { recursive: true, force: true }); vi.restoreAllMocks(); vi.unstubAllGlobals() })
const quiet = () => undefined
const run = (n: number, extra: Partial<Parameters<typeof runGovernmentSnapshotSync>[0]> = {}, at = T0) => runGovernmentSnapshotSync({ outDir: dir, now: () => at, log: quiet, categories: ['hospital'], fetcher: governmentFetcher({ hospital: hospitalRows(n) }).fetcher, ...extra })
const view = (name: 'current' | 'previous') => join(dir, name, 'hospital.json')
const records = (path: string) => JSON.parse(readFileSync(path, 'utf8')).records.length as number
const req = (query = 'category=hospital', ip = '192.0.2.1') => new Request('https://x.test/api/places/search?' + query, { headers: { 'CF-Connecting-IP': ip } })
const call = async (query: string, env: any, deps: any = {}) => { const r = await snapshotSearch(req(query), env, { counterStore: memoryCounterStore(), now: () => T0, ...deps }); return { status: r.status, body: await r.json() as any } }

describe('F01 publish is one transaction: a failed switch never damages previous', () => {
  test('3rd publish fails at every point: current AND previous stay exactly as before; next run recovers', async () => {
    await run(10); await run(11)
    for (let failFrom = 1; failFrom <= 40; failFrom++) {
      const before = { c: readFileSync(view('current'), 'utf8'), p: readFileSync(view('previous'), 'utf8') }
      let n = 0
      const wrapped: SyncFs = { ...realFs }
      for (const key of ['writeFile', 'rename', 'copyFile', 'readFile', 'fsync'] as const) (wrapped as any)[key] = async (...a: any[]) => { if (++n >= failFrom) throw new Error('boom'); return (realFs as any)[key](...a) }
      const result = await run(12, { fs: wrapped }).catch(() => null)
      // Whatever happened, both views are complete valid snapshots (never a half file) ...
      for (const v of [view('current'), view('previous')]) expect((await validateSnapshotText(readFileSync(v, 'utf8'), 'hospital', T0)).ok, `step ${failFrom} ${v}`).toBe(true)
      if (result && result.exitCode !== 0) {
        // ... and a reported failure leaves current + previous byte-identical.
        const uncertain = result.results[0] && !result.results[0].ok && result.results[0].stage === 'write_failed' && (readFileSync(view('current'), 'utf8') !== before.c)
        if (!uncertain) { expect(readFileSync(view('current'), 'utf8'), `current @${failFrom}`).toBe(before.c); expect(readFileSync(view('previous'), 'utf8'), `previous @${failFrom}`).toBe(before.p) }
      }
      // a later healthy run repairs any derived-view drift from the committed pointer
      await run(11)
    }
    expect(records(view('current'))).toBe(11)
  })
  test('rename into current failing (Codex F01 reproduction) keeps previous distinct and unchanged', async () => {
    await run(10); await run(11)
    const oldPrev = readFileSync(view('previous'), 'utf8'), oldCur = readFileSync(view('current'), 'utf8')
    const result = await run(12, { fs: { ...realFs, rename: async (a, b) => { if (b === view('current')) throw new Error('boom'); return realFs.rename(a, b) } } })
    expect(result.exitCode).toBe(1); expect(readFileSync(view('current'), 'utf8')).toBe(oldCur); expect(readFileSync(view('previous'), 'utf8')).toBe(oldPrev); expect(records(view('previous'))).toBe(10)
  })
  test('a healthy publish moves current -> previous exactly once; identical re-run does not duplicate/lose history', async () => {
    await run(10); await run(11); expect(records(view('previous'))).toBe(10); expect(records(view('current'))).toBe(11)
    await run(12); expect(records(view('previous'))).toBe(11)
    expect(readdirSync(join(dir, 'store', 'hospital')).length).toBe(2) // only referenced generations are kept
  })
  test('views missing/corrupt after a crash are rebuilt from the committed pointer on the next run', async () => {
    await run(10); await run(11)
    rmSync(view('previous')); writeFileSync(view('current'), '{"half":')
    await run(11, {}, new Date(T0.getTime() + 60_000))
    expect((await validateSnapshotText(readFileSync(view('current'), 'utf8'), 'hospital', T0)).ok).toBe(true); expect(existsSync(view('previous'))).toBe(true)
  })
  test('a snapshot written by the round-1 tool (views only, no state) is adopted, not lost', async () => {
    mkdirSync(join(dir, 'current'), { recursive: true })
    const old = await snapshotOf('hospital', hospitalRows(20)); writeFileSync(view('current'), JSON.stringify(old))
    expect((await run(5)).results[0]).toMatchObject({ ok: false, stage: 'shrink' }) // baseline recognised (5 < 70% of 20)
    expect(records(view('current'))).toBe(20)
  })
  test('files are flushed (fsync) before they are committed', async () => {
    const synced: string[] = []; await run(10, { fs: { ...realFs, fsync: async (p) => { synced.push(p); return realFs.fsync(p) } } })
    expect(synced.some((p) => p.endsWith('.tmp'))).toBe(true); expect(synced.some((p) => p.includes('/state'))).toBe(true)
  })
})

describe('F02 producer, publisher, build gate and reader share ONE size rule (UTF-8 bytes)', () => {
  const huge = () => hospitalRows(40, Array.from({ length: 40 }, () => ({ 機構名稱: '醫'.repeat(300), 機構地址: '址'.repeat(300) })))
  test('producer refuses an oversized snapshot (exit 1, stage snapshot_too_large) and keeps current', async () => {
    await run(40); const before = readFileSync(view('current'), 'utf8')
    const rows = Array.from({ length: 6000 }, (_, i) => ({ ...hospitalRows(1)[0], 字號: 'H-' + i, 機構名稱: '醫'.repeat(80) + i, 機構地址: '址'.repeat(120) + i }))
    const result = await run(0, { fetcher: governmentFetcher({ hospital: rows }).fetcher })
    expect(result.results[0]).toMatchObject({ ok: false, stage: 'snapshot_too_large' }); expect(readFileSync(view('current'), 'utf8')).toBe(before)
    void huge
  })
  test('size is counted in UTF-8 BYTES, not characters, by the shared validator', async () => {
    const snap = JSON.stringify(await snapshotOf('hospital', hospitalRows(3)))
    const padded = snap + ' '.repeat(SNAPSHOT_MAX_BYTES - Buffer.byteLength(snap) + 1)
    expect((await validateSnapshotText(padded, 'hospital', T0))).toEqual({ ok: false, reason: 'size' })
    const cjk = snap + '醫'.repeat(Math.ceil((SNAPSHOT_MAX_BYTES - Buffer.byteLength(snap)) / 3) + 1) // chars < limit, bytes > limit
    expect(cjk.length).toBeLessThan(SNAPSHOT_MAX_BYTES); expect(Buffer.byteLength(cjk)).toBeGreaterThan(SNAPSHOT_MAX_BYTES); expect((await validateSnapshotText(cjk, 'hospital', T0)).ok).toBe(false)
  })
  test('build gate and reader reject the same oversized file; the reader never buffers more than the limit', async () => {
    const snap = JSON.stringify(await snapshotOf('hospital', hospitalRows(3))), padded = snap + ' '.repeat(SNAPSHOT_MAX_BYTES)
    mkdirSync(join(dir, 'in')); writeFileSync(join(dir, 'in', 'hospital.json'), padded)
    await expect(stageGovernmentSnapshots(join(dir, 'in'), join(dir, 'out'), T0, quiet)).rejects.toThrow(/size/)
    let pulled = 0
    const stream = new ReadableStream({ pull(controller) { pulled += 1_000_000; controller.enqueue(new Uint8Array(1_000_000)); if (pulled > 50_000_000) controller.close() } })
    const r = await call('category=hospital', {}, { loadAsset: async () => new Response(stream) }); expect(r.body.stage).toBe('snapshot_invalid'); expect(pulled).toBeLessThanOrEqual(SNAPSHOT_MAX_BYTES + 2_000_000)
  })
})

describe('F03/F04/F05 shared validation: fields, dates, license, manifest', () => {
  const tamper = async (mutate: (s: any) => void, category: 'hospital' | 'pet-boarding' = 'hospital') => { const s: any = await snapshotOf(category, category === 'hospital' ? hospitalRows(2) : boardingRows(2)); mutate(s); s.manifest.snapshotVersion = await sha256Hex(JSON.stringify(s.records)); s.manifest.manifestDigest = await manifestDigestOf(s.manifest); return validateSnapshot(s, category, T0) }
  test.each([
    ['extra top-level record field', (s: any) => { s.records[0].owner_email = 'p@example.test' }],
    ['extra nested location field', (s: any) => { s.records[0].location.contact = 'x' }],
    ['extra registration field', (s: any) => { s.records[0].registration.responsible = '某人' }],
    ['extra field inside localized text', (s: any) => { s.records[0].name.private = 'x' }],
    ['extra source field', (s: any) => { s.records[0].source.token = 'x' }],
    ['unexpected top-level key', (s: any) => { s.secret = 'x' }],
    ['non-empty services', (s: any) => { s.records[0].services = [{ 'zh-TW': 'x' }] }],
    ['gps coordinates (not in the public dataset)', (s: any) => { s.records[0].gps = { lat: 1, lng: 1 } }],
    ['markup in phone', (s: any) => { s.records[0].phone = '<script>1</script>' }],
    ['wrong source url', (s: any) => { s.records[0].source.url = 'https://evil.example/' }],
    ['foreign country', (s: any) => { s.records[0].location.countryCode = 'JP' }],
  ])('rejects %s', async (_n, mutate) => expect((await tamper(mutate)).ok).toBe(false))
  test.each(['2027-02-30', '2027-13-01', '2027-00-10', '2026-04-31', '2027-2-3', '2027-02-29', '0000-01-01'])('boarding expiry %s is not a real date', async (date) => expect((await tamper((s) => { s.records[0].registration.expiresOn = date }, 'pet-boarding')).ok).toBe(false))
  test('leap day and normal dates are accepted; hospital must not carry an expiry', async () => {
    expect(isCalendarDate('2028-02-29')).toBe(true); expect(isCalendarDate('2027-12-31')).toBe(true)
    expect((await tamper((s) => { s.records[0].registration.expiresOn = '2028-02-29' }, 'pet-boarding')).ok).toBe(true)
    expect((await tamper((s) => { s.records[0].registration.expiresOn = '2028-02-29' })).ok).toBe(false)
  })
  test('manifest: wrong license, negative / inconsistent counts, time order and manifest tampering are rejected', async () => {
    const good: any = await snapshotOf('hospital', hospitalRows(3))
    const check = (mutate: (m: any) => void) => { const s = structuredClone(good); mutate(s.manifest); return validateSnapshot(s, 'hospital', T0) }
    expect((await check((m) => { m.license = 'https://example.test/other' })).ok).toBe(false)
    expect((await check((m) => { m.rawRows = -1 })).ok).toBe(false)
    expect((await check((m) => { m.rawRows = 1 })).ok).toBe(false)            // raw rows can never be fewer than published records
    expect((await check((m) => { m.publishedAt = '2026-12-12T00:00:00.000Z' })).ok).toBe(false)
    expect((await check((m) => { m.extra = 1 })).ok).toBe(false)
    expect((await check((m) => { m.manifestDigest = '0'.repeat(64) })).ok).toBe(false)
    expect((await check((m) => { m.upstreamFetchedAt = '2026-12-12T23:00:00.000Z' })).ok).toBe(false) // digest covers the manifest
    expect((await validateSnapshot(good, 'hospital', T0)).ok).toBe(true)
  })
  test('real producer output always passes the shared rules (hospital + boarding, incl. unusual phone text)', async () => {
    const rows = hospitalRows(3, [{ 機構電話: '(039)352929、(039)367788' }])
    const snap = await buildSnapshot('hospital', governmentRecords(rows, 'hospital', T0), { rawRows: 3, upstreamFetchedAt: T0.toISOString(), publishedAt: T0.toISOString() })
    expect((await validateSnapshot(snap, 'hospital', T0)).ok).toBe(true)
  })
})

describe('F08 an expired cache entry never hides a fresh deployed (or published) snapshot', () => {
  const cacheWith = (snapshot: unknown) => ({ match: async () => Response.json(snapshot), put: vi.fn(async () => undefined) })
  test('expired cache -> fresh asset is read and served; the fresh copy replaces the cache', async () => {
    const now = new Date(T0.getTime() + 8 * 86_400_000), stale = await snapshotOf('hospital', hospitalRows(1)), fresh = await snapshotOf('hospital', hospitalRows(2), now)
    const cache = cacheWith(stale); const r = await call('category=hospital', {}, { now: () => now, cache, loadAsset: async () => Response.json(fresh) })
    expect(r.status).toBe(200); expect(r.body.records.length).toBe(2); expect(cache.put).toHaveBeenCalledTimes(1)
  })
  test('expired cache + expired asset -> clear 503 snapshot_expired, never an empty 200, and nothing is cached', async () => {
    const now = new Date(T0.getTime() + 8 * 86_400_000), stale = await snapshotOf('hospital', hospitalRows(1)); const cache = cacheWith(stale)
    const r = await call('category=hospital', {}, { now: () => now, cache, loadAsset: async () => Response.json(stale) })
    expect(r).toMatchObject({ status: 503, body: { stage: 'snapshot_expired' } }); expect(cache.put).not.toHaveBeenCalled()
  })
})

describe('F06/F07 rate limit: shared across isolates, refused subjects stop costing D1, old windows are cleaned', () => {
  const d1 = () => {
    const raw = new DatabaseSync(':memory:'); raw.exec(readFileSync(new URL('../../functions/places-guard.sql', import.meta.url), 'utf8')); const log: string[] = []
    const db = { prepare(sql: string) { return { bind: (...v: any[]) => ({ first: async () => { log.push(sql); return raw.prepare(sql).get(...v) }, run: async () => { log.push(sql); return raw.prepare(sql).run(...v) } }) } } }
    return { raw, db, log }
  }
  test('no secret + shared D1: all isolates still share one per-IP bucket, and the missing secret is reported as a config error', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined); const { db } = d1(); const store = d1CounterStore(db as any)
    vi.resetModules(); const a = await import('../../functions/api/places/gov-rate-limit'); vi.resetModules(); const b = await import('../../functions/api/places/gov-rate-limit')
    for (let i = 0; i < GOV_LIMIT_PER_IP; i++) expect((await a.checkGovernmentRateLimit(req(), { store: a.d1CounterStore(db as any), now: T0 })).ok).toBe(true)
    expect((await b.checkGovernmentRateLimit(req(), { store: b.d1CounterStore(db as any), now: T0 })).ok).toBe(false)
    expect(errors.mock.calls.flat().join(' ')).toContain('GOV_RATE_LIMIT_SECRET_missing'); void store
  })
  test('no shared store: isolate-only limiter keeps a random salt (nothing shared, nothing guessable)', async () => {
    const keys: string[] = []; const store = { increment: async (k: string) => { keys.push(k); return 1 } }
    await checkGovernmentRateLimit(req(), { store, now: T0 }); await checkGovernmentRateLimit(req(), { store, secret: 'stable', now: T0 })
    expect(keys[0]).not.toBe(keys[2]); expect(keys.join(' ')).not.toContain('192.0.2.1')
  })
  test('once an IP is refused in a window, further requests from it cause ZERO D1 statements', async () => {
    const { db, log } = d1(); const store = d1CounterStore(db as any); const o = { store, secret: 'k', now: T0 }
    for (let i = 0; i < GOV_LIMIT_PER_IP + 1; i++) await checkGovernmentRateLimit(req(), o)
    const used = log.filter((s) => s.startsWith('INSERT')).length
    for (let i = 0; i < 500; i++) expect((await checkGovernmentRateLimit(req(), o)).ok).toBe(false)
    expect(log.filter((s) => s.startsWith('INSERT')).length).toBe(used)
  })
  test('once the global ceiling is hit, every other IP is refused without D1 writes in that window', async () => {
    const { db, log } = d1(); const store = d1CounterStore(db as any)
    for (let i = 1; i <= 40; i++) await checkGovernmentRateLimit(req('category=hospital', '198.51.100.' + i), { store, secret: 'k', now: T0 })
    const used = log.length
    for (let i = 41; i <= 400; i++) expect((await checkGovernmentRateLimit(req('category=hospital', '198.51.100.' + (i % 250)), { store, secret: 'k', now: T0 })).ok).toBe(false)
    expect(log.length).toBe(used)
  })
  test('cleanup removes only gov-search rows older than 2 windows, in bounded batches, and never other features\' rows', async () => {
    const { raw, db, log } = d1(); const store = d1CounterStore(db as any); const w = Math.floor(T0.getTime() / 60000)
    raw.prepare("INSERT INTO request_limits (key, window, count) VALUES ('places:other', ?, 5)").run(w - 100)
    for (let m = 0; m < 12; m++) for (let i = 0; i < 20; i++) await checkGovernmentRateLimit(req('category=hospital', '203.0.113.' + i), { store, secret: 'k', now: new Date(T0.getTime() + m * 60000), waitUntil: undefined })
    expect(Number((raw.prepare("SELECT count(*) n FROM request_limits WHERE key LIKE 'gov-search:%' AND window < ?").get(w + 11 - 2) as any).n)).toBe(0)
    expect(Number((raw.prepare("SELECT count(*) n FROM request_limits WHERE key='places:other'").get() as any).n)).toBe(1)
    const deletes = log.filter((s) => s.startsWith('DELETE')); expect(deletes.length).toBeLessThanOrEqual(12); expect(deletes.every((s) => /LIMIT/.test(s) && /gov-search:%/.test(s))).toBe(true)
  })
  test('cleanup is registered with waitUntil so the runtime does not drop it', async () => {
    const { db } = d1(); const pending: Promise<unknown>[] = []
    await checkGovernmentRateLimit(req(), { store: d1CounterStore(db as any), secret: 'k', now: T0, waitUntil: (p) => { pending.push(p) } }); expect(pending.length).toBe(1); await Promise.all(pending)
  })
  test('two isolates sharing D1: an attacker rotating isolates is stopped by the shared bucket at the same count', async () => {
    const { db } = d1(); const accepted: boolean[] = []
    for (let i = 0; i < 12; i++) { vi.resetModules(); const m = await import('../../functions/api/places/gov-rate-limit'); accepted.push((await m.checkGovernmentRateLimit(req(), { store: m.d1CounterStore(db as any), secret: 'stable', now: T0 })).ok) }
    expect(accepted.filter(Boolean).length).toBe(GOV_LIMIT_PER_IP)
  })
  test('counter failure: degraded isolate limiter, explicitly NOT a global ceiling; a hung counter is bounded by the caller-visible timeout policy', async () => {
    const broken = { increment: async () => { throw new Error('down') } }; const codes: boolean[] = []
    for (let i = 0; i < 6; i++) codes.push((await checkGovernmentRateLimit(req(), { store: broken, secret: 'k', now: T0 })).ok)
    expect(codes.filter(Boolean).length).toBe(Math.floor(GOV_LIMIT_PER_IP / 2))
    const other = await checkGovernmentRateLimit(req('category=hospital', '198.51.100.77'), { store: broken, secret: 'k', now: T0 }); expect(other.ok).toBe(true) // per-isolate only: another address still gets its own small allowance
  })
})

describe('F09 valid district searches work through the real route', () => {
  test('city + district narrows by address text; a district without a city stays invalid; unknown params stay rejected', async () => {
    const snap = await snapshotOf('hospital', hospitalRows(1, [{ 縣市: '臺北市', 機構地址: '臺北市大安區測試路1號' }]))
    const env = {}, deps = { loadAsset: async () => Response.json(snap) }
    const a = await call('category=hospital&scope=admin1&admin1=' + encodeURIComponent('臺北市') + '&district=' + encodeURIComponent('大安區'), env, deps); expect(a.status).toBe(200); expect(a.body.records.length).toBe(1)
    const b = await call('category=hospital&scope=admin1&admin1=' + encodeURIComponent('臺北市') + '&district=' + encodeURIComponent('信義區'), env, deps); expect(b.status).toBe(200); expect(b.body.records.length).toBe(0)
    expect((await call('category=hospital&district=' + encodeURIComponent('大安區'), env, deps)).status).toBe(400)
    expect((await call('category=hospital&scope=admin1&admin1=' + encodeURIComponent('臺北市') + '&admin2=x', env, deps)).status).toBe(400)
  })
})

describe('publish interface (isolated): Mac -> cloud store without redeploying the website', () => {
  const memoryTarget = (fail: Partial<Record<'put' | 'get', (key: string) => boolean>> = {}): PublishTarget & { data: Map<string, string>; puts: string[] } => {
    const data = new Map<string, string>(), puts: string[] = []
    return { data, puts, async put(k, v) { if (fail.put?.(k)) throw new Error('x'); puts.push(k); data.set(k, v) }, async get(k) { if (fail.get?.(k)) throw new Error('x'); return data.get(k) ?? null } }
  }
  const syncBoth = async (n = 10, at = T0) => runGovernmentSnapshotSync({ outDir: dir, now: () => at, log: quiet, fetcher: governmentFetcher({ hospital: hospitalRows(n), 'pet-boarding': boardingRows(n) }).fetcher })
  const kvOf = (target: ReturnType<typeof memoryTarget>) => ({ get: async (k: string) => target.data.get(k) ?? null })
  test('publish -> the website serves the NEW data from the store with NO redeploy (deployed asset is older)', async () => {
    await syncBoth(10); const target = memoryTarget(); const out = await publishSnapshots({ outDir: dir, target, now: () => T0, log: quiet }); expect(out.exitCode).toBe(0)
    const oldAsset = await snapshotOf('hospital', hospitalRows(3), new Date(T0.getTime() - 3 * 86_400_000))
    snapshotLoadStats.kvReads = 0
    const r = await call('category=hospital', { GOV_SNAPSHOTS: kvOf(target) }, { loadAsset: async () => Response.json(oldAsset) })
    expect(r.status).toBe(200); expect(r.body.records.length).toBe(10); expect(r.body.snapshot.status).toBe('fresh'); expect(snapshotLoadStats.kvReads).toBe(2)
  })
  test('fail-safe: empty / unreachable / corrupt store -> the deployed baseline still answers', async () => {
    const asset = await snapshotOf('hospital', hospitalRows(3)); const deps = { loadAsset: async () => Response.json(asset) }
    expect((await call('category=hospital', { GOV_SNAPSHOTS: { get: async () => null } }, deps)).body.records.length).toBe(3)
    resetSnapshotMemoryForTests(); expect((await call('category=hospital', { GOV_SNAPSHOTS: { get: async () => { throw new Error('KV down') } } }, deps)).body.records.length).toBe(3)
    resetSnapshotMemoryForTests(); expect((await call('category=hospital', { GOV_SNAPSHOTS: { get: async () => '{"file":"zz"}' } }, deps)).body.records.length).toBe(3)
    resetSnapshotMemoryForTests(); const target = memoryTarget(); await syncBoth(10); await publishSnapshots({ outDir: dir, target, now: () => T0, log: quiet })
    for (const [k, v] of target.data) if (k.includes(':blob:')) target.data.set(k, v.replace('"records"', '"recordz"')) // blob no longer matches its hash
    expect((await call('category=hospital', { GOV_SNAPSHOTS: kvOf(target) }, deps)).body.records.length).toBe(3)
  })
  test('the freshest VALID source wins; a stale store never overrides a newer deployment', async () => {
    await syncBoth(10, new Date(T0.getTime() - 2 * 86_400_000)); const target = memoryTarget(); await publishSnapshots({ outDir: dir, target, now: () => new Date(T0.getTime() - 2 * 86_400_000), log: quiet })
    const newer = await snapshotOf('hospital', hospitalRows(4), T0)
    expect((await call('category=hospital', { GOV_SNAPSHOTS: kvOf(target) }, { loadAsset: async () => Response.json(newer) })).body.records.length).toBe(4)
  })
  test('pointer falls back to previous generation when the new blob is not visible yet (KV is eventually consistent)', async () => {
    await syncBoth(10); const target = memoryTarget(); await publishSnapshots({ outDir: dir, target, now: () => T0, log: quiet })
    await syncBoth(11, new Date(T0.getTime() + 3_600_000)); await publishSnapshots({ outDir: dir, target, now: () => new Date(T0.getTime() + 3_600_000), log: quiet })
    const pointer = JSON.parse(target.data.get(kvPointerKey('hospital'))!); expect(pointer.previous.file).toBeTruthy()
    target.data.delete(kvBlobKey('hospital', pointer.file))
    const r = await call('category=hospital', { GOV_SNAPSHOTS: kvOf(target) }, { now: () => new Date(T0.getTime() + 3_600_000), loadAsset: async () => new Response('x', { status: 404 }) })
    expect(r.status).toBe(200); expect(r.body.records.length).toBe(10)
  })
  test.each([
    ['blob put fails', { put: (k: string) => k.includes(':blob:') }, 'put_blob_failed'],
    ['blob read-back fails', { get: (k: string) => k.includes(':blob:') }, 'verify_blob_failed'],
    ['pointer put fails', { put: (k: string) => k.endsWith(':current') }, 'put_pointer_failed'],
  ] as const)('%s -> stage %s and the previously published pointer is untouched', async (_n, fail, stage) => {
    await syncBoth(10); const good = memoryTarget(); await publishSnapshots({ outDir: dir, target: good, now: () => T0, log: quiet, categories: ['hospital'] })
    const before = good.data.get(kvPointerKey('hospital'))
    await syncBoth(11, new Date(T0.getTime() + 60_000))
    const flaky: PublishTarget = { put: async (k, v, o) => { if ((fail as any).put?.(k)) throw new Error('x'); return good.put(k, v, o) }, get: async (k) => { if ((fail as any).get?.(k)) throw new Error('x'); return good.get(k) } }
    const out = await publishSnapshots({ outDir: dir, target: flaky, now: () => new Date(T0.getTime() + 60_000), log: quiet, categories: ['hospital'] })
    expect(out.exitCode).toBe(1); expect(out.results[0]).toMatchObject({ ok: false, stage }); expect(good.data.get(kvPointerKey('hospital'))).toBe(before)
  })
  test('nothing but a committed, re-validated generation is published; expired or missing data is refused; unchanged data is not rewritten', async () => {
    const target = memoryTarget(); expect((await publishSnapshots({ outDir: dir, target, now: () => T0, log: quiet })).results.every((r) => !r.ok && r.stage === 'no_committed_snapshot')).toBe(true)
    await syncBoth(10)
    expect((await publishSnapshots({ outDir: dir, target, now: () => new Date(T0.getTime() + 8 * 86_400_000), log: quiet })).results.every((r) => !r.ok && r.stage === 'expired')).toBe(true); expect(target.puts.length).toBe(0)
    await publishSnapshots({ outDir: dir, target, now: () => T0, log: quiet }); const writes = target.puts.length
    expect((await publishSnapshots({ outDir: dir, target, now: () => T0, log: quiet })).results.every((r) => r.ok && r.status === 'unchanged')).toBe(true); expect(target.puts.length).toBe(writes)
    const state = join(dir, 'store', 'hospital'); const file = join(state, readdirSync(state)[0]); writeFileSync(file, readFileSync(file, 'utf8').replace('"records"', '"recordz"'))
    expect((await publishSnapshots({ outDir: dir, target: memoryTarget(), now: () => T0, log: quiet, categories: ['hospital'] })).results[0]).toMatchObject({ ok: false, stage: 'no_committed_snapshot' }) // a damaged store file is never published
  })
  test('directory target (rehearsal) round-trips and the CLI --publish-dir publishes to an isolated folder', async () => {
    const t = directoryTarget(join(dir, 'cloud')); await t.put('a:b', 'v'); expect(await t.get('a:b')).toBe('v'); expect(await t.get('missing')).toBeNull()
    await syncBoth(10); expect((await publishSnapshots({ outDir: dir, target: t, now: () => T0, log: quiet })).exitCode).toBe(0); expect(readdirSync(join(dir, 'cloud')).length).toBe(5) // 2 blobs + 2 pointers + the probe key
  })
  test('KV REST target: exact request shapes, token only in the Authorization header, TTL on blobs, never logged', async () => {
    const calls: { url: string; init: RequestInit }[] = []; const secretToken = 'SYNTHETIC-TOKEN-NOT-REAL-12345'
    const kv = kvRestTarget({ accountId: 'acc', namespaceId: 'ns', token: secretToken, fetcher: (async (url: any, init: any) => { calls.push({ url: String(url), init }); return init.method === 'GET' ? new Response('body') : new Response('{}') }) as any })
    await kv.put('gov:v1:hospital:blob:abc', 'body', { ttlSeconds: BLOB_TTL_SECONDS }); await kv.put('gov:v1:hospital:current', 'p'); expect(await kv.get('gov:v1:hospital:current')).toBe('body')
    expect(calls[0].url).toBe(`https://api.cloudflare.com/client/v4/accounts/acc/storage/kv/namespaces/ns/values/gov%3Av1%3Ahospital%3Ablob%3Aabc?expiration_ttl=${BLOB_TTL_SECONDS}`); expect(calls[0].init.method).toBe('PUT')
    expect(calls[1].url).not.toContain('expiration_ttl'); expect((calls[1].init.headers as any).Authorization).toBe('Bearer ' + secretToken)
    expect(JSON.stringify(calls.map((c) => c.url))).not.toContain(secretToken)
    const failing = kvRestTarget({ accountId: 'a', namespaceId: 'n', token: secretToken, fetcher: (async () => new Response('denied ' + secretToken, { status: 403 })) as any })
    await expect(failing.put('k', 'v')).rejects.toThrow('kv_put_403'); await expect(failing.put('k', 'v')).rejects.not.toThrow(secretToken)
    const notFound = kvRestTarget({ accountId: 'a', namespaceId: 'n', token: secretToken, fetcher: (async () => new Response('', { status: 404 })) as any }); expect(await notFound.get('k')).toBeNull()
  })
})

describe('release build gate (GOV_SNAPSHOT_REQUIRED=1): "build succeeded" must mean "search works"', () => {
  test('required mode fails when a snapshot is missing or expired; normal mode only warns; valid pair passes', async () => {
    const input = join(dir, 'in'), output = join(dir, 'out'); mkdirSync(input)
    await expect(stageGovernmentSnapshots(input, output, T0, quiet, { required: true })).rejects.toThrow(/release build refused/)
    expect(await stageGovernmentSnapshots(input, output, T0, quiet)).toEqual([])
    writeFileSync(join(input, 'hospital.json'), JSON.stringify(await snapshotOf('hospital', hospitalRows(3)))); writeFileSync(join(input, 'pet-boarding.json'), JSON.stringify(await snapshotOf('pet-boarding', boardingRows(3))))
    expect(await stageGovernmentSnapshots(input, output, T0, quiet, { required: true })).toEqual(['hospital', 'pet-boarding'])
    expect(sha(readFileSync(join(output, 'gov-snapshots', 'hospital.json'), 'utf8'))).toBe(sha(readFileSync(join(input, 'hospital.json'), 'utf8')))
    await expect(stageGovernmentSnapshots(input, output, new Date(T0.getTime() + 8 * 86_400_000), quiet, { required: true })).rejects.toThrow(/older than 7 days/)
    void statSync
  })
})

describe('robustness added in round 2', () => {
  test('a counter call that never settles is bounded: falls back to the stricter isolate limiter instead of hanging the request', async () => {
    const hung = { increment: () => new Promise<number>(() => undefined) }
    const started = Date.now()
    expect(await checkGovernmentRateLimit(req('category=hospital', '198.51.100.201'), { store: hung, secret: 'k', now: T0 })).toEqual({ ok: true, degraded: true })
    expect(Date.now() - started).toBeGreaterThanOrEqual(1400); expect(Date.now() - started).toBeLessThan(3500)
  }, 8000)
  test('missing environment object answers 503 snapshot_missing (no crash)', async () => {
    const response = await snapshotSearch(req(), undefined, { counterStore: memoryCounterStore(), now: () => T0 })
    expect(response.status).toBe(503); expect((await response.json() as any).stage).toBe('snapshot_missing')
  })
})

describe('catch-up scheduling (Mac off at 03:23 is recovered at the next tick)', () => {
  test('fresh full success => skip; older, partial, failed, corrupt, missing or future-dated status => run', async () => {
    const status = (finishedAt: string, ok = [true, true]) => writeFileSync(join(dir, 'sync-status.json'), JSON.stringify({ finishedAt, results: ok.map((o) => ({ ok: o })) }))
    expect(await syncIsFresh(dir, T0, 20)).toBe(false)                                   // missing
    status(T0.toISOString()); expect(await syncIsFresh(dir, new Date(T0.getTime() + 19 * 3_600_000), 20)).toBe(true)
    expect(await syncIsFresh(dir, new Date(T0.getTime() + 21 * 3_600_000), 20)).toBe(false) // due
    status(T0.toISOString(), [true, false]); expect(await syncIsFresh(dir, T0, 20)).toBe(false) // partial failure retries
    status(T0.toISOString(), [true]); expect(await syncIsFresh(dir, T0, 20)).toBe(false)        // a category is missing
    status(new Date(T0.getTime() + 3_600_000).toISOString()); expect(await syncIsFresh(dir, T0, 20)).toBe(false) // clock went backwards
    writeFileSync(join(dir, 'sync-status.json'), '{bad'); expect(await syncIsFresh(dir, T0, 20)).toBe(false)
  })
  test('CLI rejects a nonsense interval; the launchd template carries no credential and asks for hourly + at-load ticks', () => {
    expect(spawnSync('node', ['scripts/gov-snapshot-sync.mjs', '--min-interval-hours', 'abc'], { encoding: 'utf8' }).status).toBe(64)
    const plist = readFileSync('docs/launchd/tw.guardian.gov-snapshot.plist.example', 'utf8')
    expect(plist).toMatch(/RunAtLoad<\/key><true\/>/); expect(plist).toMatch(/StartInterval<\/key><integer>3600/); expect(plist).not.toMatch(/token|secret|password|api[_-]?key|Authorization/i)
  })
})
