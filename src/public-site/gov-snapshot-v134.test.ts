import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, utimesSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resourceSearch, governmentRecords, publicNoticeRecords } from '../../functions/api/places/search'
import { snapshotSearch, resetSnapshotMemoryForTests, snapshotLoadStats, SNAPSHOT_MEMORY_TTL_MS } from '../../functions/api/places/gov-snapshot-reader'
import type { CacheLike, GovSearchDeps } from '../../functions/api/places/gov-snapshot-reader'
import { SNAPSHOT_DELAYED_AFTER_MS, SNAPSHOT_EXPIRED_AFTER_MS, buildSnapshot, currentRecords, snapshotFreshness, validateSnapshot } from '../../functions/api/places/gov-snapshot-contract'
import type { SnapshotCategory } from '../../functions/api/places/gov-snapshot-contract'
import { GOV_LIMIT_GLOBAL, GOV_LIMIT_PER_IP, checkGovernmentRateLimit, d1CounterStore, memoryCounterStore } from '../../functions/api/places/gov-rate-limit'
import { SYNC_LOCK_STALE_MS, realFs, runGovernmentSnapshotSync } from '../../scripts/lib/gov-snapshot-sync-core'
import type { SyncFs } from '../../scripts/lib/gov-snapshot-sync-core'
import { stageGovernmentSnapshots } from '../../scripts/lib/gov-snapshot-stage'
import { T0, boardingRows, governmentFetcher, hospitalRows, responseFor, snapshotOf } from './gov-snapshot-fixtures'
import { governmentSources } from './search-contract'

const sha = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
const asDays = (days: number) => new Date(T0.getTime() + days * 86_400_000)
let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'gov-v134-')); resetSnapshotMemoryForTests(); snapshotLoadStats.assetReads = 0; snapshotLoadStats.cacheHits = 0 })
afterEach(() => { rmSync(dir, { recursive: true, force: true }); vi.unstubAllGlobals(); vi.restoreAllMocks() })
const quiet = () => undefined
const sync = (opts: Partial<Parameters<typeof runGovernmentSnapshotSync>[0]> & { rows?: Parameters<typeof governmentFetcher>[0] }) => runGovernmentSnapshotSync({ outDir: dir, now: () => T0, log: quiet, fetcher: governmentFetcher(opts.rows ?? { hospital: hospitalRows(10), 'pet-boarding': boardingRows(10) }).fetcher, ...opts })
const current = (c: SnapshotCategory) => join(dir, 'current', `${c}.json`)

// ---------------------------------------------------------------- sync: failures never overwrite good data
describe('S2/C04 government download or validation fails -> the previous good snapshot is never overwritten', () => {
  test('first run publishes both registries with manifest (counts, hash, real fetch time) that the website validator accepts', async () => {
    const result = await sync({})
    expect(result.exitCode).toBe(0)
    for (const c of ['hospital', 'pet-boarding'] as const) {
      const file = JSON.parse(readFileSync(current(c), 'utf8'))
      expect(file.manifest).toMatchObject({ schemaVersion: 1, category: c, rawRows: 10, records: 10, upstreamFetchedAt: T0.toISOString(), sourceUrl: governmentSources[c].url })
      expect((await validateSnapshot(file, c, T0)).ok).toBe(true)
    }
    expect(existsSync(join(dir, 'previous', 'hospital.json'))).toBe(false)
  })
  const bad: [string, Parameters<typeof governmentFetcher>[0], string][] = [
    ['timeout', { hospital: Object.assign(new Error('x'), { name: 'TimeoutError' }) }, 'timeout'],
    ['network error', { hospital: new TypeError('fetch failed') }, 'network'],
    ['HTTP 403', { hospital: new Response('no', { status: 403 }) }, 'http_status'],
    ['redirect', { hospital: new Response('', { status: 302, headers: { Location: 'https://evil.example/' } }) }, 'redirect'],
    ['oversized', { hospital: new Response('[]', { status: 200, headers: { 'Content-Length': '99999999' } }) }, 'too_large'],
    ['not JSON', { hospital: new Response('<html>blocked</html>', { status: 200 }) }, 'invalid_json'],
    ['wrong schema', { hospital: [{ foo: 1 }] }, 'invalid_schema'],
    ['empty registry', { hospital: [] }, 'empty'],
  ]
  test.each(bad)('%s: current file is byte-identical afterwards, other source still syncs, exit code 1', async (_name, rows, stage) => {
    await sync({})
    const before = sha(current('hospital')), beforePrev = existsSync(join(dir, 'previous', 'hospital.json'))
    const result = await sync({ rows: { ...rows, 'pet-boarding': boardingRows(10) } })
    expect(result.exitCode).toBe(1)
    expect(result.results.find((r) => r.category === 'hospital')).toMatchObject({ ok: false, stage })
    expect(result.results.find((r) => r.category === 'pet-boarding')?.ok).toBe(true)
    expect(sha(current('hospital'))).toBe(before)
    expect(existsSync(join(dir, 'previous', 'hospital.json'))).toBe(beforePrev)
  })
  test('large shrink (>30%) is refused until a human accepts it; a normal change is published and the old file kept as previous', async () => {
    await sync({ rows: { hospital: hospitalRows(100), 'pet-boarding': boardingRows(10) } })
    const before = sha(current('hospital'))
    const shrunk = await sync({ rows: { hospital: hospitalRows(60), 'pet-boarding': boardingRows(10) } })
    expect(shrunk.results.find((r) => r.category === 'hospital')).toMatchObject({ ok: false, stage: 'shrink' }); expect(sha(current('hospital'))).toBe(before)
    expect((await sync({ rows: { hospital: hospitalRows(60), 'pet-boarding': boardingRows(10) }, acceptShrink: true })).exitCode).toBe(0)
    expect(JSON.parse(readFileSync(current('hospital'), 'utf8')).manifest.records).toBe(60)
    expect(JSON.parse(readFileSync(join(dir, 'previous', 'hospital.json'), 'utf8')).manifest.records).toBe(100)
    expect((await sync({ rows: { hospital: hospitalRows(50), 'pet-boarding': boardingRows(10) } })).exitCode).toBe(0) // 60 -> 50 is within 30%
  })
  test('the sync sends no credentials or cookies: only Accept, only the two whitelisted government endpoints', async () => {
    const { fetcher, calls } = governmentFetcher({ hospital: hospitalRows(3), 'pet-boarding': boardingRows(3) })
    await runGovernmentSnapshotSync({ outDir: dir, now: () => T0, log: quiet, fetcher })
    expect(calls.map((c) => c.url).sort()).toEqual([governmentSources.hospital.endpoint, governmentSources['pet-boarding'].endpoint].sort())
    for (const call of calls) expect(Object.keys(call.headers).sort()).toEqual(['accept'])
  })
})

