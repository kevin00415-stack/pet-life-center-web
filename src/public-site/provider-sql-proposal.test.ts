import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { openIsolated } from './sqlite-d1-test-helper'
import { publicProviders } from '../../functions/provider-data/public-read'

// Runs the PROPOSED migration + rollback on an isolated in-memory SQLite. Never touches Cloudflare D1.
const PROPOSAL = 'docs/proposals/0003_provider_publication.proposed.sql', ROLLBACK = 'docs/proposals/0003_provider_publication.rollback.sql'
const iso = (ms: number) => new Date(ms).toISOString(), NOW = Date.now()
const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
type V = string | number | null
const base = (n: number, o: Record<string, V> = {}): Record<string, V> => ({ id: ID(n), country_code: 'TW', timezone: 'Asia/Taipei', locale: 'zh-TW', category: 'hospital', name_owned: '店' + n, phone_owned: '02-0000-000' + n, address_owned: '臺北市測試路' + n + '號',
  claim_status: 'verified', verification_status: 'verified', verified_at: iso(NOW - 60_000), verification_expires_at: iso(NOW + 86_400_000), created_at: iso(NOW), updated_at: iso(NOW),
  publication_status: 'published', dedupe_status: 'clear', dedupe_key_strong: String(n).padStart(64, 'a'), ...o })
const fresh = () => openIsolated([PROPOSAL])
const ins = (raw: ReturnType<typeof fresh>['raw'], o: Record<string, V>, verb = 'INSERT') => { const k = Object.keys(o); raw.prepare(`${verb} INTO providers (${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`).run(...(Object.values(o) as never[])) }
const bad = (o: Record<string, V>, verb = 'INSERT') => () => ins(fresh().raw, base(1, o), verb)
const good = { latitude: 25.03, longitude: 121.56, coordinate_source: 'merchant-confirmed', coordinate_confirmed_at: iso(NOW - 1000) }

describe('SQL proposal v2 — INSERT / INSERT OR REPLACE cannot publish an ineligible row', () => {
  test('eligible published row is accepted (with and without coordinates)', () => { const f = fresh(); ins(f.raw, base(1)); ins(f.raw, base(2, good)); expect(f.raw.prepare('SELECT count(*) c FROM public_providers').get()).toEqual({ c: 2 }) })
  const blanks: [string, string | null][] = [['space', '   '], ['tab/newline', '\t\n'], ['ideographic space', '　　'], ['nbsp', ' '], ['empty', ''], ['null', null]]
  test.each(blanks)('blank name (%s) rejected', (_n, v) => { expect(bad({ name_owned: v })).toThrow(/publish_not_eligible/); expect(bad({ name_owned: v }, 'INSERT OR REPLACE')).toThrow(/publish_not_eligible/) })
  test.each(blanks)('blank address (%s) rejected', (_n, v) => { expect(bad({ address_owned: v })).toThrow(/publish_not_eligible/) })
  const states: [string, Record<string, V>][] = [['unverified', { verification_status: 'unverified' }], ['rejected', { verification_status: 'rejected' }], ['claim pending', { claim_status: 'pending' }], ['claim rejected', { claim_status: 'rejected' }], ['dedupe unchecked', { dedupe_status: 'unchecked' }], ['dedupe needs_review', { dedupe_status: 'needs_review' }], ['no strong key', { dedupe_key_strong: null }], ['short key', { dedupe_key_strong: 'abc' }]]
  test.each(states)('%s cannot be inserted as published (INSERT and REPLACE)', (_n, patch) => { expect(bad(patch)).toThrow(/publish_not_eligible/); expect(bad(patch, 'INSERT OR REPLACE')).toThrow(/publish_not_eligible/) })
  test('non-published states are insertable without eligibility (they are not public)', () => { const f = fresh(); for (const [i, s] of ['unpublished', 'withdrawn', 'suspended'].entries()) ins(f.raw, base(i + 1, { publication_status: s, verification_status: 'unverified' })); expect(f.raw.prepare('SELECT count(*) c FROM public_providers').get()).toEqual({ c: 0 }) })
  test('identical REPLACE works; changed or invalid published identity is blocked and keeps the old row', () => {
    const f = fresh(); ins(f.raw, base(1)); ins(f.raw, base(1), 'INSERT OR REPLACE')
    expect(() => ins(f.raw, base(1, { name_owned: '新名' }), 'INSERT OR REPLACE')).toThrow()
    expect(() => ins(f.raw, base(1, { name_owned: '  ' }), 'INSERT OR REPLACE')).toThrow(); expect(f.raw.prepare('SELECT name_owned n FROM providers WHERE id=?').get(ID(1))).toEqual({ n: '店1' })
  })
})

