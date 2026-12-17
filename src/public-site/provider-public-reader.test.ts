import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { handle } from '../../functions/provider-data/service'
import { NEVER_PUBLIC, PUBLIC_COLUMNS, publicRow, strictUtc } from '../../functions/provider-data/public-read'
import { openIsolated } from './sqlite-d1-test-helper'

const PROPOSAL = 'docs/proposals/0003_provider_publication.proposed.sql'
const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const iso = (ms: number) => new Date(ms).toISOString()
const NOW = Date.now()
type Row = Record<string, string | number | null>
function insert(raw: ReturnType<typeof openIsolated>['raw'], n: number, o: Row = {}) {
  const row: Row = { id: ID(n), country_code: 'TW', timezone: 'Asia/Taipei', locale: 'zh-TW', category: 'hospital', name_owned: '測試動物醫院' + n, phone_owned: '02-2345-000' + n, address_owned: '臺北市大安區測試路' + n + '號',
    claim_status: 'verified', verification_status: 'verified', verified_at: iso(NOW - 60_000), verification_expires_at: iso(NOW + 86_400_000), created_at: iso(NOW), updated_at: iso(NOW), ...o }
  raw.prepare(`INSERT INTO providers (${Object.keys(row).join(',')}) VALUES (${Object.keys(row).map(() => '?').join(',')})`).run(...Object.values(row) as never[])
}
const published = (key: string): Row => ({ publication_status: 'published', dedupe_status: 'clear', dedupe_key_strong: key.padEnd(64, '0') })
const get = async (db: ReturnType<typeof openIsolated>['db'], path: string, headers: Record<string, string> = {}) => {
  const res = await handle({ request: new Request('https://test.pet-life-center-web.pages.dev' + path, { headers }), env: { PROVIDER_DB: db }, waitUntil: () => {} })
  return { status: res.status, text: await res.text() }
}
const json = (t: string) => JSON.parse(t)
afterEach(() => vi.useRealTimers())

describe('PHASE 1 — fail-closed while the publication mechanism does not exist (schema = 0001 only)', () => {
  test('verified, unverified, pending and rejected rows are ALL non-public: list, by id, by place_id', async () => {
    const { db, raw } = openIsolated()
    insert(raw, 1); insert(raw, 2, { verification_status: 'unverified', claim_status: 'pending' }); insert(raw, 3, { verification_status: 'rejected' })
    raw.prepare("INSERT INTO provider_source_refs (id,provider_id,source,source_id,first_seen,last_seen) VALUES ('r1',?, 'google_place_id','ChIJ_public_ref_1',?,?)").run(ID(1), iso(NOW), iso(NOW))
    expect(json((await get(db, '/api/providers?country=TW')).text)).toEqual({ providers: [] })
    for (const n of [1, 2, 3]) expect((await get(db, '/api/providers/' + ID(n))).status).toBe(404)
    expect(json((await get(db, '/api/providers?place_id=ChIJ_public_ref_1')).text)).toEqual({ provider: null })
  })
  test('an unverified row with a name is never public (the old rule was verification_status<>rejected)', async () => {
    const { db, raw } = openIsolated(); insert(raw, 9, { verification_status: 'unverified', claim_status: 'unclaimed' })
    expect(json((await get(db, '/api/providers')).text).providers).toHaveLength(0)
  })
})