// ---------------------------------------------------------------- sync: interruption never leaves half data
describe('S3 an interruption at ANY step never produces half-written data', () => {
  const faulty = (failFrom: number, partialWrite = false) => { let n = 0; const fs: SyncFs = { ...realFs,
    writeFile: async (p, d, o) => { if (++n >= failFrom) { if (partialWrite && p.endsWith('.tmp')) await realFs.writeFile(p, d.slice(0, Math.floor(d.length / 2)), o); throw new Error('boom') } await realFs.writeFile(p, d, o) },
    rename: async (a, b) => { if (++n >= failFrom) throw new Error('boom'); await realFs.rename(a, b) },
    copyFile: async (a, b) => { if (++n >= failFrom) throw new Error('boom'); await realFs.copyFile(a, b) },
    readFile: async (p, e) => { if (++n >= failFrom) throw new Error('boom'); return realFs.readFile(p, e) },
    rm: async (p, o) => { if (n >= failFrom) throw new Error('boom'); await realFs.rm(p, o) } }
    return fs }
  test.each(Array.from({ length: 22 }, (_, i) => i + 1))('failure from file-operation #%i onward: current/ is always a complete valid snapshot (old or new)', async (failFrom) => {
    await sync({}); const oldHash = { h: sha(current('hospital')), b: sha(current('pet-boarding')) }
    await sync({ rows: { hospital: hospitalRows(11), 'pet-boarding': boardingRows(11) }, fs: faulty(failFrom, failFrom % 2 === 0), now: () => asDays(1) }).catch(() => undefined)
    for (const c of ['hospital', 'pet-boarding'] as const) {
      const text = readFileSync(current(c), 'utf8')
      const verdict = await validateSnapshot(JSON.parse(text), c, asDays(1))
      expect(verdict.ok, `current/${c} must stay valid`).toBe(true)
      expect([10, 11]).toContain((verdict as { snapshot: { records: unknown[] } }).snapshot.records.length)
    }
    // recovery: once the lock is stale a clean run succeeds and removes leftovers
    // V1.3.5 time-bomb fix: the injected clock (T0+2d = 2026-12-15) is an absolute date, the lock mtime is the REAL clock; once real time passed T0+2d the leftover lock
    // could never look 'stale'. Make the premise of this step explicit (the crashed run's lock is older than the stale window). Assertions below are unchanged.
    try { utimesSync(join(dir, '.lock'), T0, T0) } catch { /* no leftover lock: nothing to age */ }
    const recovery = await sync({ rows: { hospital: hospitalRows(12), 'pet-boarding': boardingRows(12) }, now: () => asDays(2) })
    expect(recovery.exitCode).toBe(0); expect(readdirSync(join(dir, 'staging'))).toEqual([])
    expect(oldHash.h).toBeTruthy()
  })
  test('overlapping runs: the second exits "locked" and changes nothing; a crashed run lock older than 30 min is recovered', async () => {
    let release!: () => void; const gate = new Promise<void>((r) => { release = r })
    const slow = (async () => { await gate; return responseFor(hospitalRows(5)) }) as unknown as typeof fetch
    const first = runGovernmentSnapshotSync({ outDir: dir, now: () => T0, log: quiet, fetcher: slow, categories: ['hospital'] })
    await new Promise((r) => setTimeout(r, 30))
    const second = await sync({}); expect(second).toMatchObject({ status: 'locked', exitCode: 2 }); expect(existsSync(current('hospital'))).toBe(false)
    release(); expect((await first).exitCode).toBe(0)
    writeFileSync(join(dir, '.lock'), '{"pid":1}'); expect((await sync({})).status).toBe('locked') // fresh lock
    const old = new Date(Date.now() - SYNC_LOCK_STALE_MS - 60_000); (await import('node:fs')).utimesSync(join(dir, '.lock'), old, old)
    expect((await runGovernmentSnapshotSync({ outDir: dir, now: () => new Date(), log: quiet, fetcher: governmentFetcher({ hospital: hospitalRows(5), 'pet-boarding': boardingRows(5) }).fetcher })).exitCode).toBe(0)
  })
})