describe('time validity — strict UTC format, real dates, ordering', () => {
  const t: [string, Record<string, V>][] = [
    ['expires date-only', { verification_expires_at: '2099-01-01' }], ['expires with +08:00', { verification_expires_at: '2099-01-01T00:00:00+08:00' }], ['expires with space', { verification_expires_at: '2099-01-01 00:00:00' }],
    ['expires month 13', { verification_expires_at: '2099-13-01T00:00:00Z' }], ['expires 30 Feb', { verification_expires_at: '2099-02-30T00:00:00Z' }], ['expires lowercase z', { verification_expires_at: '2099-01-01T00:00:00z' }],
    ['expires null', { verification_expires_at: null }], ['expires past', { verification_expires_at: iso(NOW - 1000) }], ['expires before verified', { verification_expires_at: iso(NOW - 120_000) }],
    ['verified in future', { verified_at: iso(NOW + 60_000) }], ['verified null', { verified_at: null }], ['verified with offset', { verified_at: '2020-01-01T00:00:00+00:00' }],
  ]
  test.each(t)('%s → publish refused', (_n, patch) => { expect(bad(patch)).toThrow(/publish_not_eligible/) })
  test('both accepted forms: seconds and milliseconds', () => { const f = fresh(); ins(f.raw, base(1, { verified_at: '2020-01-01T00:00:00Z', verification_expires_at: '2099-01-01T00:00:00Z' })); ins(f.raw, base(2, { verified_at: '2020-01-01T00:00:00.000Z', verification_expires_at: '2099-01-01T00:00:00.999Z' })) })
  test('the view hides a row once it expires (no write needed)', async () => {
    const f = fresh(); ins(f.raw, base(1, { verified_at: iso(Date.now() - 2000), verification_expires_at: iso(Date.now() + 1200) }))
    expect(f.raw.prepare('SELECT count(*) c FROM public_providers').get()).toEqual({ c: 1 }); await new Promise(r => setTimeout(r, 1500))
    expect(f.raw.prepare('SELECT count(*) c FROM public_providers').get()).toEqual({ c: 0 })
  })
})

describe('coordinates — paired, sourced, valid confirmation time, inside Taiwan', () => {
  test.each(['government', 'merchant-confirmed', 'approved-geocoder'])('source %s accepted', s => { const f = fresh(); ins(f.raw, base(1, { ...good, coordinate_source: s })); expect(f.raw.prepare('SELECT latitude l, coordinate_source s FROM public_providers').get()).toEqual({ l: 25.03, s }) })
  const c: [string, Record<string, V>][] = [
    ['latitude only', { latitude: 25, longitude: null, coordinate_source: 'government', coordinate_confirmed_at: iso(NOW - 1) }], ['longitude only', { latitude: null, longitude: 121, coordinate_source: 'government', coordinate_confirmed_at: iso(NOW - 1) }],
    ['coordinates without source', { ...good, coordinate_source: null }], ['source without coordinates', { coordinate_source: 'government', coordinate_confirmed_at: iso(NOW - 1) }],
    ['centroid source', { ...good, coordinate_source: 'district-center' }], ['google source', { ...good, coordinate_source: 'google' }], ['no confirmation time', { ...good, coordinate_confirmed_at: null }],
    ['future confirmation', { ...good, coordinate_confirmed_at: iso(NOW + 60_000) }], ['bad confirmation format', { ...good, coordinate_confirmed_at: '2026-01-01' }], ['confirmation with offset', { ...good, coordinate_confirmed_at: '2026-01-01T00:00:00+08:00' }],
    ['lat out of Taiwan', { ...good, latitude: 35.6 }], ['lng out of Taiwan', { ...good, longitude: 139.7 }], ['0,0', { ...good, latitude: 0, longitude: 0 }],
  ]
  test.each(c)('%s → rejected on INSERT, REPLACE, and as unpublished too', (_n, patch) => {
    const e = /coordinate_invalid|CHECK constraint/; expect(bad(patch)).toThrow(); expect(bad(patch, 'INSERT OR REPLACE')).toThrow(); expect(bad({ ...patch, publication_status: 'unpublished' })).toThrow(e)
  })
  test('UPDATE cannot break coordinates, one column at a time', () => {
    const f = fresh(); ins(f.raw, base(1, good))
    for (const sql of ["UPDATE providers SET coordinate_source=NULL", "UPDATE providers SET latitude=NULL", "UPDATE providers SET longitude=NULL", "UPDATE providers SET coordinate_confirmed_at=NULL", "UPDATE providers SET latitude=35", "UPDATE providers SET coordinate_source='centroid'"]) expect(() => f.raw.exec(sql), sql).toThrow()
    f.raw.exec('UPDATE providers SET latitude=24.1, longitude=120.6'); expect(f.raw.prepare('SELECT latitude l FROM providers').get()).toEqual({ l: 24.1 })
  })
  test('legacy unsourced coordinates may exist but are never exposed and block publishing', () => {
    const f = fresh(); ins(f.raw, base(1, { publication_status: 'unpublished', dedupe_status: 'unchecked', dedupe_key_strong: null }), 'INSERT') // sourced-less, no coords
    f.raw.exec('DROP TRIGGER providers_ins_coordinates'); ins(f.raw, base(2, { publication_status: 'unpublished', latitude: 25, longitude: 121 })) // simulate pre-migration row
    expect(() => f.raw.prepare("UPDATE providers SET publication_status='published' WHERE id=?").run(ID(2))).toThrow(/publish_not_eligible/)
    expect(f.raw.prepare('SELECT count(*) c FROM public_providers').get()).toEqual({ c: 0 })
  })
})