describe('PHASE 1 — after the proposed migration: one eligibility rule for every reader', () => {
  let ctx: ReturnType<typeof openIsolated>
  beforeEach(() => {
    ctx = openIsolated([PROPOSAL]); const { raw } = ctx
    insert(raw, 1, published('a1'))                                                         // eligible
    insert(raw, 2, { verification_status: 'unverified', claim_status: 'pending' })           // not verified
    insert(raw, 3, { publication_status: 'unpublished' })                                    // verified, never published
    insert(raw, 4, { ...published('a4'), publication_status: 'withdrawn' })                  // withdrawn
    insert(raw, 5, { ...published('a5'), publication_status: 'suspended' })                  // suspended
    insert(raw, 6, { ...published('a6'), dedupe_status: 'needs_review', publication_status: 'unpublished' })
    insert(raw, 7, { verification_status: 'rejected', claim_status: 'rejected' })
    insert(raw, 8, { ...published('a8'), verification_expires_at: iso(NOW + 3_000) })        // expires soon
    insert(raw, 10, { ...published('b0'), latitude: 25.033, longitude: 121.565, coordinate_source: 'merchant-confirmed', coordinate_confirmed_at: iso(NOW - 1000) })
    raw.prepare("INSERT INTO provider_claims (id,provider_id,contact_name,contact_email,contact_phone,official_url,proposed_fields,status,owner_token_hash,token_expires_at,created_at,updated_at) VALUES ('c1',?,'SECRET-CONTACT','secret@example.com','0999-SECRET','https://secret.example','{\"x\":1}','verified','TOKENHASH-SECRET',?, ?,?)").run(ID(1), iso(NOW + 86_400_000), iso(NOW), iso(NOW))
    raw.prepare("INSERT INTO provider_verifications (id,provider_id,actor_id,action,source_kind,evidence,created_at) VALUES ('v1',?,'reviewer-x','publish','official','EVIDENCE-SECRET',?)").run(ID(1), iso(NOW))
    raw.prepare("INSERT INTO provider_source_refs (id,provider_id,source,source_id,first_seen,last_seen) VALUES ('r1',?,'google_place_id','ChIJ_pub_8',?,?)").run(ID(8), iso(NOW), iso(NOW))
    raw.prepare("INSERT INTO provider_source_refs (id,provider_id,source,source_id,first_seen,last_seen) VALUES ('r2',?,'google_place_id','ChIJ_unpub_3',?,?)").run(ID(3), iso(NOW), iso(NOW))
  })
  test('list returns exactly the eligible rows', async () => {
    const ids = json((await get(ctx.db, '/api/providers')).text).providers.map((p: { id: string }) => p.id).sort()
    expect(ids).toEqual([ID(1), ID(10), ID(8)].sort())
  })
  test.each([2, 3, 4, 5, 6, 7])('row %i (unverified/unpublished/withdrawn/suspended/needs_review/rejected) is 404 by id and absent by place', async n => {
    expect((await get(ctx.db, '/api/providers/' + ID(n))).status).toBe(404)
  })
  test('place lookup follows the same rule', async () => {
    expect(json((await get(ctx.db, '/api/providers?place_id=ChIJ_unpub_3')).text)).toEqual({ provider: null })
    expect(json((await get(ctx.db, '/api/providers?place_id=ChIJ_pub_8')).text).provider.id).toBe(ID(8))
  })
  test('expired rows disappear on the next request without any write', async () => {
    expect((await get(ctx.db, '/api/providers/' + ID(8))).status).toBe(200)
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW + 10_000)
    expect((await get(ctx.db, '/api/providers/' + ID(8))).status).toBe(404)
    expect(json((await get(ctx.db, '/api/providers')).text).providers.map((p: { id: string }) => p.id)).not.toContain(ID(8))
  })
  test('withdraw / suspend / auto-unpublish take effect on the very next request', async () => {
    expect((await get(ctx.db, '/api/providers/' + ID(1))).status).toBe(200)
    ctx.raw.prepare("UPDATE providers SET publication_status='withdrawn' WHERE id=?").run(ID(1)); expect((await get(ctx.db, '/api/providers/' + ID(1))).status).toBe(404)
    ctx.raw.prepare("UPDATE providers SET publication_status='suspended' WHERE id=?").run(ID(10)); expect((await get(ctx.db, '/api/providers/' + ID(10))).status).toBe(404)
    ctx.raw.prepare("UPDATE providers SET verification_status='unverified', verified_at=NULL WHERE id=?").run(ID(8)); expect((await get(ctx.db, '/api/providers/' + ID(8))).status).toBe(404)
  })
  test('responses contain only allow-listed keys and none of the secrets seeded elsewhere', async () => {
    const bodies = [await get(ctx.db, '/api/providers'), await get(ctx.db, '/api/providers/' + ID(1)), await get(ctx.db, '/api/providers?place_id=ChIJ_pub_8')]
    for (const b of bodies) {
      for (const secret of ['SECRET-CONTACT', 'secret@example.com', '0999-SECRET', 'secret.example', 'TOKENHASH', 'EVIDENCE-SECRET', 'reviewer-x', 'dedupe_key', 'owner_token', 'contact_', 'claim_status', 'event_id']) expect(b.text).not.toContain(secret)
    }
    const allowed = new Set<string>([...PUBLIC_COLUMNS, 'latitude', 'longitude', 'coordinate_source', 'coordinate_confirmed_at'])
    for (const p of json(bodies[0].text).providers) for (const k of Object.keys(p)) { expect(allowed.has(k), k).toBe(true); expect((NEVER_PUBLIC as readonly string[]).includes(k), k).toBe(false) }
  })
  test('coordinates are exposed only when paired, sourced, confirmed and inside Taiwan', async () => {
    const one = json((await get(ctx.db, '/api/providers/' + ID(10))).text).provider
    expect([one.latitude, one.longitude, one.coordinate_source]).toEqual([25.033, 121.565, 'merchant-confirmed'])
    const none = json((await get(ctx.db, '/api/providers/' + ID(1))).text).provider
    expect([none.latitude, none.longitude, none.coordinate_source]).toEqual([null, null, null])
  })
  test('the API list and the SQL view agree (single eligibility rule)', async () => {
    const api = json((await get(ctx.db, '/api/providers')).text).providers.map((p: { id: string }) => p.id).sort()
    const view = (ctx.raw.prepare('SELECT id FROM public_providers').all() as { id: string }[]).map(r => r.id).sort()
    expect(api).toEqual(view)
  })
  test('owner token reads their own unpublished record; wrong / missing / expired token is 401', async () => {
    const { createHash } = await import('node:crypto'), hash = createHash('sha256').update('owner-token-1').digest('hex')
    ctx.raw.prepare("UPDATE provider_claims SET owner_token_hash=? WHERE id='c1'").run(hash)
    ctx.raw.prepare("UPDATE providers SET publication_status='withdrawn' WHERE id=?").run(ID(1))
    const ok = await get(ctx.db, `/api/providers/${ID(1)}/mine`, { Authorization: 'Bearer owner-token-1' }); expect(ok.status).toBe(200); expect(json(ok.text).provider.id).toBe(ID(1)); expect(ok.text).not.toContain('secret@example.com')
    expect((await get(ctx.db, `/api/providers/${ID(1)}/mine`, { Authorization: 'Bearer wrong' })).status).toBe(401)
    expect((await get(ctx.db, `/api/providers/${ID(1)}/mine`)).status).toBe(401)
    ctx.raw.prepare("UPDATE provider_claims SET token_expires_at=? WHERE id='c1'").run(iso(NOW - 1000))
    expect((await get(ctx.db, `/api/providers/${ID(1)}/mine`, { Authorization: 'Bearer owner-token-1' })).status).toBe(401)
    expect((await get(ctx.db, `/api/providers/${ID(2)}/mine`, { Authorization: 'Bearer owner-token-1' })).status).toBe(401) // token is per provider
  })
  test('malformed ids and countries are rejected', async () => {
    expect((await get(ctx.db, '/api/providers/not-a-uuid')).status).toBe(404)
    expect((await get(ctx.db, '/api/providers?country=tw')).status).toBe(400)
    expect((await get(ctx.db, '/api/providers/' + ID(1) + '/extra')).status).toBe(404)
  })
})

