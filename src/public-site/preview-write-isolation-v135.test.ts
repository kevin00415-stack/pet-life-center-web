import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { handle as providerHandle } from '../../functions/provider-data/service'
import { lostPet } from '../../functions/provider-data/lost-pet'
import { previewConfigured } from '../../functions/homepage-ads/service'

// V1.3.5 requirement 6/7: the preview of branch claude/official-site-map-v135 must not write ANY bound database, with the configuration exactly as committed.
const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8')) as { vars: Record<string, string>; d1_databases: { binding: string }[]; r2_buckets: unknown[] }
const PREVIEW = { ...config.vars, CF_PAGES_BRANCH: 'claude/official-site-map-v135', CF_PAGES_URL: 'https://0123abcd.pet-life-center-web.pages.dev' }
const spy = () => { const sqls: string[] = []; const stmt = (sql: string) => { sqls.push(sql); const s: any = { bind: () => s, run: async () => ({ success: true, meta: { changes: 0 } }), first: async () => null, all: async () => ({ results: [] }), raw: async () => [] }; return s }
  return { sqls, db: { prepare: stmt, batch: async (list: unknown[]) => { sqls.push('BATCH'); return list.map(() => ({ success: true, meta: { changes: 0 } })) }, exec: async (sql: string) => { sqls.push(sql); return { count: 0 } } } } }
const writeSql = (sqls: string[]) => sqls.filter((sql) => sql === 'BATCH' || /^\s*(INSERT|UPDATE|DELETE|REPLACE|CREATE|ALTER|DROP)/i.test(sql))
const post = (path: string, body: unknown = {}) => new Request('https://0123abcd.pet-life-center-web.pages.dev' + path, { method: 'POST', headers: { 'content-type': 'application/json', 'CF-Connecting-IP': '192.0.2.9' }, body: JSON.stringify(body) })

describe('preview write isolation (V1.3.5)', () => {
  test('committed preview config: every write flag is off and no paid or production-scope switch is on', () => {
    expect(config.vars.ADS_PREVIEW_WRITE_ENABLED).toBe('false'); expect(config.vars.PROVIDER_WRITES_ENABLED).toBe('false'); expect(config.vars.PLACES_ENABLED).toBe('false')
    expect(config.vars.PLACES_GUARD_SCOPE).toBeUndefined(); expect(config.d1_databases.map((d) => d.binding)).not.toContain('PLACES_GUARD')
  })
  test('provider data: public create/review/moderate POSTs are refused (503) and issue zero write statements', async () => {
    for (const path of ['/api/providers/submissions', '/api/providers/review', '/api/providers/review/x/moderate']) {
      const f = spy(); const res = await providerHandle({ request: post(path, { a: 1 }), env: { ...PREVIEW, PROVIDER_DB: f.db } } as never)
      expect([503, 401, 404, 400, 405]).toContain(res.status); expect(writeSql(f.sqls), path).toEqual([])
    }
  })
  test('lost-pet: create / sighting / review POSTs are refused and issue zero write statements', async () => {
    for (const path of ['/api/lost-pet', '/api/lost-pet/review', '/api/lost-pet/00000000-0000-0000-0000-000000000000/sightings']) {
      const f = spy(); const res = await lostPet({ request: post(path, { a: 1 }), env: { ...PREVIEW, PROVIDER_DB: f.db } } as never)
      expect(res.status, path).toBe(503); expect(writeSql(f.sqls), path).toEqual([])
    }
  })
  test('homepage ads: the preview is not "configured for writes" (flag off, branch is not the approved alias)', () => {
    const f = spy(); expect(previewConfigured(post('/api/homepage-ads'), { ...PREVIEW, SITE_ADS_DB: f.db } as never)).toBe(false)
  })
  test('even with the flag wrongly turned on, an arbitrary branch preview is not an approved write origin (ads)', () => {
    const f = spy(); expect(previewConfigured(post('/api/homepage-ads'), { ...PREVIEW, ADS_PREVIEW_WRITE_ENABLED: 'true', SITE_ADS_DB: f.db } as never)).toBe(false)
  })
})