describe('UPDATE paths', () => {
  const mk = () => { const f = fresh(); ins(f.raw, base(1, { publication_status: 'unpublished' })); return f }
  test('transition to published checks every condition', () => {
    for (const set of ["name_owned='  '", "address_owned=''", "verification_status='unverified'", "claim_status='pending'", "dedupe_status='needs_review'", "dedupe_key_strong=NULL", "verification_expires_at='2000-01-01T00:00:00Z'", "verified_at='2999-01-01T00:00:00Z'"]) {
      const f = mk(); expect(() => f.raw.exec(`UPDATE providers SET ${set}, publication_status='published'`), set).toThrow(/publish_not_eligible/)
    }
    const f = mk(); f.raw.exec("UPDATE providers SET publication_status='published'"); expect(f.raw.prepare('SELECT count(*) c FROM public_providers').get()).toEqual({ c: 1 })
  })
  test('a published row cannot be edited into blank content, an unresolved duplicate or a duplicate_of pointing nowhere', () => {
    const f = fresh(); ins(f.raw, base(1)); ins(f.raw, base(2))
    for (const set of ["name_owned=' '", "address_owned=''", "dedupe_status='needs_review'", "dedupe_key_strong=NULL", "duplicate_of='" + ID(2) + "'", "duplicate_of='" + ID(1) + "'", "duplicate_of='" + ID(99) + "'"]) expect(() => f.raw.exec(`UPDATE providers SET ${set} WHERE id='${ID(1)}'`), set).toThrow()
  })
  test('duplicate_of is an INTERNAL provider id only; ids of government records are rejected', () => {
    const f = fresh(); ins(f.raw, base(1, { publication_status: 'unpublished' })); expect(() => f.raw.exec("UPDATE providers SET duplicate_of='GOV-123456'")).toThrow(/duplicate_of_must_be_another_internal_provider/)
    ins(f.raw, base(2, { publication_status: 'unpublished' })); f.raw.exec(`UPDATE providers SET duplicate_of='${ID(2)}' WHERE id='${ID(1)}'`)
    expect(() => ins(f.raw, base(3, { publication_status: 'unpublished', duplicate_of: 'GOV-1' }))).toThrow(/duplicate_of_must/)
  })
  test('losing verification auto-unpublishes (owner edit, expiry change, claim change); republishing needs eligibility again', () => {
    for (const set of ["verification_status='unverified'", "claim_status='pending'", "verified_at=NULL", "verification_expires_at='2000-01-01T00:00:00Z'"]) {
      const f = fresh(); ins(f.raw, base(1)); f.raw.exec(`UPDATE providers SET ${set}`); expect(f.raw.prepare('SELECT publication_status s FROM providers').get(), set).toEqual({ s: 'unpublished' }); expect(f.raw.prepare('SELECT count(*) c FROM public_providers').get()).toEqual({ c: 0 })
    }
    const f = fresh(); ins(f.raw, base(1)); f.raw.exec("UPDATE providers SET verification_status='unverified'")
    expect(() => f.raw.exec("UPDATE providers SET publication_status='published'")).toThrow(/publish_not_eligible/)
    f.raw.exec("UPDATE providers SET verification_status='verified', verified_at='" + iso(NOW - 1000) + "'"); f.raw.exec("UPDATE providers SET publication_status='published'"); expect(f.raw.prepare('SELECT count(*) c FROM public_providers').get()).toEqual({ c: 1 })
  })
})