// ---------------------------------------------------------------- reader helpers
const request = (query: string, init: RequestInit = {}) => new Request('https://example.test/api/places/search?' + query, { ...init, headers: { 'CF-Connecting-IP': '203.0.113.9', ...(init.headers as Record<string, string> | undefined) } })
const assetsFor = async (at = T0, over: Partial<Record<SnapshotCategory, unknown>> = {}) => {
  const files = { hospital: await snapshotOf('hospital', hospitalRows(20), at), 'pet-boarding': await snapshotOf('pet-boarding', boardingRows(20, '2027-12-31'), at), ...over }
  const loadAsset = vi.fn(async (category: SnapshotCategory) => over[category] instanceof Response ? (over[category] as Response).clone() : Response.json(files[category]))
  return { loadAsset }
}
const call = async (query: string, deps: GovSearchDeps = {}, init: RequestInit = {}) => { const r = await snapshotSearch(request(query, init), {}, { counterStore: memoryCounterStore(), limits: { perIp: 10_000, global: 10_000 }, ...deps }); return { status: r.status, headers: r.headers, body: await r.json() as any } }
const noGovernmentFetch = () => { const spy = vi.fn(async () => { throw new Error('GOVERNMENT_FETCH_FORBIDDEN') }); vi.stubGlobal('fetch', spy); return spy }

describe('S1 Mac off / disconnected: the website keeps serving a valid snapshot', () => {
  test('3 days without any sync -> still 200, marked delayed, zero outgoing requests', async () => {
    const spy = noGovernmentFetch(); const { loadAsset } = await assetsFor()
    const r = await call('category=hospital', { loadAsset, now: () => asDays(3) })
    expect(r.status).toBe(200); expect(r.body.records.length).toBe(20)
    expect(r.body.snapshot).toMatchObject({ status: 'delayed', ageHours: 72 }); expect(spy).not.toHaveBeenCalled()
  })
  test('C07 freshness thresholds: <24h fresh, >=24h delayed', async () => {
    expect(snapshotFreshness({ upstreamFetchedAt: T0.toISOString() }, new Date(T0.getTime() + SNAPSHOT_DELAYED_AFTER_MS - 1)).status).toBe('fresh')
    expect(snapshotFreshness({ upstreamFetchedAt: T0.toISOString() }, new Date(T0.getTime() + SNAPSHOT_DELAYED_AFTER_MS)).status).toBe('delayed')
  })
})

