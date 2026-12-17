import { afterEach, describe, expect, test, vi } from 'vitest'
import { GOOGLE_MONTHLY_HARD_CAP, GOOGLE_MONTHLY_WARN_AT, billingMonth, fieldMaskAllowed, reserveGoogleRequest, userInitiated } from '../../functions/api/places/_quota'
import type { QuotaDb } from '../../functions/api/places/_quota'
import { search, LIST_FIELDS } from '../../functions/api/places/_service'
import type { Context } from '../../functions/api/places/_service'
// Phase 1: paid Google requests are disabled in production code (GOOGLE_PAID_REQUESTS_ENABLED=false).
// This file exercises the LEGACY service logic (filtering/admission/cost shape) with a mocked upstream, so it
// explicitly flips the constant for the test module only. See paid-google-disabled.test.tsx for the real behaviour.
vi.mock('../../functions/api/places/_quota', async importOriginal => ({ ...(await importOriginal<typeof import('../../functions/api/places/_quota')>()), GOOGLE_PAID_REQUESTS_ENABLED: true }))

// In-memory stand-in for the D1 statements used by the quota guard (single-statement ops are atomic, as in D1/SQLite).
function fakeDb(initial: Record<string, unknown> = {}, opts: { failAll?: boolean } = {}) {
  const rows = new Map<string, unknown>(Object.entries(initial))
  const db: QuotaDb = { prepare(sql: string) {
    let args: (string | number)[] = []
    const st = { bind(...v: (string | number)[]) { args = v; return st },
      async first<T>() {
        if (opts.failAll) throw new Error('D1_ERROR')
        if (sql.startsWith('INSERT INTO google_api_usage')) {
          const [month, cap] = args as [string, number]
          if (!rows.has(month)) { rows.set(month, 1); return { count: 1 } as T }
          const c = rows.get(month)
          if (typeof c === 'number' && c >= 0 && c < cap) { rows.set(month, c + 1); return { count: c + 1 } as T }
          return null
        }
        if (sql.startsWith('SELECT count FROM google_api_usage')) return rows.has(args[0] as string) ? { count: rows.get(args[0] as string) } as T : null
        return null
      }, async run() { return {} } }
    return st
  } }
  return { db, rows }
}
const month = billingMonth()
afterEach(() => vi.restoreAllMocks())

