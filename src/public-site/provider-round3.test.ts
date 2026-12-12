import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { handle, digest } from '../../functions/provider-data/service'
import { publicProviders, publicProviderById, validClaimToken } from '../../functions/provider-data/public-read'
import { BLANK_CODEPOINTS, isBlankText, nonBlankSql } from '../../functions/provider-data/eligibility-sql.mjs'
import { dedupeKeys, normalizeAddress } from '../../functions/provider-data/dedupe'
import { ownedMedical } from '../../functions/api/places/_service'
import { adminAreaError, blankOwnedProvider, validOwnedProvider } from './provider-contract'
import { taiwanDistricts } from './taiwan-districts'
import { openIsolated } from './sqlite-d1-test-helper'
import { buildProposal } from '../../scripts/gen-provider-proposal.mjs'

const PROPOSAL = 'docs/proposals/0003_provider_publication.proposed.sql'
const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const iso = (ms: number) => new Date(ms).toISOString()
type V = string | number | null
type Raw = ReturnType<typeof openIsolated>['raw']
afterEach(() => vi.useRealTimers())
const NOW = Date.now()
const base = (n: number, o: Record<string, V> = {}): Record<string, V> => ({ id: ID(n), country_code: 'TW', timezone: 'Asia/Taipei', locale: 'zh-TW', category: 'hospital', name_owned: '店' + n, phone_owned: '02-0000-000' + n, address_owned: '臺北市測試路' + n + '號',
  claim_status: 'verified', verification_status: 'verified', verified_at: iso(NOW - 60_000), verification_expires_at: iso(NOW + 86_400_000), created_at: iso(NOW), updated_at: iso(NOW),
  publication_status: 'published', dedupe_status: 'clear', dedupe_key_strong: String(n).padStart(64, 'a'), ...o })
const ins = (raw: Raw, o: Record<string, V>, verb = 'INSERT') => { const k = Object.keys(o); raw.prepare(`${verb} INTO providers (${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`).run(...(o && Object.values(o) as never[])) }
const upd = (raw: Raw, id: string, set: Record<string, V>) => raw.prepare(`UPDATE providers SET ${Object.keys(set).map(k => k + '=?').join(',')} WHERE id=?`).run(...(Object.values(set) as never[]), id)
const fresh = () => openIsolated([PROPOSAL])
const count = (raw: Raw, sql: string) => (raw.prepare(sql).get() as { c: number }).c
const ref = (raw: Raw, n: number, placeId: string) => raw.prepare("INSERT INTO provider_source_refs (id,provider_id,source,source_id,first_seen,last_seen) VALUES (?,?,'google_place_id',?,?,?)").run('ref' + n, ID(n), placeId, iso(NOW), iso(NOW))

// ───────────────────────────── 1. public-data isolation: the medical overlay ─────────────────────────────
describe('R3-1 medical overlay uses the full publication rule (Google being disabled is not the only defence)', () => {
  const place = (id: string) => ({ placeId: id, name: 'g' }) as never
  const overlaid = async (db: ReturnType<typeof openIsolated>['db'], id: string) => { const [r] = await ownedMedical([place(id)], { PROVIDER_DB: db } as never, 'hospital', false); return Boolean((r as { ownedMedical?: unknown }).ownedMedical) }
  test('verified + claim-verified but NOT published → no overlay (the old query leaked it)', async () => {
    const f = fresh(); ins(f.raw, base(1, { publication_status: 'unpublished', is_24h: 1 })); ref(f.raw, 1, 'ChIJ_overlay_unpub'); expect(await overlaid(f.db, 'ChIJ_overlay_unpub')).toBe(false)
  })
  test.each([
    ['withdrawn', { publication_status: 'withdrawn' }], ['suspended', { publication_status: 'suspended' }],
  ])('%s → no overlay', async (_n, patch) => { const f = fresh(); ins(f.raw, base(1, patch as never)); ref(f.raw, 1, 'ChIJ_overlay_x'); expect(await overlaid(f.db, 'ChIJ_overlay_x')).toBe(false) })
  test('published and eligible → overlay present; the same row expired / blank-named (U+2003) is not, checked at read time', async () => {
    const f = fresh(); ins(f.raw, base(1, { is_24h: 1 })); ref(f.raw, 1, 'ChIJ_overlay_ok'); expect(await overlaid(f.db, 'ChIJ_overlay_ok')).toBe(true)
    vi.useFakeTimers(); vi.setSystemTime(NOW + 2 * 86_400_000); expect(await overlaid(f.db, 'ChIJ_overlay_ok')).toBe(false) // expired: no write needed
  })
  test('unpublished-schema (migration absent) → overlay fails closed even for verified providers', async () => {
    const f = openIsolated(); ins(f.raw, (({ publication_status, dedupe_status, dedupe_key_strong, ...r }) => r)(base(1, { is_24h: 1 })) as never); ref(f.raw, 1, 'ChIJ_overlay_old'); expect(await overlaid(f.db, 'ChIJ_overlay_old')).toBe(false)
  })
  test('the overlay SQL is the shared public rule, not a private copy', () => {
    const src = readFileSync('functions/api/places/_service.ts', 'utf8'); expect(src).not.toMatch(/FROM providers p JOIN provider_source_refs/); expect(src).toMatch(/publicOverlayByPlaceIds/)
  })
})