describe('S4 older than 7 days: stop serving, say so clearly (never an empty 200)', () => {
  test('exactly at the limit -> 503 snapshot_expired; one ms before -> still served', async () => {
    const { loadAsset } = await assetsFor()
    expect((await call('category=hospital', { loadAsset, now: () => new Date(T0.getTime() + SNAPSHOT_EXPIRED_AFTER_MS - 1) })).status).toBe(200)
    resetSnapshotMemoryForTests()
    const r = await call('category=hospital', { loadAsset, now: () => new Date(T0.getTime() + SNAPSHOT_EXPIRED_AFTER_MS) })
    expect(r).toMatchObject({ status: 503, body: { error: 'government_source_unavailable', stage: 'snapshot_expired' } }); expect(r.body.records).toBeUndefined()
  })
  test('expiry is enforced even when the parsed copy is already in memory (checked on every request)', async () => {
    const { loadAsset } = await assetsFor(); const t = { now: asDays(6) }
    expect((await call('category=pet-boarding', { loadAsset, now: () => t.now })).status).toBe(200)
    t.now = asDays(8); expect((await call('category=pet-boarding', { loadAsset, now: () => t.now })).body.stage).toBe('snapshot_expired')
  })
  test.each([['asset 404', new Response('x', { status: 404 }), 'snapshot_missing'], ['SPA fallback html with 200', new Response('<!doctype html><title>x</title>', { status: 200 }), 'snapshot_invalid'], ['not json', new Response('{"a":', { status: 200 }), 'snapshot_invalid']] as const)('%s -> 503 %s, never an empty 200', async (_n, response, stage) => {
    const { loadAsset } = await assetsFor(T0, { hospital: response })
    const r = await call('category=hospital', { loadAsset, now: () => T0 }); expect(r).toMatchObject({ status: 503, body: { stage } })
  })
  test('tampered / wrong / future-dated / empty snapshots are rejected', async () => {
    const good = await snapshotOf('hospital', hospitalRows(5))
    const cases: [string, unknown][] = [
      ['hash mismatch', { ...good, records: [{ ...good.records[0], phone: '0900000000' }, ...good.records.slice(1)] }],
      ['count mismatch', { ...good, manifest: { ...good.manifest, records: 99 } }],
      ['wrong category', await snapshotOf('pet-boarding', boardingRows(5))],
      ['future-dated (would look fresh forever)', { ...good, manifest: { ...good.manifest, upstreamFetchedAt: '2030-01-01T00:00:00.000Z' } }],
      ['empty records', { manifest: { ...good.manifest, records: 0 }, records: [] }],
      ['foreign source url', { ...good, manifest: { ...good.manifest, sourceUrl: 'https://evil.example/' } }],
    ]
    for (const [name, value] of cases) { resetSnapshotMemoryForTests(); const r = await call('category=hospital', { loadAsset: async () => Response.json(value), now: () => T0 }); expect(r.status, name).toBe(503); expect(r.body.stage, name).toBe('snapshot_invalid') }
  })
})

describe('C01/S5 heavy repeated searching never re-downloads the government registry', () => {
  test('100 different city/keyword queries: 0 government requests, static asset read once per category', async () => {
    const spy = noGovernmentFetch(); const { loadAsset } = await assetsFor()
    const cities = ['臺北市', '新北市', '桃園市', '臺中市', '高雄市']
    for (let i = 0; i < 100; i++) { const r = await call(`category=${i % 2 ? 'hospital' : 'pet-boarding'}&admin1=${encodeURIComponent(cities[i % 5])}&q=${encodeURIComponent('關鍵字' + i)}`, { loadAsset, now: () => T0 }); expect(r.status).toBe(200) }
    expect(spy).not.toHaveBeenCalled(); expect(loadAsset).toHaveBeenCalledTimes(2)
  })
  test('20 simultaneous first requests share a single load', async () => {
    const { loadAsset } = await assetsFor()
    const all = await Promise.all(Array.from({ length: 20 }, () => call('category=hospital', { loadAsset, now: () => T0 })))
    expect(all.every((r) => r.status === 200)).toBe(true); expect(loadAsset).toHaveBeenCalledTimes(1)
  })
  test('parsed copy is refreshed after the fixed 60-minute TTL only', async () => {
    const { loadAsset } = await assetsFor(); const t = { now: T0 }
    await call('category=hospital', { loadAsset, now: () => t.now }); t.now = new Date(T0.getTime() + SNAPSHOT_MEMORY_TTL_MS - 1); await call('category=hospital', { loadAsset, now: () => t.now }); expect(loadAsset).toHaveBeenCalledTimes(1)
    t.now = new Date(T0.getTime() + SNAPSHOT_MEMORY_TTL_MS); await call('category=hospital', { loadAsset, now: () => t.now }); expect(loadAsset).toHaveBeenCalledTimes(2)
  })
})

