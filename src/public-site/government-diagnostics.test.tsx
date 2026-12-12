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