describe('P1-03 Google API monthly cost guard', () => {
  test('constants: hard cap 4500, warn 3600', () => { expect(GOOGLE_MONTHLY_HARD_CAP).toBe(4500); expect(GOOGLE_MONTHLY_WARN_AT).toBe(3600) })
  test('4500th request is allowed, 4501st is refused and the counter never exceeds 4500', async () => {
    const { db, rows } = fakeDb({ [month]: 4499 })
    expect(await reserveGoogleRequest(db)).toMatchObject({ ok: true, count: 4500 })
    expect(await reserveGoogleRequest(db)).toEqual({ ok: false, reason: 'cap_reached' })
    expect(rows.get(month)).toBe(4500)
  })
  test('concurrent reservations near the cap admit exactly the remaining quota', async () => {
    const { db, rows } = fakeDb({ [month]: 4495 })
    const results = await Promise.all(Array.from({ length: 20 }, () => reserveGoogleRequest(db)))
    expect(results.filter(r => r.ok).length).toBe(5); expect(rows.get(month)).toBe(4500)
  })
  test('warning is logged when the counter reaches 3600', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { db } = fakeDb({ [month]: 3598 })
    await reserveGoogleRequest(db); expect(warn).not.toHaveBeenCalled()
    const r = await reserveGoogleRequest(db); expect(r).toMatchObject({ ok: true, count: 3600, warned: true })
    expect(JSON.parse(warn.mock.calls[0][0] as string)).toMatchObject({ scope: 'google-places-quota', event: 'warn_threshold_reached', count: 3600 })
  })
  test.each([[-1], [4501], [1.5], ['abc'], [null]])('abnormal stored counter %s stops paid requests', async bad => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { db } = fakeDb({ [month]: bad })
    expect(await reserveGoogleRequest(db)).toEqual({ ok: false, reason: 'counter_anomaly' })
  })
  test('database failure or missing database stops paid requests (fail closed)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await reserveGoogleRequest(fakeDb({}, { failAll: true }).db)).toEqual({ ok: false, reason: 'counter_unavailable' })
    expect(await reserveGoogleRequest(undefined)).toEqual({ ok: false, reason: 'counter_unavailable' })
  })
  test('a new month starts a fresh counter', async () => {
    const { db, rows } = fakeDb({ '2026-11': 4500 })
    expect(await reserveGoogleRequest(db, new Date('2026-12-02T12:00:00Z'))).toMatchObject({ ok: true, count: 1 }); expect(rows.get('2026-12')).toBe(1)
  })
  test('billing month follows Pacific time, not UTC', () => { expect(billingMonth(new Date('2026-12-01T03:00:00Z'))).toBe('2026-11') })
  test('field mask allowlist rejects high-price SKU fields', () => {
    expect(fieldMaskAllowed(LIST_FIELDS)).toBe(true)
    for (const f of ['places.internationalPhoneNumber', 'regularOpeningHours', 'websiteUri', 'paymentOptions', 'places.rating', 'reviews', 'priceLevel', 'places.id,places.currentOpeningHours']) expect(fieldMaskAllowed(f)).toBe(false)
    expect(fieldMaskAllowed('')).toBe(false)
  })
  test('prefetch / prerender requests are not user initiated', () => {
    expect(userInitiated(new Request('https://x.test/', { headers: { Purpose: 'prefetch' } }))).toBe(false)
    expect(userInitiated(new Request('https://x.test/', { headers: { 'Sec-Purpose': 'prefetch;prerender' } }))).toBe(false)
    expect(userInitiated(new Request('https://x.test/'))).toBe(true)
  })
  const ctx = (db: QuotaDb | undefined, headers: Record<string, string> = {}): Context => ({
    request: new Request('https://x.test/api/places/search?admin1=臺北市&category=hospital', { headers: { 'CF-Connecting-IP': '192.0.2.1', ...headers } }),
    env: { PLACES_ENABLED: 'true', GOOGLE_PLACES_API_KEY: 'test-key', PLACES_GUARD: { prepare: (sql: string) => {
      if (sql.includes('request_limits')) { const s = { bind: () => s, first: async () => ({ count: 1 }), run: async () => ({}) }; return s }
      return db!.prepare(sql)
    } } as never }, waitUntil: () => {} })
  test('service never calls Google when the cap is reached or the counter is abnormal', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const stored of [4500, -3]) {
      const upstream = vi.fn(async () => Response.json({ places: [] }))
      const res = await search(ctx(fakeDb({ [month]: stored }).db), upstream)
      expect(res.status).toBe(503); expect((await res.json() as { error: string }).error).toBe('quota_guard_blocked'); expect(upstream).not.toHaveBeenCalled()
    }
  })
  test('service refuses background requests without touching the counter or Google', async () => {
    const { db, rows } = fakeDb({ [month]: 10 }); const upstream = vi.fn(async () => Response.json({ places: [] }))
    const res = await search(ctx(db, { Purpose: 'prefetch' }), upstream)
    expect(res.status).toBe(403); expect(upstream).not.toHaveBeenCalled(); expect(rows.get(month)).toBe(10)
  })
  test('a normal user request reserves exactly one count and sends an allowed field mask', async () => {
    const { db, rows } = fakeDb({ [month]: 10 })
    const upstream = vi.fn(async (_u: RequestInfo | URL, o?: RequestInit) => { expect(new Headers(o?.headers).get('X-Goog-FieldMask')).toBe(LIST_FIELDS); return Response.json({ places: [] }) })
    const res = await search(ctx(db), upstream)
    expect(res.status).toBe(200); expect(upstream).toHaveBeenCalledTimes(1); expect(rows.get(month)).toBe(11)
  })
})
describe('P1-03 configuration', () => {
  test('Google Places stays disabled in every wrangler environment', async () => {
    const fs = await import('node:fs'); const text = fs.readFileSync('wrangler.jsonc', 'utf8')
    const flags = [...text.matchAll(/"PLACES_ENABLED":\s*"(\w+)"/g)].map(m => m[1])
    expect(flags.length).toBeGreaterThan(0); expect(flags.every(f => f === 'false')).toBe(true)
    expect(text).not.toMatch(/GOOGLE_PLACES_API_KEY/)
  })
  test('no source code claims the cap guarantees zero cost', async () => {
    const fs = await import('node:fs'); const src = fs.readFileSync('functions/api/places/_quota.ts', 'utf8').replace(/\s*\n\s*\/\/\s*/g, ' ')
    expect(src).toContain('not a guarantee of zero charges')
  })
})