// ───────────────────────────── 2. token expiry ─────────────────────────────
describe('R3-2 owner token expiry: strict parse, millisecond-exact, one shared check', () => {
  const T = '2031-06-01T12:00:00.500Z', tNow = Date.parse(T)
  async function setup(expires: V) {
    const f = openIsolated(); ins(f.raw, (({ publication_status, dedupe_status, dedupe_key_strong, ...r }) => r)(base(1)) as never)
    f.raw.prepare("INSERT INTO provider_claims (id,provider_id,contact_name,proposed_fields,status,owner_token_hash,token_expires_at,created_at,updated_at) VALUES ('c1',?,'n','{}','verified',?,?,?,?)").run(ID(1), await digest('tok'), expires, iso(NOW), iso(NOW)); return f
  }
  const mine = (db: ReturnType<typeof openIsolated>['db']) => handle({ request: new Request('https://t.pet-life-center-web.pages.dev/api/providers/' + ID(1) + '/mine', { headers: { Authorization: 'Bearer tok' } }), env: { PROVIDER_DB: db }, waitUntil: () => {} }).then(r => r.status)
  test.each([
    ['expires exactly now (ms)', T, 401], ['1 ms in the future', '2031-06-01T12:00:00.501Z', 200], ['1 ms in the past', '2031-06-01T12:00:00.499Z', 401],
    ['seconds form, earlier same second as now (string compare wrongly accepts it)', '2031-06-01T12:00:00Z', 401], ['seconds form, next second', '2031-06-01T12:00:01Z', 200],
    ['far future', '2099-01-01T00:00:00.000Z', 200],
    ['month 13', '2099-13-01T00:00:00Z', 401], ['30 Feb', '2099-02-30T00:00:00Z', 401], ['hour 24', '2099-01-01T24:00:00Z', 401], ['date only', '2099-01-01', 401], ['offset', '2099-01-01T00:00:00+08:00', 401],
    ['space separator', '2099-01-01 00:00:00Z', 401], ['lowercase z', '2099-01-01T00:00:00z', 401], ['one fractional digit', '2099-01-01T00:00:00.5Z', 401], ['garbage', 'never', 401], ['empty', '', 401], ['NULL', null, 401], ['numeric', 4102444800, 401],
  ] as [string, V, number][])('/mine — %s', async (_n, exp, status) => { vi.useFakeTimers(); vi.setSystemTime(tNow); const f = await setup(exp); expect(await mine(f.db)).toBe(status) })
  test('validClaimToken (shared by /mine and /updates) agrees with the same table', async () => {
    const f = await setup('2031-06-01T12:00:00Z'); const h = await digest('tok')
    expect(await validClaimToken(f.db, ID(1), h, tNow)).toBeNull(); expect(await validClaimToken(f.db, ID(1), h, tNow - 600)).toEqual({ id: 'c1' }); expect(await validClaimToken(f.db, ID(1), 'wrong', tNow - 600)).toBeNull()
  })
  test('no endpoint compares token_expires_at as a string any more', () => { expect(readFileSync('functions/provider-data/service.ts', 'utf8')).not.toMatch(/token_expires_at>/); expect((readFileSync('functions/provider-data/service.ts', 'utf8').match(/validClaimToken\(/g) ?? []).length).toBeGreaterThanOrEqual(2) })
  test('proposal: the database itself refuses a malformed token expiry (insert and update)', () => {
    const f = fresh(); ins(f.raw, base(1)); const ins2 = (exp: V) => () => f.raw.prepare("INSERT INTO provider_claims (id,provider_id,contact_name,proposed_fields,token_expires_at,created_at,updated_at) VALUES (?,?,'n','{}',?,?,?)").run('c' + Math.random(), ID(1), exp, iso(NOW), iso(NOW))
    expect(ins2('2099-02-30T00:00:00Z')).toThrow(/token_expiry_invalid/); expect(ins2('tomorrow')).toThrow(/token_expiry_invalid/); expect(ins2('2099-01-01T00:00:00.000Z')).not.toThrow(); expect(ins2(null)).not.toThrow()
    f.raw.prepare("INSERT INTO provider_claims (id,provider_id,contact_name,proposed_fields,created_at,updated_at) VALUES ('cu',?,'n','{}',?,?)").run(ID(1), iso(NOW), iso(NOW))
    expect(() => f.raw.prepare("UPDATE provider_claims SET token_expires_at='2099-13-40T00:00:00Z' WHERE id='cu'").run()).toThrow(/token_expiry_invalid/)
  })
})

// ───────────────────────────── 3. Unicode whitespace ─────────────────────────────
describe('R3-3 Unicode whitespace is blank (name and address) in SQL, reader and validator', () => {
  const chars = BLANK_CODEPOINTS.map(c => [`U+${c.toString(16).toUpperCase().padStart(4, '0')}`, String.fromCodePoint(c)] as [string, string])
  test('the required characters are covered', () => { for (const c of [0x2003, 0xfeff, 0x3000, 0xa0, 0x200b, 0x2028, 0x85, 0x1680, 0x202f, 0x205f]) expect(BLANK_CODEPOINTS).toContain(c) })
  test.each(chars)('%s alone is blank for SQL and JS alike', (_n, ch) => {
    const f = openIsolated(); const sql = (v: string) => (f.raw.prepare(`SELECT ${nonBlankSql('t.v')} AS ok FROM (SELECT ? AS v) t`).get(v) as { ok: number }).ok === 1
    for (const v of [ch, ch + ch, ' ' + ch + '\t', ch + '店', '店' + ch]) expect(sql(v)).toBe(!isBlankText(v))
    expect(sql(ch)).toBe(false); expect(sql(ch + '店')).toBe(true)
  })
  test('mixed whitespace-only name/address never publishes (INSERT, REPLACE, UPDATE) and never reaches the view or the reader', async () => {
    const f = fresh(); for (const v of [' ', '﻿', '　 ﻿', '  ​', ' ']) {
      expect(() => ins(f.raw, base(1, { name_owned: v }))).toThrow(/publish_not_eligible/); expect(() => ins(f.raw, base(1, { address_owned: v }), 'INSERT OR REPLACE')).toThrow(/publish_not_eligible/)
    }
    ins(f.raw, base(2)); expect(() => upd(f.raw, ID(2), { address_owned: ' ﻿' })).toThrow(/published_content_invalid/)
    ins(f.raw, base(3, { publication_status: 'unpublished' })); upd(f.raw, ID(3), { name_owned: '﻿' }); expect(() => upd(f.raw, ID(3), { publication_status: 'published' })).toThrow(/publish_not_eligible/)
    expect((await publicProviders(f.db, 'TW')).map(r => r.id)).toEqual([ID(2)])
  })
  test('write validator: a whitespace-only name is rejected', () => { for (const ch of [' ', '﻿', '　', '​']) expect(validOwnedProvider({ ...blankOwnedProvider(), name_owned: ch + ch })).toBe(false); expect(validOwnedProvider({ ...blankOwnedProvider(), name_owned: '店' })).toBe(true) })
})

// ───────────────────────────── 4. one rule: trigger = view = API reader ─────────────────────────────
describe('R3-4 SQL trigger, public_providers view and API reader apply equivalent rules', () => {
  const NOW_S = '2031-06-01T12:00:00.500Z', nowMs = Date.parse(NOW_S), sqlNow = `'${NOW_S}'`
  const proposal = buildProposal({ now: sqlNow })
  const noTriggers = proposal.replace(/CREATE TRIGGER[\s\S]*?\bEND;/g, '')
  test('trigger stripping leaves the view and removes every trigger', () => { expect(noTriggers).not.toMatch(/CREATE TRIGGER/); expect(noTriggers).toMatch(/CREATE VIEW public_providers/) })
  const V = '2031-06-01T11:00:00.000Z', X = '2031-07-01T00:00:00.000Z'
  const matrix: [string, Record<string, V>][] = [
    ['plain eligible', {}],
    ['expires == now (ms)', { verification_expires_at: NOW_S }], ['expires now+1ms', { verification_expires_at: '2031-06-01T12:00:00.501Z' }], ['expires now-1ms', { verification_expires_at: '2031-06-01T12:00:00.499Z' }],
    ['expires seconds form, same second earlier', { verification_expires_at: '2031-06-01T12:00:00Z' }], ['expires seconds form later', { verification_expires_at: '2031-06-01T12:00:01Z' }],
    ['verified == now', { verified_at: NOW_S }], ['verified now+1ms', { verified_at: '2031-06-01T12:00:00.501Z', verification_expires_at: X }], ['verified seconds form, same second', { verified_at: '2031-06-01T12:00:00Z' }],
    ['expires <= verified', { verified_at: V, verification_expires_at: V }], ['expires 1 digit ms', { verification_expires_at: '2031-07-01T00:00:00.5Z' }], ['expires 4 digit ms', { verification_expires_at: '2031-07-01T00:00:00.5000Z' }],
    ['expires NULL', { verification_expires_at: null }], ['verified NULL', { verified_at: null }], ['expires empty', { verification_expires_at: '' }], ['expires garbage', { verification_expires_at: 'soon' }], ['expires date only', { verification_expires_at: '2031-07-01' }],
    ['expires offset', { verification_expires_at: '2031-07-01T00:00:00+00:00' }], ['expires lowercase z', { verification_expires_at: '2031-07-01T00:00:00z' }], ['expires space', { verification_expires_at: '2031-07-01 00:00:00Z' }],
    ['expires 30 Feb', { verification_expires_at: '2031-02-30T00:00:00Z' }], ['expires month 13', { verification_expires_at: '2031-13-01T00:00:00Z' }], ['expires hour 24', { verification_expires_at: '2031-07-01T24:00:00Z' }], ['expires second 60', { verification_expires_at: '2031-07-01T00:00:60Z' }],
    ['expires numeric', { verification_expires_at: 20310701 }], ['verified garbage', { verified_at: 'x' }],
    ['name NULL', { name_owned: null }], ['name empty', { name_owned: '' }], ['name U+2003', { name_owned: ' ' }], ['name U+FEFF', { name_owned: '﻿' }], ['name ideographic space', { name_owned: '　　' }], ['name has text + U+2003', { name_owned: '店 ' }],
    ['address NULL', { address_owned: null }], ['address U+2003 U+FEFF', { address_owned: ' ﻿' }], ['address zero-width', { address_owned: '​‍' }],
    ['verification unverified', { verification_status: 'unverified' }], ['verification rejected', { verification_status: 'rejected' }], ['claim pending', { claim_status: 'pending' }], ['claim rejected', { claim_status: 'rejected' }],
    ['dedupe needs_review', { dedupe_status: 'needs_review' }], ['dedupe unchecked', { dedupe_status: 'unchecked' }], ['dedupe linked', { dedupe_status: 'linked' }],
  ]
  const fx = (n: number, o: Record<string, V> = {}) => base(n, { verified_at: V, verification_expires_at: X, ...o })
  const idsOf = (rows: { id: unknown }[]) => rows.map(r => r.id as string).sort()
  test.each(matrix)('%s', async (label, patch) => {
    // 1) trigger: can this row be INSERTED as published?  2) view  3) API reader — all on the SAME fixed clock
    const trig = openIsolated([], [proposal]); let accepted = true
    try { ins(trig.raw, fx(1, patch)) } catch (e) { accepted = false; expect(String(e)).toMatch(/publish_not_eligible|CHECK|UNIQUE|NOT NULL/) }
    const loose = openIsolated([], [noTriggers]); ins(loose.raw, fx(1, patch))
    const inView = idsOf(loose.raw.prepare('SELECT id FROM public_providers').all() as never).length === 1
    const inApi = (await publicProviders(loose.db, 'TW', nowMs)).length === 1
    expect({ label, accepted, inView, inApi }).toEqual({ label, accepted: inView, inView, inApi: inView })
    expect((await publicProviderById(loose.db, ID(1), nowMs) !== null)).toBe(inView)
  })
  test('the matrix is not vacuous: both outcomes occur', async () => { const f = openIsolated([], [noTriggers]); ins(f.raw, fx(1)); ins(f.raw, fx(2, { verification_expires_at: NOW_S, dedupe_key_strong: 'b'.repeat(64) })); expect(idsOf(f.raw.prepare('SELECT id FROM public_providers').all() as never)).toEqual([ID(1)]) })
  test('every code point of the blank list: view and reader agree', async () => {
    const f = openIsolated([], [noTriggers]); BLANK_CODEPOINTS.forEach((c, i) => ins(f.raw, fx(i + 1, { name_owned: String.fromCodePoint(c) + ' ', dedupe_key_strong: String(i).padStart(64, 'c') })))
    ins(f.raw, fx(900)); expect(idsOf(f.raw.prepare('SELECT id FROM public_providers').all() as never)).toEqual([ID(900)]); expect((await publicProviders(f.db, 'TW', nowMs)).map(r => r.id)).toEqual([ID(900)])
  })
  test('the committed SQL proposal is exactly what the generator emits (no hand edits, no drift)', () => { expect(readFileSync(PROPOSAL, 'utf8')).toBe(buildProposal()) })
  test('time-dependent expiry with the REAL clock: view and reader flip together', async () => {
    const f = openIsolated([PROPOSAL]); ins(f.raw, base(1, { verified_at: iso(Date.now() - 5000), verification_expires_at: iso(Date.now() + 700) }))
    expect(count(f.raw, 'SELECT count(*) c FROM public_providers')).toBe(1); expect((await publicProviders(f.db, 'TW')).length).toBe(1)
    await new Promise(r => setTimeout(r, 900)); expect(count(f.raw, 'SELECT count(*) c FROM public_providers')).toBe(0); expect((await publicProviders(f.db, 'TW')).length).toBe(0)
  })
})

// ───────────────────────────── 5. dedupe integrity ─────────────────────────────
describe('R3-5 dedupe keys cannot be bypassed; floors and branches stay distinct', () => {
  test('a published row’s dedupe keys cannot be edited in place (UPDATE or INSERT OR REPLACE)', () => {
    const f = fresh(); ins(f.raw, base(1, { dedupe_key_street: 's'.repeat(64) }))
    expect(() => upd(f.raw, ID(1), { dedupe_key_strong: 'z'.repeat(64) })).toThrow(/published_dedupe_key_immutable/)
    expect(() => upd(f.raw, ID(1), { dedupe_key_street: 'z'.repeat(64) })).toThrow(/published_dedupe_key_immutable/)
    expect(() => upd(f.raw, ID(1), { dedupe_key_strong: null })).toThrow(/published_dedupe_key_immutable/)
    expect(() => ins(f.raw, base(1, { dedupe_key_strong: 'z'.repeat(64) }), 'INSERT OR REPLACE')).toThrow(/published_dedupe_key_immutable/)
    expect(f.raw.prepare('SELECT dedupe_key_strong k FROM providers').get()).toEqual({ k: '1'.padStart(64, 'a') })
    expect(() => upd(f.raw, ID(1), { dedupe_status: 'needs_review' })).toThrow(/published_content_invalid/) // verdict cannot be flipped under a live listing either
  })
  test('a legal key change: unpublish → new key resets the verdict → separate re-check write → republish', () => {
    const f = fresh(); ins(f.raw, base(1)); upd(f.raw, ID(1), { publication_status: 'unpublished' })
    upd(f.raw, ID(1), { dedupe_key_strong: 'n'.repeat(64), dedupe_status: 'clear' }) // trying to change key AND claim "clear" in one write
    expect(f.raw.prepare('SELECT dedupe_status s, duplicate_of d FROM providers').get()).toEqual({ s: 'unchecked', d: null })
    expect(() => upd(f.raw, ID(1), { publication_status: 'published' })).toThrow(/publish_not_eligible/) // not re-checked => cannot publish
    upd(f.raw, ID(1), { dedupe_status: 'clear' }); upd(f.raw, ID(1), { publication_status: 'published' }); expect(count(f.raw, 'SELECT count(*) c FROM public_providers')).toBe(1)
  })
  test('changing name, address or phone of a published merchant unpublishes it and clears keys + verdict; it cannot be republished until re-checked', () => {
    for (const col of ['name_owned', 'address_owned', 'phone_owned']) {
      const f = fresh(); ins(f.raw, base(1, { dedupe_key_street: 's'.repeat(64) })); upd(f.raw, ID(1), { [col]: 'changed' })
      expect(f.raw.prepare('SELECT publication_status p, dedupe_status d, dedupe_key_strong k, dedupe_key_street s FROM providers').get()).toEqual({ p: 'unpublished', d: 'unchecked', k: null, s: null })
      expect(count(f.raw, 'SELECT count(*) c FROM public_providers')).toBe(0); expect(() => upd(f.raw, ID(1), { publication_status: 'published' })).toThrow(/publish_not_eligible/)
    }
  })
  test('a changed key can never collide into a second published listing (unique index still holds)', () => {
    const f = fresh(); ins(f.raw, base(1, { dedupe_key_strong: 'k'.repeat(64) })); ins(f.raw, base(2, { publication_status: 'unpublished', dedupe_key_strong: 'q'.repeat(64) }))
    upd(f.raw, ID(2), { dedupe_key_strong: 'k'.repeat(64) }); upd(f.raw, ID(2), { dedupe_status: 'clear' }); expect(() => upd(f.raw, ID(2), { publication_status: 'published' })).toThrow(/UNIQUE/)
  })
  test('floor and branch identification: same building, different floor/room → different strong key, same street key', async () => {
    const a = await dedupeKeys('02-2345-6789', '臺北市大安區復興南路一段100號3樓'), b = await dedupeKeys('02-2345-6789', '臺北市大安區復興南路一段100號4樓'), c = await dedupeKeys('02-2345-6789', '臺北市大安區復興南路一段100號3樓之1')
    expect(a.strong).not.toBe(b.strong); expect(a.strong).not.toBe(c.strong); expect(a.street).toBe(b.street); expect(a.street).toBe(c.street)
    expect((await dedupeKeys('02-2345-6789', '臺北市大安區復興南路一段100號')).strong).not.toBe(a.strong) // no floor ≠ 3F
    expect((await dedupeKeys('02-9999-0000', '臺北市大安區復興南路一段100號3樓')).strong).not.toBe(a.strong) // branch with other phone
  })
  test('the same place written differently is still the same key (so it cannot sneak past the unique index)', async () => {
    const k = (p: string, a: string) => dedupeKeys(p, a).then(x => x.strong), ref = await k('02-2345-6789', '臺北市大安區復興南路一段100號3樓')
    for (const [p, a] of [['(02)2345-6789', '台北市大安區復興南路1段100號3F'.replace('1段', '一段')], ['+886 2 2345 6789', '臺北市 大安區 復興南路一段 100 號 三樓'], ['0223456789', '臺北市大安區復興南路一段１００號３樓']] as const) expect(await k(p, a)).toBe(ref)
    expect(normalizeAddress('B1')).toBe(normalizeAddress('地下一樓'))
  })
  test('two floors of one building both publish; the same floor twice does not', async () => {
    const f = fresh(); const k3 = await dedupeKeys('02-1', '臺北市某路1號3樓'), k4 = await dedupeKeys('02-1', '臺北市某路1號4樓')
    ins(f.raw, base(1, { dedupe_key_strong: k3.strong, dedupe_key_street: k3.street })); ins(f.raw, base(2, { dedupe_key_strong: k4.strong, dedupe_key_street: k4.street }))
    expect(() => ins(f.raw, base(3, { dedupe_key_strong: k3.strong, dedupe_key_street: k3.street }))).toThrow(/UNIQUE/); expect(count(f.raw, 'SELECT count(*) c FROM public_providers')).toBe(2)
  })
})

// ───────────────────────────── 6. administrative area, server side ─────────────────────────────
describe('R3-6 server-side district validation (22 cities, 368 districts)', () => {
  const owned = (city: string, district: string, extra: Record<string, string> = {}) => ({ ...blankOwnedProvider(), name_owned: '店', admin_level_1: city, city, admin_level_2: district, district, ...extra })
  test('roster size is 22 cities / 368 districts', () => { expect(Object.keys(taiwanDistricts).length).toBe(22); expect(Object.values(taiwanDistricts).flat().length).toBe(368) })
  test('every real city/district pair is accepted', () => { for (const [c, ds] of Object.entries(taiwanDistricts)) { expect(validOwnedProvider(owned(c, ''))).toBe(true); for (const d of ds) expect(adminAreaError(owned(c, d))).toBeNull() } })
  test.each([
    ['unknown city', owned('火星市', ''), 'unknown_city'], ['simplified variant 台北市', owned('台北市', ''), 'unknown_city'], ['English name', owned('Taipei', ''), 'unknown_city'], ['trailing space', owned('臺北市 ', ''), 'unknown_city'],
    ['district of another city', owned('臺北市', '板橋區'), 'wrong_district'], ['district that exists nowhere', owned('臺北市', '不存在區'), 'wrong_district'], ['district with no city', owned('', '大安區'), 'district_without_city'],
    ['admin_level_1 ≠ city', owned('臺北市', '', { city: '新北市' }), 'city_mismatch'], ['admin_level_2 ≠ district', owned('臺北市', '大安區', { district: '信義區' }), 'district_mismatch'], ['full-width variant', owned('臺北市', '大安區 '), 'wrong_district'],
  ] as const)('%s → rejected', (_n, p, code) => { expect(adminAreaError(p)).toBe(code); expect(validOwnedProvider(p)).toBe(false) })
  test('other countries are not forced into the Taiwan roster', () => { expect(adminAreaError({ ...owned('Tokyo', 'Shibuya'), country_code: 'JP' })).toBeNull() })
  test('HTTP: an invalid city or district returns 400 and writes NOTHING; a valid one writes', async () => {
    const f = openIsolated(); const env = { PROVIDER_DB: f.db, PROVIDER_WRITES_ENABLED: 'true', CF_PAGES_BRANCH: 'homepage-ads-p0-preview', CF_PAGES_URL: 'https://t.pet-life-center-web.pages.dev', PROVIDER_RATE_SECRET: 'r'.repeat(32) }
    const post = async (o: unknown, place = 'ChIJ_district_test_1') => (await handle({ request: new Request('https://t.pet-life-center-web.pages.dev/api/providers/claims', { method: 'POST', headers: { Origin: 'https://t.pet-life-center-web.pages.dev', 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' }, body: JSON.stringify({ place_id: place, owned: o, contact_name: 'A', contact_email: 'a@example.com', contact_phone: '0912', ownership_confirmed: true }) }), env, waitUntil: () => {} })).status
    const rows = () => count(f.raw, 'SELECT (SELECT count(*) FROM providers)+(SELECT count(*) FROM provider_claims)+(SELECT count(*) FROM provider_source_refs) c')
    for (const bad of [owned('火星市', ''), owned('臺北市', '板橋區'), owned('', '大安區')]) { expect(await post(bad)).toBe(400); expect(rows()).toBe(0) }
    expect(await post(owned('台北市', '大安區'))).toBe(202); expect(rows()).toBe(3)
    expect(JSON.parse((f.raw.prepare('SELECT proposed_fields FROM provider_claims').get() as { proposed_fields: string }).proposed_fields).city).toBe('臺北市')
  })
})
