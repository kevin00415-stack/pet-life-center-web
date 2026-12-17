import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { dispatchGoogleRequest, reserveGoogleRequest } from '../../functions/api/places/_quota'
import type { QuotaDb } from '../../functions/api/places/_quota'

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

describe('diagnostic script: strict arguments (fixed error codes, no echo, no network on rejection)', () => {
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'diag-args-'))
  const marker = path.join(dir2, 'fetched')
  const pre = path.join(dir2, 'pre.mjs')
  fs.writeFileSync(pre, `import fs from 'node:fs'; globalThis.fetch = async () => { fs.writeFileSync(${JSON.stringify(marker)}, '1'); return Response.json([]) }`)
  const run = (args: string[]) => { try { execFileSync('node', ['--import', pre, 'scripts/diagnose-gov-source.mjs', ...args], { encoding: 'utf8', stdio: 'pipe', timeout: 20000 }); return { code: 0, stderr: '' } } catch (e) { const x = e as { status: number; stderr: string }; return { code: x.status, stderr: x.stderr } } }
  const cases: [string[], string][] = [
    [['SECRET_VALUE_2'], 'INVALID_SOURCE'], [['hospital;rm -rf /'], 'INVALID_SOURCE'], [['../../etc/passwd'], 'INVALID_SOURCE'], [['HOSPITAL'], 'INVALID_SOURCE'], [['hospital', 'all'], 'INVALID_SOURCE'], [[''], 'INVALID_SOURCE'],
    [['--timeout=SECRET_VALUE_2'], 'INVALID_ARGUMENT'], [['--timeout='], 'INVALID_ARGUMENT'], [['--timeout=1e3'], 'INVALID_ARGUMENT'], [['--timeout=-5'], 'INVALID_ARGUMENT'], [['--timeout=1.5'], 'INVALID_ARGUMENT'], [['--timeout=1000', '--timeout=2000'], 'INVALID_ARGUMENT'],
    [['--SECRET_FLAG_5=1'], 'INVALID_ARGUMENT'], [['--url=https://evil.test'], 'INVALID_ARGUMENT'],
    [['--timeout=999'], 'INVALID_TIMEOUT'], [['--timeout=0'], 'INVALID_TIMEOUT'], [['--timeout=120001'], 'INVALID_TIMEOUT'], [['--timeout=999999'], 'INVALID_TIMEOUT'],
  ]
  test.each(cases)('%j → %s', (args, code) => {
    if (fs.existsSync(marker)) fs.unlinkSync(marker)
    const r = run(args)
    expect(r.code).toBe(2); expect(JSON.parse(r.stderr)).toEqual({ error: code })
    for (const s of ['SECRET_VALUE_2', 'SECRET_FLAG_5', 'evil.test', 'passwd', 'rm -rf']) expect(r.stderr).not.toContain(s)
    expect(fs.existsSync(marker)).toBe(false)
  })
  test.each([[['hospital']], [['pet-boarding']], [['all']], [[]], [['hospital', '--timeout=1000']], [['--timeout=120000', 'all']]])('valid arguments %j run', args => {
    if (fs.existsSync(marker)) fs.unlinkSync(marker)
    expect(run(args as string[]).code).toBe(0); expect(fs.existsSync(marker)).toBe(true)
  })
})

describe('diagnostic endpoint is removed from the build, official search is kept', () => {
  test('no source, config or doc references the removed endpoint or its variables', () => {
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])
    const files = [...walk('functions'), 'wrangler.jsonc', 'docs/GOV_DATA_SYNC_DESIGN.md']
    expect(fs.existsSync('functions/api/diag')).toBe(false)
    for (const f of files) { const t = fs.readFileSync(f, 'utf8'); expect(t, f).not.toMatch(/GOV_DIAG|api\/diag|X-Diag-Token/) }
  })
  test('the compiled Pages Functions route table has no /api/diag route and still has /api/places/search', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'fn-'))
    execFileSync('npx', ['wrangler', 'pages', 'functions', 'build', '--outdir', out], { encoding: 'utf8', stdio: 'pipe', timeout: 90000, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } })
    const bundle = fs.readFileSync(path.join(out, 'index.js'), 'utf8')
    const routes = [...bundle.matchAll(/routePath:\s*"([^"]*)"/g)].map(m => m[1])
    expect(routes.length).toBeGreaterThan(10)
    expect(routes.filter(r => /diag/i.test(r))).toEqual([]); expect(routes).toContain('/api/places/search')
  }, 120000)
})