describe('C02 cold isolate / cold Cache API still serves from the deployed snapshot (no government wait)', () => {
  const fakeCache = () => { const store = new Map<string, Response>(); const puts: string[] = []; const cache: CacheLike = { match: async (k) => store.get(String(k))?.clone(), put: async (k, r) => { puts.push(String(k)); store.set(String(k), r) } }; return { cache, puts, store } }
  test('cold cache: reads the static asset and fills the cache with a query-independent key; new isolate then hits the cache without any asset read', async () => {
    const spy = noGovernmentFetch(); const { loadAsset } = await assetsFor(); const { cache, puts } = fakeCache()
    expect((await call('category=hospital&q=a', { loadAsset, cache, now: () => T0 })).status).toBe(200)
    expect((await call('category=hospital&q=zzz&admin1=%E8%87%BA%E5%8C%97%E5%B8%82', { loadAsset, cache, now: () => T0 })).status).toBe(200)
    expect(puts).toEqual(['https://gov-snapshot.internal/v1/hospital']) // no q / location / query string in the key
    resetSnapshotMemoryForTests(); loadAsset.mockClear()
    const r = await call('category=hospital', { loadAsset, cache, now: () => T0 })
    expect(r.status).toBe(200); expect(loadAsset).not.toHaveBeenCalled(); expect(snapshotLoadStats.cacheHits).toBe(1); expect(spy).not.toHaveBeenCalled()
  })
  test('a poisoned / corrupt cache entry is ignored (falls back to the asset); cache failures never fail the request', async () => {
    const { loadAsset } = await assetsFor(); const bad: CacheLike = { match: async () => new Response('{"manifest":1}'), put: async () => { throw new Error('quota') } }
    expect((await call('category=hospital', { loadAsset, cache: bad, now: () => T0 })).status).toBe(200)
    const throwing: CacheLike = { match: async () => { throw new Error('x') }, put: async () => undefined }; resetSnapshotMemoryForTests()
    expect((await call('category=hospital', { loadAsset, cache: throwing, now: () => T0 })).status).toBe(200)
  })
  test('private/merchant data is never cached: the cache only ever receives validated government snapshots', async () => {
    const { loadAsset } = await assetsFor(); const { cache, store } = fakeCache(); await call('category=hospital', { loadAsset, cache, now: () => T0 })
    for (const response of store.values()) { const body = await response.clone().text(); expect(body).not.toMatch(/token|owner|merchant|contact/i); expect(response.headers.get('Cache-Control')).toBe('public, max-age=3600') }
  })
})

describe('C03/C05/C06 same results as the live path; honest timestamps; permits judged at read time', () => {
  const stripTime = (rows: any[]) => rows.map(({ fetchedAt, ...rest }) => rest)
  test('hospital / boarding / SOS results equal the previous live-fetch implementation for the same data', async () => {
    const sosNotice = publicNoticeRecords('sos')[0]
    const hospital = hospitalRows(30, [{ 縣市: sosNotice.location.admin1, 機構名稱: sosNotice.name['zh-TW'], 字號: 'SOS-1' }]); const boarding = boardingRows(30)
    const { fetcher } = governmentFetcher({ hospital, 'pet-boarding': boarding })
    const { loadAsset } = await assetsFor(T0, { hospital: await snapshotOf('hospital', hospital), 'pet-boarding': await snapshotOf('pet-boarding', boarding) })
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(T0)
    try {
      for (const q of ['category=hospital', 'category=hospital&admin1=%E8%87%BA%E5%8C%97%E5%B8%82', 'category=pet-boarding&q=%E6%97%85%E9%A4%A8', 'category=pet-boarding&admin1=%E6%96%B0%E5%8C%97%E5%B8%82&q=3', `category=sos&admin1=${encodeURIComponent(sosNotice.location.admin1)}`]) {
        resetSnapshotMemoryForTests()
        const live = await (await resourceSearch(request(q), fetcher)).json() as any; const snap = await call(q, { loadAsset, now: () => T0 })
        expect(snap.status, q).toBe(200); expect(stripTime(snap.body.records), q).toEqual(stripTime(live.records))
      }
    } finally { vi.useRealTimers() }
  })
  test('C05 fetchedAt is the sync time, not rewritten to "now" when read days later', async () => {
    const { loadAsset } = await assetsFor(); const r = await call('category=hospital', { loadAsset, now: () => asDays(4) })
    expect(new Set(r.body.records.map((x: any) => x.fetchedAt))).toEqual(new Set([T0.toISOString()])); expect(r.body.snapshot.upstreamFetchedAt).toBe(T0.toISOString())
  })
  test('C06 a boarding permit that lapses after the sync disappears at Taipei midnight without any new sync; snapshot age never extends it', async () => {
    const rows = boardingRows(3, '2026-12-14'); const snap = await snapshotOf('pet-boarding', rows)
    expect(currentRecords(snap, new Date('2026-12-14T15:59:59Z')).length).toBe(3) // 2026-12-14 23:59:59 Taipei: still valid that day
    expect(currentRecords(snap, new Date('2026-12-14T16:00:00Z')).length).toBe(0)  // 2026-12-15 00:00 Taipei: gone
    const { loadAsset } = await assetsFor(T0, { 'pet-boarding': snap })
    expect((await call('category=pet-boarding', { loadAsset, now: () => new Date('2026-12-14T15:59:59Z') })).body.records.length).toBe(3)
    resetSnapshotMemoryForTests(); expect((await call('category=pet-boarding', { loadAsset, now: () => new Date('2026-12-14T16:00:00Z') })).body.records.length).toBe(0)
  })
  test('SOS stays a unique-match lookup (not promoted to a live-emergency guarantee) and works from the snapshot', async () => {
    const sosNotice = publicNoticeRecords('sos')[0]; const hospital = hospitalRows(5, [{ 縣市: sosNotice.location.admin1, 機構名稱: sosNotice.name['zh-TW'], 字號: 'SOS-1' }, { 縣市: sosNotice.location.admin1, 機構名稱: sosNotice.name['zh-TW'], 字號: 'SOS-DUP', 機構地址: '另一地址' }])
    const { loadAsset } = await assetsFor(T0, { hospital: await snapshotOf('hospital', hospital) })
    expect((await call(`category=sos&admin1=${encodeURIComponent(sosNotice.location.admin1)}`, { loadAsset, now: () => T0 })).body.records.some((r: any) => r.name['zh-TW'] === sosNotice.name['zh-TW'])).toBe(false) // ambiguous match => excluded
  })
})

