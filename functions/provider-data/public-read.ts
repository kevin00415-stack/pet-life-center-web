import type { Database } from './database'
/**
 * THE single public-eligibility rule for self-registered merchants (search, detail, map, place lookup all go through here).
 * Fail-closed: if the publication mechanism is absent (migration not applied) NOTHING is public. `verification_status<>'rejected'`
 * is never an eligibility test. Mirrors the SQL view `public_providers` in docs/proposals/0003_provider_publication.proposed.sql.
 */
export const PUBLIC_COLUMNS = ['id','country_code','admin_level_1','admin_level_2','city','district','postal_code','timezone','locale','category','name_owned','phone_owned','address_owned','website_owned','is_24h','emergency_status','emergency_available','emergency_rule','opening_hours_owned','temporary_closed','verified_at','verification_expires_at','verification_status','version','updated_at'] as const
/** Internal/never-public columns (contact, evidence, tokens, internal dedupe/event data live elsewhere or are excluded here). */
export const NEVER_PUBLIC = ['contact_name','contact_email','contact_phone','owner_token_hash','token_expires_at','evidence','before_json','after_json','event_id','dedupe_key_strong','dedupe_key_street','duplicate_of','claim_status','proposed_fields','reviewer_id'] as const
const STRICT_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/
export function strictUtc(value: unknown): number | null {
  if (typeof value !== 'string' || !STRICT_UTC.test(value)) return null
  const t = Date.parse(value); return Number.isFinite(t) && new Date(t).toISOString().slice(0, 19) === value.slice(0, 19) ? t : null
}
const blank = (v: unknown) => typeof v !== 'string' || v.replace(/[\s 　]/g, '').length === 0
const G1 = "'[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z'", G2 = "'[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z'"
const ts = (x: string) => `((${x} GLOB ${G1} OR ${x} GLOB ${G2}) AND julianday(${x}) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',${x})=substr(${x},1,19))`
export async function publicationAvailable(db: Database): Promise<boolean> {
  try {
    const have = (await db.prepare("SELECT name FROM pragma_table_info('providers') WHERE name IN ('publication_status','coordinate_source','coordinate_confirmed_at','dedupe_status','duplicate_of','latitude','longitude')").all<{ name: string }>()).results.map(r => r.name)
    return ['publication_status','coordinate_source','coordinate_confirmed_at','dedupe_status','duplicate_of'].every(n => have.includes(n))
  } catch { return false }
}
/** SQL predicate (alias-qualified). Parameters: [nowIso, nowIso]. */
export const publicWhere = (a = 'p') => `${a}.publication_status='published' AND ${a}.verification_status='verified' AND ${a}.claim_status='verified'
 AND ${a}.dedupe_status IN ('clear','linked') AND ${a}.duplicate_of IS NULL
 AND length(trim(${a}.name_owned,' '||char(9,10,11,12,13,160,12288)))>0 AND length(trim(${a}.address_owned,' '||char(9,10,11,12,13,160,12288)))>0
 AND ${ts(a + '.verified_at')} AND ${ts(a + '.verification_expires_at')} AND ${a}.verified_at<=? AND ${a}.verification_expires_at>? AND ${a}.verification_expires_at>${a}.verified_at`
/** Row-level re-check in code (defence in depth; also normalises coordinates: only a sourced, paired, in-Taiwan point is exposed). */
export function publicRow(row: Record<string, unknown>, nowMs = Date.now()): Record<string, unknown> | null {
  const from = strictUtc(row.verified_at), to = strictUtc(row.verification_expires_at)
  if (from === null || to === null || from > nowMs || to <= nowMs || to <= from) return null
  if (blank(row.name_owned) || blank(row.address_owned)) return null
  const out: Record<string, unknown> = {}
  for (const k of PUBLIC_COLUMNS) out[k] = row[k] ?? null
  const lat = row.latitude, lng = row.longitude, ok = typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= 21.5 && lat <= 26.6 && lng >= 118 && lng <= 123 && ['government','merchant-confirmed','approved-geocoder'].includes(String(row.coordinate_source)) && strictUtc(row.coordinate_confirmed_at) !== null && strictUtc(row.coordinate_confirmed_at)! <= nowMs
  out.latitude = ok ? lat : null; out.longitude = ok ? lng : null; out.coordinate_source = ok ? row.coordinate_source : null
  return out
}
const SELECT = `SELECT ${PUBLIC_COLUMNS.map(c => 'p.' + c).join(',')},p.latitude,p.longitude,p.coordinate_source,p.coordinate_confirmed_at FROM providers p`
export async function publicProviderById(db: Database, id: string) {
  if (!(await publicationAvailable(db))) return null
  const t = new Date().toISOString(), row = await db.prepare(`${SELECT} WHERE p.id=? AND ${publicWhere()}`).bind(id, t, t).first<Record<string, unknown>>()
  return row ? publicRow(row) : null
}
export async function publicProviderByPlace(db: Database, placeId: string) {
  if (!(await publicationAvailable(db))) return null
  const t = new Date().toISOString(), row = await db.prepare(`${SELECT} JOIN provider_source_refs s ON s.provider_id=p.id WHERE s.source='google_place_id' AND s.source_id=? AND ${publicWhere()}`).bind(placeId, t, t).first<Record<string, unknown>>()
  return row ? publicRow(row) : null
}
export async function publicProviders(db: Database, country: string) {
  if (!(await publicationAvailable(db))) return []
  const t = new Date().toISOString(), rows = (await db.prepare(`${SELECT} WHERE p.country_code=? AND ${publicWhere()} ORDER BY p.updated_at DESC,p.id LIMIT 100`).bind(country, t, t).all<Record<string, unknown>>()).results
  return rows.map(r => publicRow(r)).filter((r): r is Record<string, unknown> => r !== null)
}
