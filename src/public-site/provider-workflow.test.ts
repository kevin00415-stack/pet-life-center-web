import { afterEach, describe, expect, test, vi } from 'vitest'
import { handle, digest } from '../../functions/provider-data/service'
import { resourceSearch } from '../../functions/api/places/search'
import { blankOwnedProvider } from './provider-contract'
import { productionProvider, navigationLinks } from './search-contract'
import { formOwnedProvider } from './ProviderData'
import { plottable } from './SearchMap'
import { openIsolated } from './sqlite-d1-test-helper'

const origin = 'https://homepage-ads-p0-preview.pet-life-center-web.pages.dev'
const owned = (patch = {}) => ({ ...blankOwnedProvider(), name_owned: '驗收商家', phone_owned: '0223456789', address_owned: '臺北市大安區測試路1號', city: '台北市', admin_level_1: '臺北市', district: '大安區', ...patch })
const databases: ReturnType<typeof openIsolated>[] = []
async function setup(proposal = true) {
  const f = openIsolated(proposal ? ['docs/proposals/0003_provider_publication.proposed.sql'] : [])
  databases.push(f)
  const admin = crypto.randomUUID() + crypto.randomUUID()
  const env = { PROVIDER_DB: f.db, PROVIDER_WRITES_ENABLED: 'true', PROVIDER_RATE_SECRET: crypto.randomUUID(), CF_PAGES_BRANCH: 'homepage-ads-p0-preview', CF_PAGES_URL: origin,
    PROVIDER_REVIEWER_REGISTRY: JSON.stringify([{ id: 'local-reviewer', role: 'admin', enabled: true, expires_at: '2099-01-01T00:00:00Z', token_sha256: await digest(admin) }]) }
  const call = async (path: string, data?: unknown, token?: string) => handle({ request: new Request(origin + path, { method: data ? 'POST' : 'GET', headers: {
    ...(data ? { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}),
  }, ...(data ? { body: JSON.stringify(data) } : {}) }), env, waitUntil: () => {} })
  const register = async (patch = {}) => {
    const r = await call('/api/providers/claims', { owned: owned(patch), contact_name: '合成聯絡人', contact_email: 'synthetic@example.test', contact_phone: '0900000000', ownership_confirmed: true })
    expect(r.status).toBe(202)
    return await r.json() as { id: string; provider_id: string }
  }
  const verify = async (claim: { id: string }, coordinate_confirmed = false) => {
    const r = await call('/api/providers/review', { kind: 'claim', id: claim.id, decision: 'verified', evidence: '本機合成：已核實身分、內容權利與入口座標', coordinate_confirmed }, admin)
    expect(r.status).toBe(200)
    return (await r.json()).owner_token as string
  }
  const version = (id: string) => (f.raw.prepare('SELECT version FROM providers WHERE id=?').get(id) as { version: number }).version
  const publish = (id: string, patch = {}) => call('/api/providers/review', { kind: 'publication', id, version: version(id), decision: 'published', dedupe_confirmed: true, evidence: '本機合成：已查核完整地址與電話，無重複', ...patch }, admin)
  const search = async (government: unknown[] = [], unavailable = false) => {
    vi.stubGlobal('fetch', async (input: string) => {
      if (input.startsWith('/api/providers/')) return call(input)
      if (input.startsWith('/api/places/search?')) return resourceSearch(new Request(origin + input), async () => {
        if (unavailable) throw new TypeError('synthetic upstream failure')
        return Response.json(government)
      })
      throw new Error('Unexpected nonlocal request')
    })
    return productionProvider({ category: 'hospital', countryCode: 'TW', scope: 'admin1', admin1: '臺北市', q: '' })
  }
  return { ...f, admin, call, register, verify, version, publish, search }
}
afterEach(() => { for (const f of databases.splice(0)) f.raw.close(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('merchant registration → review → publication → search → map', () => {
  test('registration without a Google id stays private until explicit publication; no point still has navigation', async () => {
    const f = await setup(), claim = await f.register()
    expect(f.raw.prepare('SELECT origin,publication_status FROM providers').get()).toEqual({ origin: 'self-registered', publication_status: 'unpublished' })
    expect(f.raw.prepare('SELECT count(*) n FROM provider_source_refs').get()).toEqual({ n: 0 })
    expect((await (await f.call('/api/providers')).json()).providers).toEqual([])
    const token = await f.verify(claim)
    expect((await (await f.call('/api/providers')).json()).providers).toEqual([])
    expect((await f.publish(claim.provider_id)).status).toBe(200)
    const rows = await f.search()
    expect(rows).toHaveLength(1)
    expect(rows[0].name['zh-TW']).toBe('驗收商家')
    expect(rows[0].publication?.['zh-TW']).toContain('商家自行登錄')
    expect(plottable(rows[0])).toBe(false)
    expect(navigationLinks(rows[0])?.kind).toBe('precise')
    expect(JSON.stringify(rows)).not.toMatch(/contact_email|owner_token|dedupe_key|synthetic@example/)
    expect((await f.call('/api/providers/' + claim.provider_id + '/mine', undefined, token)).status).toBe(200)
  })
  test('only a reviewed, explicitly confirmed merchant point becomes a map marker', async () => {
    const f = await setup(), claim = await f.register({ latitude: 25.033, longitude: 121.565 })
    await f.verify(claim, true)
    expect((await f.publish(claim.provider_id)).status).toBe(200)
    const [row] = await f.search()
    expect(row.gps).toEqual({ lat: 25.033, lng: 121.565 })
    expect(row.gpsSource).toBe('merchant-confirmed')
    expect(plottable(row)).toBe(true)
  })
  test('an unconfirmed point stays off the map while the reviewed business remains in the list', async () => {
    const f = await setup(), claim = await f.register({ latitude: 25.033, longitude: 121.565 })
    await f.verify(claim)
    expect((await f.publish(claim.provider_id)).status).toBe(200)
    const rows = await f.search()
    expect(rows).toHaveLength(1)
    expect(rows[0].gps).toBeUndefined()
    expect(plottable(rows[0])).toBe(false)
  })
  test('an owner can edit an unpublished business; edits, re-review and explicit re-publication remain separate', async () => {
    const f = await setup(), claim = await f.register(), token = await f.verify(claim)
    expect((await f.publish(claim.provider_id)).status).toBe(200)
    const r = await f.call('/api/providers/' + claim.provider_id + '/updates', { owned: owned({ phone_owned: '0299999999' }), version: f.version(claim.provider_id), evidence: '合成店家更新電話' }, token)
    expect(r.status).toBe(200)
    expect(await f.search()).toEqual([])
    const mine = await (await f.call('/api/providers/' + claim.provider_id + '/mine', undefined, token)).json()
    expect(mine.provider.phone_owned).toBe('0299999999')
    expect((await f.call('/api/providers/' + claim.provider_id + '/mine', undefined, 'wrong')).status).toBe(401)
    const review = await f.call('/api/providers/review', { kind: 'provider', id: claim.provider_id, decision: 'verified', owned: owned({ phone_owned: '0299999999' }), version: mine.provider.version, evidence: '合成重新查證' }, f.admin)
    expect(review.status).toBe(200)
    expect(await f.search()).toEqual([])
    expect((await f.publish(claim.provider_id)).status).toBe(200)
    expect((await f.search())[0].phone).toBe('0299999999')
    const withdrawn = await f.call('/api/providers/review', { kind: 'publication', id: claim.provider_id, version: f.version(claim.provider_id), decision: 'withdrawn', evidence: '合成撤回' }, f.admin)
    expect(withdrawn.status).toBe(200)
    expect(await f.search()).toEqual([])
    expect((await f.call('/api/providers/' + claim.provider_id + '/mine', undefined, token)).status).toBe(200)
  })
  test('publishing requires a reviewer, explicit dedupe confirmation and the current version', async () => {
    const f = await setup(), claim = await f.register()
    await f.verify(claim)
    const before = f.raw.prepare('SELECT * FROM providers').get()
    expect((await f.call('/api/providers/review', { kind: 'publication', id: claim.provider_id, decision: 'published' }, 'wrong')).status).toBe(401)
    expect((await f.publish(claim.provider_id, { dedupe_confirmed: false })).status).toBe(400)
    expect((await f.publish(claim.provider_id, { version: 1 })).status).toBe(409)
    expect(f.raw.prepare('SELECT * FROM providers').get()).toEqual(before)
    expect(f.raw.prepare("SELECT count(*) n FROM provider_verifications WHERE action='publish'").get()).toEqual({ n: 0 })
  })
  test('same phone and full address cannot publish twice; distinct floors remain distinct', async () => {
    const f = await setup()
    for (const address of ['臺北市大安區測試路1號3樓', '台北市大安區測試路1號3F', '臺北市大安區測試路1號4樓']) {
      const claim = await f.register({ address_owned: address })
      await f.verify(claim)
      expect((await f.publish(claim.provider_id)).status).toBe(address.includes('3F') ? 409 : 200)
    }
    expect(await f.search()).toHaveLength(2)
  })
  test('a confirmed government link produces one card, retaining government authority and merchant provenance', async () => {
    const f = await setup(), claim = await f.register()
    await f.verify(claim); expect((await f.publish(claim.provider_id)).status).toBe(200)
    const govId = 'moa-hospital:["臺北市","TEST-GOV","政府醫院","臺北市大安區測試路1號"]', at = new Date().toISOString()
    f.raw.prepare("INSERT INTO provider_gov_links(id,provider_id,gov_source,gov_source_id,link_status,confirmed_by,confirmed_at,created_at) VALUES('link',?,'moa-078',?,'confirmed','local-reviewer',?,?)").run(claim.provider_id, govId, at, at)
    const rows = await f.search([{ 縣市: '臺北市', 字號: 'TEST-GOV', 執照類別: '獸醫師', 狀態: '開業', 機構名稱: '政府醫院', 機構地址: '臺北市大安區測試路1號' }])
    expect(rows).toHaveLength(1)
    expect(rows[0].name['zh-TW']).toBe('政府醫院')
    expect(rows[0].registration?.licenseNumber).toBe('TEST-GOV')
    expect(rows[0].publication?.['zh-TW']).toContain('商家自行登錄')
  })
  test('published merchant search works when the external government source is unavailable', async () => {
    const f = await setup(), claim = await f.register()
    await f.verify(claim); expect((await f.publish(claim.provider_id)).status).toBe(200)
    expect(await f.search([], true)).toHaveLength(1)
  })
  test('form conversion retains only owned fields, restores database booleans and rejects malformed stored hours', () => {
    const row = { ...owned({ city: '臺北市' }), opening_hours_owned: '[]', is_24h: 0, emergency_available: null, temporary_closed: 0, id: 'private-id', owner_token_hash: 'private' }
    expect(formOwnedProvider(row)).toEqual(owned({ city: '臺北市', is_24h: false }))
    expect(() => formOwnedProvider({ ...row, opening_hours_owned: 'not JSON' })).toThrow()
  })
  test('invalid coordinate pairs and points outside Taiwan are rejected without creating a business', async () => {
    const f = await setup()
    for (const point of [{ latitude: 25, longitude: null }, { latitude: 35, longitude: 139 }, { latitude: 0, longitude: 0 }]) {
      const r = await f.call('/api/providers/claims', { owned: owned(point), contact_name: '合成', contact_email: 'synthetic@example.test', contact_phone: '0900000000', ownership_confirmed: true })
      expect(r.status).toBe(400)
    }
    expect(f.raw.prepare('SELECT count(*) n FROM providers').get()).toEqual({ n: 0 })
  })
  test('suspension hides a business immediately and cannot be undone by a publish request', async () => {
    const f = await setup(), claim = await f.register(), token = await f.verify(claim)
    expect((await f.publish(claim.provider_id)).status).toBe(200)
    expect((await f.call('/api/providers/review', { kind: 'publication', id: claim.provider_id, version: f.version(claim.provider_id), decision: 'suspended', evidence: '合成停權' }, f.admin)).status).toBe(200)
    expect(await f.search()).toEqual([])
    expect((await f.publish(claim.provider_id)).status).toBe(409)
    expect((await f.call('/api/providers/' + claim.provider_id + '/mine', undefined, token)).status).toBe(200)
  })
  test('reviewer coordinate corrections reach the private owner form without stale proposal coordinates', async () => {
    const f = await setup(), claim = await f.register({ latitude: 25.033, longitude: 121.565 }), token = await f.verify(claim, true)
    expect((await f.call('/api/providers/review', { kind: 'provider', id: claim.provider_id, version: f.version(claim.provider_id), decision: 'verified', owned: owned({ latitude: 25.04, longitude: 121.57 }), coordinate_confirmed: true, evidence: '合成入口修正' }, f.admin)).status).toBe(200)
    const { provider } = await (await f.call('/api/providers/' + claim.provider_id + '/mine', undefined, token)).json()
    expect(provider.latitude).toBe(25.04); expect(provider.longitude).toBe(121.57)
  })
  test('the public merchant search rejects ambiguous or private query inputs', async () => {
    const f = await setup()
    for (const query of ['category=hospital&latitude=25', 'category=hospital&scope=world', 'category=hospital&countryCode=JP', 'category=hospital&category=park']) expect((await f.call('/api/providers/search?' + query)).status).toBe(400)
  })
  test('self-registration fails closed without the publication schema, without changing business data', async () => {
    const f = await setup(false)
    const r = await f.call('/api/providers/claims', { owned: owned(), contact_name: '合成', contact_email: 'synthetic@example.test', contact_phone: '0900000000', ownership_confirmed: true })
    expect(r.status).toBe(503)
    expect(f.raw.prepare('SELECT count(*) n FROM providers').get()).toEqual({ n: 0 })
  })
})