describe('duplicates — full address including floor is kept; government ids are separate', () => {
  test('two PUBLISHED rows with the same strong key are refused; different floors (different keys) both publish; unpublished duplicates are fine', () => {
    const f = fresh(); ins(f.raw, base(1, { dedupe_key_strong: 'k'.repeat(64) }))
    expect(() => ins(f.raw, base(2, { dedupe_key_strong: 'k'.repeat(64) }))).toThrow(/UNIQUE/)
    ins(f.raw, base(3, { dedupe_key_strong: 'f'.repeat(64) })) // same street, other floor/branch => different strong key
    ins(f.raw, base(4, { dedupe_key_strong: 'k'.repeat(64), publication_status: 'unpublished' }))
    expect(f.raw.prepare('SELECT count(*) c FROM public_providers').get()).toEqual({ c: 2 })
  })
  test('the street-level key is only a review flag: sharing it never blocks or merges', () => {
    const f = fresh(); ins(f.raw, base(1, { dedupe_key_street: 's'.repeat(64) })); ins(f.raw, base(2, { dedupe_key_street: 's'.repeat(64) })); expect(f.raw.prepare('SELECT count(*) c FROM public_providers').get()).toEqual({ c: 2 })
  })
  test('provider_gov_links: separate table, internal FK, unique government id, never a google id, confirmation consistent', () => {
    const f = fresh(); ins(f.raw, base(1)); const ex = (sql: string, ...a: V[]) => f.raw.prepare(sql).run(...(a as never[]))
    ex("INSERT INTO provider_gov_links (id,provider_id,gov_source,gov_source_id,created_at) VALUES ('g1',?,'moa_pet_business','12345',?)", ID(1), iso(NOW))
    expect(() => ex("INSERT INTO provider_gov_links (id,provider_id,gov_source,gov_source_id,created_at) VALUES ('g2',?,'moa_pet_business','12345',?)", ID(1), iso(NOW))).toThrow(/UNIQUE/)
    expect(() => ex("INSERT INTO provider_gov_links (id,provider_id,gov_source,gov_source_id,created_at) VALUES ('g3',?,'google_place_id','x',?)", ID(1), iso(NOW))).toThrow(/CHECK/)
    expect(() => ex("INSERT INTO provider_gov_links (id,provider_id,gov_source,gov_source_id,created_at) VALUES ('g4',?,'moa_pet_business','  ',?)", ID(1), iso(NOW))).toThrow(/CHECK/)
    expect(() => ex("INSERT INTO provider_gov_links (id,provider_id,gov_source,gov_source_id,created_at) VALUES ('g5',?,'moa_pet_business','9',?)", ID(77), iso(NOW))).toThrow(/FOREIGN KEY/)
    expect(() => ex("INSERT INTO provider_gov_links (id,provider_id,gov_source,gov_source_id,link_status,created_at) VALUES ('g6',?,'moa_pet_business','8','confirmed',?)", ID(1), iso(NOW))).toThrow(/CHECK/)
    ex("INSERT INTO provider_gov_links (id,provider_id,gov_source,gov_source_id,link_status,confirmed_by,confirmed_at,created_at) VALUES ('g7',?,'moa_pet_business','7','confirmed','rev-1',?,?)", ID(1), iso(NOW), iso(NOW))
  })
})

