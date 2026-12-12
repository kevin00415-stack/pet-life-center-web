import { afterEach, describe, expect, test, vi } from 'vitest'
import { resourceSearch, fetchGovernmentRegistry, GovernmentSourceError } from '../../functions/api/places/search'

const vetRow = { 縣市: '臺北市', 字號: 'T-1', 執照類別: '獸醫師', 狀態: '開業', 機構名稱: '測試動物醫院', 機構地址: '臺北市大安區和平東路1號', 機構電話: '02-1234' }
const url = 'https://x.test/api/places/search?category=hospital&scope=admin1&countryCode=TW&admin1=%E8%87%BA%E5%8C%97%E5%B8%82'
const call = async (fetcher: typeof fetch, u = url) => { const r = await resourceSearch(new Request(u), fetcher); return { status: r.status, body: await r.json() as { error?: string; stage?: string; records?: unknown[] } } }
afterEach(() => vi.restoreAllMocks())

describe('P0-01 government registry failures are diagnosable', () => {
  test('success returns records', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const r = await call(async () => Response.json([vetRow])); expect(r.status).toBe(200); expect(r.body.records).toHaveLength(1)
  })
  test.each([
    ['timeout', async () => { throw Object.assign(new Error('t'), { name: 'TimeoutError' }) }],
    ['network', async () => { throw new TypeError('fetch failed') }],
    ['redirect', async () => new Response(null, { status: 301, headers: { Location: 'https://data.moa.gov.tw/new' } })],
    ['http_status', async () => new Response('x', { status: 500 })],
    ['too_large', async () => new Response('[]', { headers: { 'Content-Length': '6000000' } })],
    ['invalid_json', async () => new Response('<html>maintenance</html>')],
    ['invalid_schema', async () => Response.json([{ foo: 1 }])],
  ])('stage %s is reported (503 + stage), not a bare 503', async (stage, fetcher) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await call(fetcher as typeof fetch)).toEqual({ status: 503, body: { error: 'government_source_unavailable', stage } })
  })
  test('body-read timeout is reported as timeout with phase info in the log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetcher = async () => ({ ok: true, status: 200, headers: new Headers(), text: async () => { throw Object.assign(new Error('x'), { name: 'TimeoutError' }) } }) as unknown as Response
    expect((await call(fetcher)).body.stage).toBe('timeout')
    expect(JSON.parse(log.mock.calls.at(-1)![0] as string)).toMatchObject({ scope: 'government-registry', stage: 'timeout', phase: 'body' })
  })
  test('log carries stage details, never user query text', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await call(async () => new Response('x', { status: 502 }), url + '&q=secret')
    const line = log.mock.calls.at(-1)![0] as string
    expect(JSON.parse(line)).toMatchObject({ stage: 'http_status', status: 502, category: 'hospital' }); expect(line).not.toContain('secret')
  })
  test('fetchGovernmentRegistry throws typed errors', async () => {
    await expect(fetchGovernmentRegistry('hospital', async () => new Response('x', { status: 503 }))).rejects.toBeInstanceOf(GovernmentSourceError)
  })
})

describe('P0-2 log safety: no upstream content, URLs, tokens or personal data in logs', () => {
  const SECRETS = ['SECRET_TOKEN_abc123', 'sk-LIVE-APIKEY-999', 'api_key=XYZ', 'user@example.com', '0912345678', 'redirect.evil.test']
  const everything = () => ([] as unknown[][]).concat(...[console.error, console.info, console.warn, console.log].map(f => (f as unknown as { mock: { calls: unknown[][] } }).mock.calls)).map(c => JSON.stringify(c)).join('\n')
  const spyAll = () => { for (const m of ['error', 'info', 'warn', 'log'] as const) vi.spyOn(console, m).mockImplementation(() => {}) }
  const attacks: [string, () => Promise<Response>][] = [
    ['redirect URL with token', async () => new Response(null, { status: 302, headers: { Location: 'https://redirect.evil.test/?token=SECRET_TOKEN_abc123' } })],
    ['http error body + content-type', async () => new Response('sk-LIVE-APIKEY-999 user@example.com', { status: 500, headers: { 'Content-Type': 'text/x-api_key=XYZ' } })],
    ['html maintenance page containing secrets', async () => new Response('<html>SECRET_TOKEN_abc123 0912345678</html>')],
    ['json with secret keys/values (schema fail)', async () => Response.json([{ 'SECRET_TOKEN_abc123': 'sk-LIVE-APIKEY-999' }])],
    ['network error whose message embeds a URL + key', async () => { throw new TypeError('fetch failed https://redirect.evil.test/?api_key=XYZ') }],
    ['custom error name', async () => { throw Object.assign(new Error('SECRET_TOKEN_abc123'), { name: 'SECRET_TOKEN_abc123' }) }],
    ['body read failure with secret message', async () => ({ ok: true, status: 200, headers: new Headers({ 'Content-Length': '10' }), text: async () => { throw new Error('sk-LIVE-APIKEY-999') } }) as unknown as Response],
  ]
  test.each(attacks)('%s never reaches the logs or the response', async (_n, fetcher) => {
    spyAll()
    const res = await resourceSearch(new Request(url + '&q=user@example.com+0912345678'), fetcher as typeof fetch)
    const out = everything() + JSON.stringify(await res.json())
    for (const secret of SECRETS) expect(out).not.toContain(secret)
  })
  test('successful lookups also log only counts and timings', async () => {
    spyAll()
    await resourceSearch(new Request(url + '&q=user@example.com'), async () => Response.json([{ ...vetRow, 機構名稱: 'SECRET_TOKEN_abc123' }]))
    for (const secret of SECRETS) expect(everything()).not.toContain(secret)
    expect(everything()).not.toContain('測試動物醫院')
  })
  test('log fields are whitelisted: unknown keys and out-of-range status are dropped', async () => {
    const { safeDetail } = await import('../../functions/api/places/search')
    expect(safeDetail({ status: 99999, location: 'https://a.test/?t=1', head: '<html>', errorClass: 'SECRET_TOKEN_abc123', phase: 'x', rows: 3, headersMs: 12 })).toEqual({ rows: 3, headersMs: 12 })
    expect(safeDetail({ status: 503, errorClass: 'TimeoutError', phase: 'body' })).toEqual({ status: 503, errorClass: 'TimeoutError', phase: 'body' })
  })
})
