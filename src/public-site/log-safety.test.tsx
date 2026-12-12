import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { dispatchGoogleRequest, reserveGoogleRequest } from '../../functions/api/places/_quota'
import type { QuotaDb } from '../../functions/api/places/_quota'
import { onRequestGet } from '../../functions/api/diag/gov-source'

const SECRETS = ['SECRET_MSG_1', 'SECRET_VALUE_2', 'SECRET_URL_3', 'sk-LIVE-KEY-4', 'SECRET_HEAD_5']
const captured = () => (['error', 'info', 'warn', 'log'] as const).flatMap(m => (console[m] as unknown as { mock: { calls: unknown[][] } }).mock.calls).map(c => JSON.stringify(c)).join('\n')
const mute = () => { for (const m of ['error', 'info', 'warn', 'log'] as const) vi.spyOn(console, m).mockImplementation(() => {}) }
afterEach(() => vi.restoreAllMocks())
const dbOf = (first: () => Promise<unknown>): QuotaDb => ({ prepare: () => { const s = { bind: () => s, first: first as never, run: async () => ({}) }; return s } })

describe('log safety: quota guard', () => {
  test('database error messages and names never reach the log', async () => {
    mute()
    const err = Object.assign(new Error('boom https://evil.test/?k=sk-LIVE-KEY-4 SECRET_MSG_1'), { name: 'SECRET_URL_3' })
    expect(await reserveGoogleRequest(dbOf(async () => { throw err }))).toEqual({ ok: false, reason: 'counter_unavailable' })
    const out = captured(); for (const s of SECRETS) expect(out).not.toContain(s); expect(out).toContain('counter_unavailable')
  })
  test.each([['SECRET_VALUE_2'], [-5], [1.5], [NaN], [null], [999999]])('abnormal stored value %s is classified, never printed', async bad => {
    mute()
    const r = await reserveGoogleRequest(dbOf(async () => null as never).prepare === undefined ? undefined : ({ prepare: (sql: string) => { const s = { bind: () => s, first: async () => sql.startsWith('SELECT') ? { count: bad } : null, run: async () => ({}) }; return s } }))
    expect(r.ok).toBe(false)
    const out = captured(); expect(out).not.toContain('SECRET_VALUE_2'); expect(out).not.toMatch(/-5|1\.5|999999/); expect(out).toContain('counter_anomaly')
  })
  test('release failure message is never printed', async () => {
    mute(); vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-01T07:59:54.000Z'))
    let n = 0
    const db: QuotaDb = { prepare: (sql: string) => { const s = { bind: () => s, first: async () => { if (sql.startsWith('UPDATE')) throw new Error('SECRET_HEAD_5 sk-LIVE-KEY-4'); vi.setSystemTime(new Date(Date.now() + 4000)); n++; return { count: 1 } }, run: async () => ({}) }; return s } }
    await dispatchGoogleRequest(db, async () => 'sent').catch(() => undefined); vi.useRealTimers()
    const out = captured(); expect(out).toContain('release_failed'); for (const s of SECRETS) expect(out).not.toContain(s)
  })
})

describe('log safety: diagnostic script (run for real in a child process with a hostile fetch)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'diag-'))
  const preload = (body: string) => { const f = path.join(dir, 'p' + Math.random().toString(36).slice(2) + '.mjs'); fs.writeFileSync(f, body); return f }
  const run = (pre: string) => execFileSync('node', ['--import', pre, 'scripts/diagnose-gov-source.mjs', 'hospital', '--timeout=2000'], { encoding: 'utf8', timeout: 20000 })
  const cases: Record<string, string> = {
    'html maintenance page with secrets': `globalThis.fetch=async()=>new Response('<html>SECRET_MSG_1 sk-LIVE-KEY-4</html>',{status:200,headers:{'Content-Type':'text/html; x=SECRET_HEAD_5'}})`,
    'redirect with secret location': `globalThis.fetch=async()=>new Response(null,{status:302,headers:{Location:'https://evil.test/?t=SECRET_URL_3'}})`,
    'json whose keys and values are secrets': `globalThis.fetch=async()=>Response.json([{SECRET_MSG_1:'SECRET_VALUE_2'},{'狀態':'SECRET_HEAD_5','字號':'sk-LIVE-KEY-4'}])`,
    'error with url + key in message and name': `globalThis.fetch=async()=>{throw Object.assign(new Error('https://evil.test/?k=sk-LIVE-KEY-4 SECRET_MSG_1'),{name:'SECRET_URL_3'})}`,
    'invalid json containing secrets': `globalThis.fetch=async()=>new Response('{SECRET_VALUE_2',{status:200})`,
  }
  test.each(Object.entries(cases))('%s', (_n, code) => {
    const out = run(preload(code))
    for (const s of [...SECRETS, 'evil.test', 'data.moa.gov.tw', 'UnitId']) expect(out).not.toContain(s)
    expect(() => JSON.parse(out)).not.toThrow()
  })
  test('normal run still reports counts', () => {
    const out = run(preload(`globalThis.fetch=async()=>Response.json([{'狀態':'開業','字號':'1','縣市':'臺北市'}],{headers:{'Content-Type':'application/json'}})`))
    expect(JSON.parse(out)).toMatchObject({ source: 'hospital', status: 200, rows: 1, openRows: 1, json: 'array' })
  })
})

describe('diagnostic endpoint is not usable on production', () => {
  const call = (host: string, env: Record<string, string | undefined>, token = 'tok') => onRequestGet({ request: new Request(`https://${host}/api/diag/gov-source`, { headers: { 'X-Diag-Token': token } }), env })
  test('production host, custom domains and look-alikes are 404 even with the variable AND the secret set', async () => {
    for (const h of ['pet-life-center-web.pages.dev', 'www.example.com', 'evil-pet-life-center-web.pages.dev', 'pet-life-center-web.pages.dev.evil.test', '.pet-life-center-web.pages.dev'])
      expect((await call(h, { GOV_DIAG_ALLOWED: 'true', GOV_DIAG_TOKEN: 'tok' })).status).toBe(404)
  })
  test('preview host but variable off / missing / secret missing / wrong token → 404', async () => {
    const h = 'abc.pet-life-center-web.pages.dev'
    for (const env of [{ GOV_DIAG_ALLOWED: 'false', GOV_DIAG_TOKEN: 'tok' }, { GOV_DIAG_TOKEN: 'tok' }, { GOV_DIAG_ALLOWED: 'true' }, { GOV_DIAG_ALLOWED: 'TRUE', GOV_DIAG_TOKEN: 'tok' }]) expect((await call(h, env)).status).toBe(404)
    expect((await call(h, { GOV_DIAG_ALLOWED: 'true', GOV_DIAG_TOKEN: 'tok' }, 'tok2')).status).toBe(404)
  })
  test('wrangler default and production both set GOV_DIAG_ALLOWED=false', () => {
    const flags = [...fs.readFileSync('wrangler.jsonc', 'utf8').matchAll(/"GOV_DIAG_ALLOWED":\s*"(\w+)"/g)].map(m => m[1]); expect(flags).toEqual(['false', 'false'])
  })
})