describe('one read rule — the view', () => {
  test('view columns exclude contact/evidence/token/dedupe/internal fields', () => {
    const cols = (openIsolated([PROPOSAL]).raw.prepare("SELECT name FROM pragma_table_info('public_providers')").all() as { name: string }[]).map(r => r.name)
    for (const secret of ['claim_status', 'verification_status', 'dedupe_key_strong', 'dedupe_key_street', 'duplicate_of', 'dedupe_status', 'event_id', 'publication_status', 'coordinate_confirmed_at']) expect(cols).not.toContain(secret)
    expect(cols).toEqual(expect.arrayContaining(['id', 'origin', 'name_owned', 'address_owned', 'latitude', 'longitude', 'coordinate_source']))
  })
  test('view and the code reader agree over a mixed matrix', async () => {
    const f = fresh(); ins(f.raw, base(1)); ins(f.raw, base(2, good)); ins(f.raw, base(3, { publication_status: 'withdrawn' })); ins(f.raw, base(4, { publication_status: 'unpublished', verification_status: 'unverified' })); ins(f.raw, base(5, { publication_status: 'suspended' }))
    const view = (f.raw.prepare('SELECT id FROM public_providers').all() as { id: string }[]).map(r => r.id).sort()
    expect((await publicProviders(f.db, 'TW')).map(r => r.id as string).sort()).toEqual(view); expect(view).toEqual([ID(1), ID(2)])
  })
  test('the migration publishes nothing: pre-existing verified rows become unpublished', () => {
    const f = openIsolated(); const pre = base(1); delete (pre as Record<string, V>).publication_status; delete (pre as Record<string, V>).dedupe_status; delete (pre as Record<string, V>).dedupe_key_strong; ins(f.raw, pre)
    f.raw.exec(readFileSync(PROPOSAL, 'utf8')); expect(f.raw.prepare('SELECT publication_status s, dedupe_status d FROM providers').get()).toEqual({ s: 'unpublished', d: 'unchecked' }); expect(f.raw.prepare('SELECT count(*) c FROM public_providers').get()).toEqual({ c: 0 })
  })
})

describe('rollback — safe baseline', () => {
  const schema = (raw: ReturnType<typeof openIsolated>['raw']) => ({ cols: (raw.prepare("SELECT name FROM pragma_table_info('providers')").all() as { name: string }[]).map(r => r.name), objs: (raw.prepare("SELECT type,name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all() as { type: string; name: string }[]).map(r => r.type + ':' + r.name) })
  test('Level 2 restores exactly the 0001 schema and keeps every row', async () => {
    const plain = openIsolated(); const f = openIsolated(); ins(f.raw, (({ publication_status, dedupe_status, dedupe_key_strong, ...r }) => r)(base(1))); f.raw.exec(readFileSync(PROPOSAL, 'utf8'))
    f.raw.exec(readFileSync(ROLLBACK, 'utf8')); expect(schema(f.raw)).toEqual(schema(plain.raw)); expect(f.raw.prepare('SELECT count(*) c FROM providers').get()).toEqual({ c: 1 })
    expect(await publicProviders(f.db, 'TW')).toEqual([]) // after schema rollback the safe-baseline reader exposes NOTHING
  })
  test('Level 1 hides every merchant at once and keeps data', async () => {
    const f = fresh(); ins(f.raw, base(1)); ins(f.raw, base(2, good)); expect((await publicProviders(f.db, 'TW')).length).toBe(2)
    f.raw.exec(readFileSync(ROLLBACK, 'utf8').split('-- LEVEL 2')[0]); expect(await publicProviders(f.db, 'TW')).toEqual([]); expect(f.raw.prepare('SELECT count(*) c FROM providers').get()).toEqual({ c: 2 })
  })
  test('the rollback file forbids redeploying the unsafe reader and names the safe baseline', () => {
    const text = readFileSync(ROLLBACK, 'utf8'); expect(text).toMatch(/SAFE BASELINE/); expect(text).toMatch(/NEVER redeploy/); expect(text).toMatch(/96b1d192/)
    expect(readFileSync(PROPOSAL, 'utf8')).toMatch(/Prerequisite: code >= SAFE BASELINE/)
  })
  test('the proposal never references the ads database or any ad table', () => { expect(readFileSync(PROPOSAL, 'utf8') + readFileSync(ROLLBACK, 'utf8')).not.toMatch(/homepage_ads|SITE_ADS/) })
})