// ---------------------------------------------------------------- rate limit / cache bypass
describe('A01-A03/S6 rate limit and cache cannot be bypassed', () => {
  const limited = async (extra: Partial<GovSearchDeps> = {}) => ({ loadAsset: (await assetsFor()).loadAsset, now: () => T0, counterStore: memoryCounterStore(), limits: undefined, ...extra })
  test('A01 request L+1 -> 429 + Retry-After, no snapshot read for it; another IP is unaffected; window rollover resets', async () => {
    const deps = await limited(); const ip = (n: string) => ({ headers: { 'CF-Connecting-IP': n } })
    for (let i = 0; i < GOV_LIMIT_PER_IP; i++) expect((await call('category=hospital', deps, ip('198.51.100.1'))).status).toBe(200)
    const blocked = await call('category=hospital', deps, ip('198.51.100.1'))
    expect(blocked.status).toBe(429); expect(blocked.body).toEqual({ error: 'rate_limited' }); expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThanOrEqual(1); expect(Number(blocked.headers.get('Retry-After'))).toBeLessThanOrEqual(60)
    expect((await call('category=hospital', deps, ip('198.51.100.2'))).status).toBe(200)
    expect((await call('category=hospital', { ...deps, now: () => new Date(T0.getTime() + 61_000) }, ip('198.51.100.1'))).status).toBe(200)
  })
  test('A01 global ceiling: request G+1 from many different IPs -> 429', async () => {
    const deps = await limited(); let blockedAt = 0
    for (let i = 1; i <= GOV_LIMIT_GLOBAL + 5; i++) { const r = await call('category=hospital', deps, { headers: { 'CF-Connecting-IP': `192.0.2.${i}` } }); if (r.status === 429 && !blockedAt) blockedAt = i }
    expect(blockedAt).toBe(GOV_LIMIT_GLOBAL + 1)
  })
  test('S6 cannot be bypassed with spoofed forwarding headers, cache-busting headers, query games, or by removing the IP header', async () => {
    const deps = await limited(); const sent: number[] = []
    for (let i = 0; i < GOV_LIMIT_PER_IP + 3; i++) {
      const r = await call(`category=hospital&q=${i}`, deps, { headers: { 'CF-Connecting-IP': '198.51.100.7', 'X-Forwarded-For': `10.0.0.${i}`, 'X-Real-IP': `10.1.0.${i}`, Forwarded: `for=10.2.0.${i}`, 'Cache-Control': 'no-cache', Pragma: 'no-cache', 'User-Agent': 'agent-' + i } })
      sent.push(r.status)
    }
    expect(sent.filter((s) => s === 200).length).toBe(GOV_LIMIT_PER_IP); expect(sent.slice(GOV_LIMIT_PER_IP)).toEqual([429, 429, 429])
    for (const junk of ['category=hospital&nocache=1', 'category=hospital&refresh=1', 'category=hospital&_=1', 'category=hospital&url=https://evil.example/', 'category=hospital&endpoint=x', 'category=hospital&source=x']) expect((await call(junk, deps)).status, junk).toBe(400)
    const anon = await limited(); const statuses: number[] = []
    for (let i = 0; i < GOV_LIMIT_PER_IP + 2; i++) { const r = await snapshotSearch(new Request('https://example.test/api/places/search?category=hospital'), {}, { ...anon, limits: undefined }); statuses.push(r.status) } // no CF-Connecting-IP at all
    expect(statuses.filter((s) => s === 429).length).toBeGreaterThan(0) // the shared "unknown" bucket is limited, not exempt
  })
  test('A02 method / origin / query are validated BEFORE any counter write or snapshot read', async () => {
    const store = memoryCounterStore(); const spy = vi.spyOn(store, 'increment'); const deps = await limited({ counterStore: store })
    expect((await call('category=hospital', deps, { method: 'POST' })).status).toBe(405)
    expect((await call('category=hospital', deps, { headers: { Origin: 'https://evil.example' } })).status).toBe(403)
    expect((await call('category=hospital', deps, { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status).toBe(403)
    expect((await call('category=hospital&q=' + 'x'.repeat(101), deps)).status).toBe(400)
    expect((await call('category=nonexistent', deps)).status).toBe(400)
    expect(spy).not.toHaveBeenCalled(); expect(deps.loadAsset).not.toHaveBeenCalled()
  })
  test('A03 counter store failure -> stricter in-isolate limit, never unlimited, never a government download', async () => {
    const spy = noGovernmentFetch(); const broken = { increment: async () => { throw new Error('d1 down') } }; const deps = await limited({ counterStore: broken })
    const codes: number[] = []; for (let i = 0; i < GOV_LIMIT_PER_IP; i++) codes.push((await call('category=hospital', { ...deps, limits: undefined }, { headers: { 'CF-Connecting-IP': '198.51.100.99' } })).status)
    expect(codes.filter((c) => c === 200).length).toBe(Math.floor(GOV_LIMIT_PER_IP / 2)); expect(codes.at(-1)).toBe(429); expect(spy).not.toHaveBeenCalled()
  })
  test('the D1 counter rejects abnormal rows (fail closed into the degraded limiter) and uses the existing atomic upsert', async () => {
    const seen: string[] = []; const db = (row: unknown) => ({ prepare: (sql: string) => { seen.push(sql); return { bind: () => ({ first: async () => row, run: async () => ({}) }) } } })
    await expect(d1CounterStore(db(null)).increment('k', 1)).rejects.toThrow(); await expect(d1CounterStore(db({ count: 'x' })).increment('k', 1)).rejects.toThrow(); await expect(d1CounterStore(db({ count: -1 })).increment('k', 1)).rejects.toThrow()
    expect(await d1CounterStore(db({ count: 3 })).increment('k', 1)).toBe(3); expect(seen[0]).toContain('ON CONFLICT(key,window) DO UPDATE SET count=count+1 RETURNING count')
  })
  test('counter keys hold an HMAC only: no raw IP, no search text; different secrets give different keys', async () => {
    const keys: string[] = []; const store = { increment: async (k: string) => { keys.push(k); return 1 } }
    await checkGovernmentRateLimit(request('category=hospital&q=%E7%A7%81%E4%BA%BA%E9%97%9C%E9%8D%B5%E5%AD%97'), { store, secret: 'secret-one', now: T0 })
    await checkGovernmentRateLimit(request('category=hospital'), { store, secret: 'secret-two', now: T0 })
    expect(keys.join(' ')).not.toMatch(/203\.0\.113\.9|私人關鍵字/); expect(keys[0]).not.toBe(keys[2]); expect(keys.every((k) => k.startsWith('gov-search:'))).toBe(true)
  })
  test('logs on failure contain fixed codes only (no URL, IP, query text)', async () => {
    const logs: string[] = []; for (const m of ['error', 'warn', 'info', 'log'] as const) vi.spyOn(console, m).mockImplementation((...a) => { logs.push(a.join(' ')) })
    await call('category=hospital&q=%E7%A7%81%E4%BA%BA%E9%97%9C%E9%8D%B5%E5%AD%97', { loadAsset: async () => new Response('x', { status: 404 }), now: () => T0 })
    const text = logs.join('\n'); expect(text).toContain('snapshot_missing'); expect(text).not.toMatch(/203\.0\.113\.9|私人關鍵字|https?:\/\//)
  })
})

// ---------------------------------------------------------------- credentials / build gate / CLI
describe('S7 credentials stay in the authorised environment, never in GitHub', () => {
  const tracked = () => { try { return execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean) } catch { return [] as string[] } }
  const textFile = (f: string) => { if (/\.(png|jpe?g|webp|gif|ico|woff2?|zip|gz|pdf|mp4)$/i.test(f) || !existsSync(f)) return ''; const b = readFileSync(f); return b.length > 3_000_000 ? '' : b.toString('utf8') }
  const SECRET = [/ghp_[A-Za-z0-9]{20,}/, /github_pat_[A-Za-z0-9_]{20,}/, /gh[ousr]_[A-Za-z0-9]{30,}/, /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/, /CLOUDFLARE_API_TOKEN\s*[=:]\s*['"]?[A-Za-z0-9_-]{20,}/, /GOV_RATE_LIMIT_SECRET\s*[=:]\s*['"][^'"\s]{8,}/, /Authorization:\s*Bearer\s+[A-Za-z0-9._-]{30,}/]
  test('no tracked file contains a token, private key or the rate-limit secret value', () => {
    const files = tracked(); expect(files.length).toBeGreaterThan(50)
    const hits = files.flatMap((f) => { const t = textFile(f); return SECRET.filter((re) => re.test(t)).map((re) => `${f}: ${re}`) })
    expect(hits).toEqual([])
  })
  test('.gitignore keeps env files, dev vars, keys and the sync output out of git', () => {
    const ignore = readFileSync('.gitignore', 'utf8'); for (const entry of ['.env', '.dev.vars', '*.pem', '*.key', '*.token', '.gov-snapshots-out/']) expect(ignore).toContain(entry)
    expect(execFileSync('git', ['check-ignore', '.gov-snapshots-out/current/hospital.json', '.dev.vars'], { encoding: 'utf8' }).trim().split('\n').sort()).toEqual(['.dev.vars', '.gov-snapshots-out/current/hospital.json'])
  })
  test('the sync code reads no environment variables and sends no auth headers; wrangler config carries no secret value', () => {
    for (const f of ['scripts/lib/gov-snapshot-sync-core.ts', 'scripts/gov-snapshot-sync.mjs', 'functions/api/places/gov-snapshot-contract.ts', 'functions/api/places/gov-snapshot-reader.ts']) { const t = readFileSync(f, 'utf8'); expect(t, f).not.toMatch(/process\.env|Authorization|Bearer|Cookie|api[_-]?key/i) }
    expect(readFileSync('wrangler.jsonc', 'utf8')).not.toMatch(/GOV_RATE_LIMIT_SECRET/)
  })
  test('CLI refuses unknown arguments (exit 64) before doing anything', () => {
    expect(spawnSync('node', ['scripts/gov-snapshot-sync.mjs', '--token', 'x'], { encoding: 'utf8' }).status).toBe(64)
    expect(spawnSync('node', ['scripts/gov-snapshot-sync.mjs', '--category', 'evil'], { encoding: 'utf8' }).status).toBe(64)
  })
})

describe('build gate: only validated snapshots reach the build output', () => {
  const place = async (category: SnapshotCategory, snapshot: unknown, base: string) => { mkdirSync(base, { recursive: true }); writeFileSync(join(base, `${category}.json`), typeof snapshot === 'string' ? snapshot : JSON.stringify(snapshot)) }
  test('valid files are copied; missing files only warn; invalid files fail the build; stale files warn', async () => {
    const input = join(dir, 'in'), output = join(dir, 'out'); const warn = vi.fn()
    expect(await stageGovernmentSnapshots(input, output, T0, warn)).toEqual([]); expect(warn).toHaveBeenCalledTimes(2)
    await place('hospital', await snapshotOf('hospital', hospitalRows(5)), input)
    expect(await stageGovernmentSnapshots(input, output, T0, warn)).toEqual(['hospital']); expect(existsSync(join(output, 'gov-snapshots', 'hospital.json'))).toBe(true)
    await place('pet-boarding', { ...(await snapshotOf('pet-boarding', boardingRows(5))), records: [] }, input)
    await expect(stageGovernmentSnapshots(input, output, T0, warn)).rejects.toThrow(/refusing to build/)
    await place('pet-boarding', '{ broken', input); await expect(stageGovernmentSnapshots(input, output, T0, warn)).rejects.toThrow(/rejected/)
    await place('pet-boarding', await snapshotOf('pet-boarding', boardingRows(5)), input); warn.mockClear()
    await stageGovernmentSnapshots(input, output, asDays(9), warn); expect(warn.mock.calls.some((c) => String(c[0]).includes('older than 7 days'))).toBe(true)
  })
})

describe('regression guard: the live-fetch reference path and parser are unchanged', () => {
  test('resourceSearch still diagnoses upstream failures with fixed stages; snapshot route never exposes that path', async () => {
    const r = await resourceSearch(request('category=hospital'), (async () => new Response('x', { status: 403 })) as typeof fetch)
    expect(r.status).toBe(503); expect((await r.json() as any).stage).toBe('http_status')
    expect(governmentRecords(boardingRows(2), 'pet-boarding', T0).length).toBe(2)
    expect((await buildSnapshot('hospital', governmentRecords(hospitalRows(2), 'hospital', T0), { rawRows: 2, upstreamFetchedAt: T0.toISOString(), publishedAt: T0.toISOString() })).manifest.snapshotVersion).toMatch(/^[0-9a-f]{64}$/)
  })
})