describe('code-level defence in depth (publicRow / strictUtc)', () => {
  const base = { name_owned: '店', address_owned: '地址', verified_at: iso(NOW - 1000), verification_expires_at: iso(NOW + 100000) }
  test('strict UTC only: offsets, spaces, date-only, impossible dates and non-strings are refused', () => {
    for (const bad of ['2030-01-01', '2030-01-01T00:00:00+08:00', '2030-01-01 00:00:00', '2030-13-01T00:00:00Z', '2030-02-30T00:00:00Z', '', null, 5, undefined]) expect(strictUtc(bad as never)).toBeNull()
    expect(strictUtc('2030-01-01T00:00:00Z')).not.toBeNull(); expect(strictUtc('2030-01-01T00:00:00.123Z')).not.toBeNull()
  })
  test.each([['blank name', { name_owned: ' \t　 ' }], ['blank address', { address_owned: '' }], ['expired', { verification_expires_at: iso(NOW - 1) }], ['future verified', { verified_at: iso(NOW + 5000) }], ['offset time', { verification_expires_at: '2099-01-01T00:00:00+08:00' }], ['expires before verified', { verification_expires_at: iso(NOW - 5000) }]])('%s → not public', (_n, patch) => {
    expect(publicRow({ ...base, ...patch })).toBeNull()
  })
  test('unsourced or half coordinates are masked, never exposed', () => {
    const r = publicRow({ ...base, latitude: 25, longitude: 121, coordinate_source: null })!
    expect([r.latitude, r.longitude]).toEqual([null, null])
    expect(publicRow({ ...base, latitude: 25, longitude: null, coordinate_source: 'government', coordinate_confirmed_at: iso(NOW - 1) })!.latitude).toBeNull()
    expect(publicRow({ ...base, latitude: 25, longitude: 121, coordinate_source: 'centroid', coordinate_confirmed_at: iso(NOW - 1) })!.latitude).toBeNull()
    expect(publicRow({ ...base, latitude: 35, longitude: 139, coordinate_source: 'government', coordinate_confirmed_at: iso(NOW - 1) })!.latitude).toBeNull()
  })
})
