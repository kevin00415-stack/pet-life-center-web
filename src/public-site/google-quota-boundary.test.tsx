import { afterEach, describe, expect, test, vi } from 'vitest'
import { billingMonth, GOOGLE_MONTHLY_HARD_CAP } from '../../functions/api/places/_quota'
import type { QuotaDb } from '../../functions/api/places/_quota'
import { search } from '../../functions/api/places/_service'
import type { Context } from '../../functions/api/places/_service'
// Phase 1: paid Google requests are disabled in production code (GOOGLE_PAID_REQUESTS_ENABLED=false).
// This file exercises the LEGACY service logic (filtering/admission/cost shape) with a mocked upstream, so it
// explicitly flips the constant for the test module only. See paid-google-disabled.test.tsx for the real behaviour.
vi.mock('../../functions/api/places/_quota', async importOriginal => ({ ...(await importOriginal<typeof import('../../functions/api/places/_quota')>()), GOOGLE_PAID_REQUESTS_ENABLED: true }))

// Month boundary (America/Los_Angeles): 2026-12-01T08:00:00Z. Fake DB with per-query latency that advances the clock.
function db(initial: Record<string, number>, latencyMs: number, opts: { failRelease?: boolean; failAfter?: number } = {}) {
  const rows = new Map<string, number>(Object.entries(initial)); let ops = 0
  const impl: QuotaDb = { prepare(sql: string) {
    let args: (string | number)[] = []
    const st = { bind(...v: (string | number)[]) { args = v; return st },
      async first<T>() {
        ops++; if (opts.failAfter !== undefined && ops > opts.failAfter) throw new Error('D1_ERROR')
        vi.setSystemTime(new Date(Date.now() + latencyMs))
        if (sql.startsWith('INSERT INTO google_api_usage')) {
          const [m, cap] = args as [string, number]; const c = rows.get(m)
          if (c === undefined) { rows.set(m, 1); return { count: 1 } as T }
          if (c >= 0 && c < cap) { rows.set(m, c + 1); return { count: c + 1 } as T }
          return null
        }
        if (sql.startsWith('UPDATE google_api_usage')) { if (opts.failRelease) throw new Error('D1_ERROR'); const m = args[0] as string; const c = rows.get(m); if (c !== undefined && c > 0) { rows.set(m, c - 1); return { count: c - 1 } as T } return null }
        if (sql.startsWith('SELECT count FROM google_api_usage')) return rows.has(args[0] as string) ? { count: rows.get(args[0] as string) } as T : null
        return null
      }, async run() { return {} } }
    return st
  } }
  return { impl, rows }
}
const ctx = (g: QuotaDb): Context => ({
  request: new Request('https://x.test/api/places/search?admin1=臺北市&category=hospital', { headers: { 'CF-Connecting-IP': '192.0.2.1' } }),
  env: { PLACES_ENABLED: 'true', GOOGLE_PLACES_API_KEY: 'test-key', PLACES_GUARD: { prepare: (sql: string) => { if (sql.includes('request_limits')) { const s = { bind: () => s, first: async () => ({ count: 1 }), run: async () => ({}) }; return s } return g.prepare(sql) } } as never }, waitUntil: () => {} })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })
const at = (iso: string) => { vi.useFakeTimers(); vi.setSystemTime(new Date(iso)) }

