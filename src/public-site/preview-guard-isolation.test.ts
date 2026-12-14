import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { snapshotSearch, resetSnapshotMemoryForTests, resetSharedGuardWarningForTests } from '../../functions/api/places/gov-snapshot-reader'
import { resetGovernmentRateLimitForTests } from '../../functions/api/places/gov-rate-limit'

// V135-F02 regression: a preview must never write the shared request_limits database, and the limiter must stay ON (never silently bypassed).
const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8')) as { vars: Record<string, string>; d1_databases: { binding: string; database_id: string }[]; env: { production: { vars: Record<string, string>; d1_databases: { binding: string; database_id: string }[] } } }
const fakeD1 = () => { const sqls: string[] = []; let count = 0; return { sqls, db: { prepare: (sql: string) => { sqls.push(sql); return { bind: () => ({ first: async () => ({ count: ++count }), run: async () => ({}) }) } } } } }
const request = () => new Request('https://map-v135-preview.pet-life-center-web.pages.dev/api/places/search?category=hospital&countryCode=TW&scope=country', { headers: { 'CF-Connecting-IP': '192.0.2.20', Origin: 'https://map-v135-preview.pet-life-center-web.pages.dev' } })

describe('preview rate-limit isolation (V135-F02)', () => {
  beforeEach(() => { resetSnapshotMemoryForTests(); resetSharedGuardWarningForTests(); resetGovernmentRateLimitForTests(); vi.restoreAllMocks() })
  test('a valid government GET in an environment that has not declared the shared guard writes NOTHING to it', async () => {
    const f = fakeD1(); vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const response = await snapshotSearch(request(), { ...config.vars, PLACES_GUARD: f.db, GOV_RATE_LIMIT_SECRET: 'synthetic' } as never, { waitUntil: () => undefined } as never)
    expect(response.status).not.toBe(500); expect(f.sqls).toEqual([])
  })
  test('the limiter is still enforced in that environment (in-isolate, stricter) — never silently bypassed', async () => {
    const f = fakeD1(); vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const statuses: number[] = []
    for (let i = 0; i < 12; i++) statuses.push((await snapshotSearch(request(), { PLACES_GUARD: f.db, GOV_RATE_LIMIT_SECRET: 'synthetic' } as never)).status)
    expect(statuses).toContain(429); expect(f.sqls).toEqual([])
  })
  test('the fallback is announced in the log (configuration event), not silent', async () => {
    const f = fakeD1(); const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await snapshotSearch(request(), { PLACES_GUARD: f.db } as never)
    expect(log.mock.calls.some((c) => String(c[0]).includes('shared_counter_not_declared_for_environment'))).toBe(true)
  })
  test('production declares the scope and keeps using the shared counter', async () => {
    const f = fakeD1(); vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await snapshotSearch(request(), { PLACES_GUARD: f.db, PLACES_GUARD_SCOPE: 'production', GOV_RATE_LIMIT_SECRET: 'synthetic' } as never, { waitUntil: () => undefined } as never)
    expect(f.sqls.some((sql) => sql.includes('INSERT INTO request_limits'))).toBe(true)
  })
  test('an unknown scope value is treated as undeclared', async () => {
    const f = fakeD1(); vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await snapshotSearch(request(), { PLACES_GUARD: f.db, PLACES_GUARD_SCOPE: 'preview', GOV_RATE_LIMIT_SECRET: 'synthetic' } as never)
    expect(f.sqls).toEqual([])
  })
  test('configuration: the preview (top level) binds no PLACES_GUARD; production keeps its binding and declares its scope', () => {
    expect(config.d1_databases.find((d) => d.binding === 'PLACES_GUARD')).toBeUndefined()
    expect(config.env.production.d1_databases.find((d) => d.binding === 'PLACES_GUARD')?.database_id).toBeTruthy()
    expect(config.env.production.vars.PLACES_GUARD_SCOPE).toBe('production'); expect(config.vars.PLACES_GUARD_SCOPE).toBeUndefined()
  })
})
