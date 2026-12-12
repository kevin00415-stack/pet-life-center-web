import { describe, expect, test, vi } from 'vitest'
import { onRequestGet, variants } from '../../functions/api/diag/gov-source'

const ask = (token: string | undefined, header?: string) => onRequestGet({ request: new Request('https://abc123.pet-life-center-web.pages.dev/api/diag/gov-source?source=hospital', { headers: header ? { 'X-Diag-Token': header } : {} }), env: { GOV_DIAG_TOKEN: token, GOV_DIAG_ALLOWED: 'true' } })
describe('Cloudflare probe endpoint', () => {
  test('is a 404 unless the secret is configured AND presented', async () => {
    expect((await ask(undefined)).status).toBe(404); expect((await ask('s3cret')).status).toBe(404); expect((await ask('s3cret', 'wrong')).status).toBe(404)
  })
  test('with the token it reports per-variant timings and only safe fields, even for hostile upstreams', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('SECRET_BODY_xyz', { status: 200, headers: { 'Content-Length': '15', 'Set-Cookie': 'SECRET_COOKIE=1', Location: 'https://evil.test/?t=SECRET_TOKEN' } }))
    const res = await ask('s3cret', 's3cret'); const text = JSON.stringify(await res.json())
    expect(res.status).toBe(200); expect(f).toHaveBeenCalledTimes(variants.length)
    for (const s of ['SECRET_BODY_xyz', 'SECRET_COOKIE', 'SECRET_TOKEN', 'evil.test']) expect(text).not.toContain(s)
    expect(text).toContain('A_production'); expect(text).toContain('headersMs'); expect(text).toContain('bodyMs')
    f.mockRestore()
  })
  test('timeouts are classified by phase without leaking error messages', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => { throw Object.assign(new Error('https://u.test/?key=SECRET_KEY'), { name: 'TimeoutError' }) })
    const text = JSON.stringify(await (await ask('s3cret', 's3cret')).json()); expect(text).toContain('"error":"TimeoutError"'); expect(text).toContain('"phase":"headers"'); expect(text).not.toContain('SECRET_KEY'); f.mockRestore()
  })
  test('variants differ from production in exactly the documented way', () => {
    expect(variants[0].init({ headers: { Accept: 'application/json' }, redirect: 'manual' })).toEqual({ headers: { Accept: 'application/json' }, redirect: 'manual' })
    expect(variants.map(v => v.id)).toEqual(['A_production', 'B_redirect_follow', 'C_no_accept', 'D_browser_ua', 'E_cf_cache', 'F_identity_encoding'])
  })
})