describe('P1-03 month-boundary race (Codex FAIL #1)', () => {
  test('request reserved in November but dispatched in December is never counted only in November', async () => {
    at('2026-12-01T07:59:59.900Z') // 100 ms before the boundary; each DB call takes 300 ms
    const { impl, rows } = db({ '2026-11': GOOGLE_MONTHLY_HARD_CAP - 1 }, 300)
    const dispatchedAt: number[] = []
    const upstream = vi.fn(async () => { dispatchedAt.push(Date.now()); return Response.json({ places: [] }) })
    await search(ctx(impl), upstream)
    // Invariant: every request actually dispatched is counted in the month of its dispatch time.
    const perMonth: Record<string, number> = {}; for (const t of dispatchedAt) { const m = billingMonth(new Date(t)); perMonth[m] = (perMonth[m] ?? 0) + 1 }
    const counted = (m: string) => (rows.get(m) ?? 0) - (m === '2026-11' ? GOOGLE_MONTHLY_HARD_CAP - 1 : 0)
    for (const m of ['2026-11', '2026-12']) expect(counted(m)).toBe(perMonth[m] ?? 0)
    expect(rows.get('2026-11') ?? 0).toBeLessThanOrEqual(GOOGLE_MONTHLY_HARD_CAP)
  })
  test('requests in the last seconds of a month are refused (fail closed), nothing is sent or counted', async () => {
    at('2026-12-01T07:59:58.000Z')
    const { impl, rows } = db({ '2026-11': 10 }, 0)
    const upstream = vi.fn(async () => Response.json({ places: [] }))
    const res = await search(ctx(impl), upstream)
    expect(res.status).toBe(503); expect(upstream).not.toHaveBeenCalled(); expect(rows.get('2026-11')).toBe(10)
  })
  test('a boundary-crossing reservation is released from the old month and re-reserved in the new month, once', async () => {
    at('2026-12-01T07:59:54.000Z') // outside the 5 s blackout; DB latency pushes dispatch past the boundary
    const { impl, rows } = db({ '2026-11': 100 }, 4000)
    const upstream = vi.fn(async () => Response.json({ places: [] }))
    await search(ctx(impl), upstream)
    expect(rows.get('2026-11')).toBe(100) // released
    expect(upstream.mock.calls.length).toBeLessThanOrEqual(1)
    if (upstream.mock.calls.length === 1) expect(rows.get('2026-12')).toBe(1)
    else expect(rows.get('2026-12') ?? 0).toBe(0)
  })
  test('release failure keeps the over-count (safe side) and never sends in the wrong month', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    at('2026-12-01T07:59:54.000Z')
    const { impl, rows } = db({ '2026-11': 100 }, 4000, { failRelease: true })
    const upstream = vi.fn(async () => Response.json({ places: [] }))
    await search(ctx(impl), upstream)
    expect(rows.get('2026-11')).toBeGreaterThanOrEqual(101)
    for (const _ of upstream.mock.calls) expect(billingMonth(new Date())).toBe('2026-12')
  })
  test('ordinary mid-month request: exactly one reservation, one dispatch (no duplicate reservation)', async () => {
    at('2026-12-15T12:00:00.000Z')
    const { impl, rows } = db({ '2026-12': 7 }, 5)
    const upstream = vi.fn(async () => Response.json({ places: [] }))
    expect((await search(ctx(impl), upstream)).status).toBe(200); expect(upstream).toHaveBeenCalledTimes(1); expect(rows.get('2026-12')).toBe(8)
  })
  test('concurrent requests straddling the boundary never exceed 4500 in either month', async () => {
    at('2026-12-01T07:59:50.000Z')
    const { impl, rows } = db({ '2026-11': GOOGLE_MONTHLY_HARD_CAP - 3, '2026-12': GOOGLE_MONTHLY_HARD_CAP - 3 }, 2000)
    const upstream = vi.fn(async () => Response.json({ places: [] }))
    await Promise.all(Array.from({ length: 12 }, () => search(ctx(impl), upstream)))
    for (const m of ['2026-11', '2026-12']) expect(rows.get(m)!).toBeLessThanOrEqual(GOOGLE_MONTHLY_HARD_CAP)
  })
  test('D1 unavailable before any reservation: nothing is sent and nothing is counted', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    at('2026-12-15T12:00:00.000Z')
    const { impl, rows } = db({}, 0, { failAfter: 0 })
    const upstream = vi.fn(async () => Response.json({ places: [] }))
    expect((await search(ctx(impl), upstream)).status).toBe(503); expect(upstream).not.toHaveBeenCalled(); expect(rows.size).toBe(0)
  })
  test('mid-flight: reservation SUCCEEDS, the clock then crosses the boundary, and D1 fails during release/re-reserve → nothing is sent; the old month stays over-counted', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    at('2026-12-01T07:59:54.000Z')
    // op 1 = the reservation (succeeds; 6 s latency pushes the clock past 08:00:00Z); every later D1 operation throws.
    const { impl, rows } = db({ '2026-11': 100 }, 6000, { failAfter: 1 })
    const upstream = vi.fn(async () => Response.json({ places: [] }))
    const res = await search(ctx(impl), upstream)
    expect(res.status).toBe(503); expect(upstream).not.toHaveBeenCalled()
    expect(rows.get('2026-11')).toBe(101) // reserved and could not be released: safe-side over-count
    expect(rows.has('2026-12')).toBe(false)
    expect(billingMonth(new Date())).toBe('2026-12') // the clock really did cross the boundary
  })
})
