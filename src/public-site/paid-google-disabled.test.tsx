import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import { GOOGLE_PAID_REQUESTS_ENABLED } from '../../functions/api/places/_quota'
import { detail, search } from '../../functions/api/places/_service'
import type { Context } from '../../functions/api/places/_service'

// No vi.mock here: this is the real production behaviour.
const guard = () => { const prepare = vi.fn(() => { throw new Error('database must not be touched') }); return { prepare } }
const cats = ['hospital', 'sos', 'pet-boarding', 'pet-friendly-stay', 'home-care', 'rescue-shelter', 'grooming', 'transport', 'restaurant', 'park', 'pet-memorial']
const ctx = (category: string, g = guard()): Context => ({
  request: new Request(`https://x.test/api/places/search?admin1=${encodeURIComponent('臺北市')}&category=${category}`, { headers: { 'CF-Connecting-IP': '192.0.2.1' } }),
  env: { PLACES_ENABLED: 'true', GOOGLE_PLACES_API_KEY: 'test-key', PLACES_GUARD: g as never }, waitUntil: () => {} })

describe('Phase 1: paid Google Places requests are impossible', () => {
  test('code-level kill switch is false', () => { expect(GOOGLE_PAID_REQUESTS_ENABLED).toBe(false) })
  test.each(cats)('search %s: enabled flag + key + database binding still never reach Google or the database', async c => {
    const upstream = vi.fn(async () => Response.json({ places: [] })); const g = guard()
    const res = await search(ctx(c, g), upstream)
    expect(res.status).toBe(503); expect(upstream).not.toHaveBeenCalled(); expect(g.prepare).not.toHaveBeenCalled()
  })
  test('detail never reaches Google or the database', async () => {
    const upstream = vi.fn(async () => Response.json({})); const g = guard()
    const c = ctx('hospital', g); c.request = new Request('https://x.test/api/places/ChIJabcdefghijklmnopqrstuvwxyz0123?category=hospital', { headers: { 'CF-Connecting-IP': '192.0.2.1' } })
    const res = await detail(c, 'ChIJabcdefghijklmnopqrstuvwxyz0123', upstream)
    expect(res.status).toBe(503); expect(upstream).not.toHaveBeenCalled(); expect(g.prepare).not.toHaveBeenCalled()
  })
  test('global fetch is never used for Google by either entry point', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ places: [] }))
    await search(ctx('hospital')); await detail(ctx('hospital'), 'ChIJabcdefghijklmnopqrstuvwxyz0123'); expect(f).not.toHaveBeenCalled(); f.mockRestore()
  })
  test('wrangler keeps the flag false in default and production; no API key in config', () => {
    const text = fs.readFileSync('wrangler.jsonc', 'utf8')
    const flags = [...text.matchAll(/"PLACES_ENABLED":\s*"(\w+)"/g)].map(m => m[1]); expect(flags.length).toBe(2); expect(flags.every(f => f === 'false')).toBe(true)
    expect(text).not.toMatch(/GOOGLE_PLACES_API_KEY/)
  })
  test('no deployed route imports the Google service (search.ts uses government data; [placeId] is retired)', () => {
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])
    const offenders = walk('functions').filter(f => /\.ts$/.test(f) && !path.basename(f).startsWith('_') && /from ['"]\.\/_service['"]/.test(fs.readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })
  test('the kill switch is a literal constant, not derived from env or request data', () => {
    const src = fs.readFileSync('functions/api/places/_quota.ts', 'utf8')
    expect(src).toMatch(/export const GOOGLE_PAID_REQUESTS_ENABLED: boolean = false/)
  })
  test('future re-enable is documented as blocked until the month-boundary guard is independently verified', () => {
    const src = fs.readFileSync('functions/api/places/_quota.ts', 'utf8').replace(/\s*\n\s*\/\/\s*/g, ' ')
    expect(src).toContain('NOT considered fully verified'); expect(src).toContain('re-enabling is blocked')
  })
})
