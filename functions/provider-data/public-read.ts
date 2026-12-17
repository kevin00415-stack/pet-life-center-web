import type { Database } from './database'
import { COORD_SOURCES, TAIWAN, isBlankText, publicConditions, strictUtc } from './eligibility-sql.mjs'
/**
 * THE single public-eligibility rule for self-registered merchants (search, detail, map, place lookup all go through here).
 * Fail-closed: if the publication mechanism is absent (migration not applied) NOTHING is public. `verification_status<>'rejected'`
 * is never an eligibility test. Mirrors the SQL view `public_providers` in docs/proposals/0003_provider_publication.proposed.sql.
 */
export const PUBLIC_COLUMNS = ['id','country_code','admin_level_1','admin_level_2','city','district','postal_code','timezone','locale','category','name_owned','phone_owned','address_owned','website_owned','is_24h','emergency_status','emergency_available','emergency_rule','opening_hours_owned','temporary_closed','verified_at','verification_expires_at','verification_status','version','updated_at'] as const
/** Internal/never-public columns (contact, evidence, tokens, internal dedupe/event data live elsewhere or are excluded here). */
export const NEVER_PUBLIC = ['contact_name','contact_email','contact_phone','owner_token_hash','token_expires_at','evidence','before_json','after_json','event_id','dedupe_key_strong','dedupe_key_street','duplicate_of','claim_status','proposed_fields','reviewer_id'] as const
export { strictUtc, isBlankText }
const blank = isBlankText
export async function publicationAvailable(db: Database): Promise<boolean> {
  try {
    const have = (await db.prepare("SELECT name FROM pragma_table_info('providers') WHERE name IN ('publication_status','coordinate_source','coordinate_confirmed_at','dedupe_status','duplicate_of','latitude','longitude')").all<{ name: string }>()).results.map(r => r.name)
    return ['publication_status','coordinate_source','coordinate_confirmed_at','dedupe_status','duplicate_of'].every(n => have.includes(n))
  } catch { return false }
}
/** SQL predicate (alias-qualified). Parameters: [nowIso, nowIso]. Built from the same fragments as the SQL view and triggers. */
export const publicWhere = (a = 'p') => publicConditions(a, '?')
/** Row-level re-check in code (defence in depth; also normalises coordinates: only a sourced, paired, in-Taiwan point is exposed). */
export function publicRow(row: Record<string, unknown>, nowMs = Date.now()): Record<string, unknown> | null {
  const from = strictUtc(row.verified_at), to = strictUtc(row.verification_expires_at)
  if (from === null || to === null || from > nowMs || to <= nowMs || to <= from) return null
  if (blank(row.name_owned) || blank(row.address_owned)) return null
  const out: Record<string, unknown> = {}
  for (const k of PUBLIC_COLUMNS) out[k] = row[k] ?? null
  const lat = row.latitude, lng = row.longitude, ok = typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= TAIWAN.latMin && lat <= TAIWAN.latMax && lng >= TAIWAN.lngMin && lng <= TAIWAN.lngMax && COORD_SOURCES.includes(String(row.coordinate_source)) && strictUtc(row.coordinate_confirmed_at) !== null && strictUtc(row.coordinate_confirmed_at)! <= nowMs
  out.latitude = ok ? lat : null; out.longitude = ok ? lng : null; out.coordinate_source = ok ? row.coordinate_source : null
  return out
}
const SELECT = `SELECT ${PUBLIC_COLUMNS.map(c => 'p.' + c).join(',')},p.latitude,p.longitude,p.coordinate_source,p.coordinate_confirmed_at FROM providers p`
export async function publicProviderById(db: Database, id: string, nowMs = Date.now()) {
  if (!(await publicationAvailable(db))) return null
  const t = new Date(nowMs).toISOString(), row = await db.prepare(`${SELECT} WHERE p.id=? AND ${publicWhere()}`).bind(id, t, t).first<Record<string, unknown>>()
  return row ? publicRow(row, nowMs) : null
}
export async function publicProviderByPlace(db: Database, placeId: string, nowMs = Date.now()) {
  if (!(await publicationAvailable(db))) return null
  const t = new Date(nowMs).toISOString(), row = await db.prepare(`${SELECT} JOIN provider_source_refs s ON s.provider_id=p.id WHERE s.source='google_place_id' AND s.source_id=? AND ${publicWhere()}`).bind(placeId, t, t).first<Record<string, unknown>>()
  return row ? publicRow(row, nowMs) : null
}
export async function publicProviders(db: Database, country: string, nowMs = Date.now()) {
  if (!(await publicationAvailable(db))) return []
  const t = new Date(nowMs).toISOString(), rows = (await db.prepare(`${SELECT} WHERE p.country_code=? AND ${publicWhere()} ORDER BY p.updated_at DESC,p.id LIMIT 100`).bind(country, t, t).all<Record<string, unknown>>()).results
  return rows.map(r => publicRow(r, nowMs)).filter((r): r is Record<string, unknown> => r !== null)
}
/** Medical overlay: ONLY fully published providers (same rule as search/detail), looked up by Google place ids. Fail-closed. */
export type OverlayRow = Record<string, unknown> & { source_id: string; is_24h: number | null; emergency_available: number | null; emergency_status: string | null; temporary_closed: number | null; verified_at: string; verification_expires_at: string; verification_status: string }
export async function publicOverlayByPlaceIds(db: Database, placeIds: string[], nowMs = Date.now()): Promise<OverlayRow[]> {
  if (!placeIds.length || !(await publicationAvailable(db))) return []
  const t = new Date(nowMs).toISOString()
  const rows = (await db.prepare(`SELECT s.source_id,p.name_owned,p.address_owned,p.is_24h,p.emergency_available,p.emergency_status,p.temporary_closed,p.verified_at,p.verification_expires_at,p.verification_status FROM providers p JOIN provider_source_refs s ON s.provider_id=p.id WHERE s.source='google_place_id' AND s.source_id IN (${placeIds.map(() => '?').join(',')}) AND ${publicWhere()}`).bind(...placeIds, t, t).all<OverlayRow>()).results
  return rows.filter(r => publicRow(r, nowMs) !== null)
}
/** Owner-token check shared by every endpoint that accepts a merchant token: strict time parse, exact-millisecond comparison. */
export async function validClaimToken(db: Database, providerId: string, tokenHash: string, nowMs = Date.now()): Promise<{ id: string } | null> {
  const row = await db.prepare("SELECT id,token_expires_at FROM provider_claims WHERE provider_id=? AND status='verified' AND owner_token_hash=?").bind(providerId, tokenHash).first<{ id: string; token_expires_at: unknown }>()
  if (!row) return null
  const exp = strictUtc(row.token_expires_at)
  return exp !== null && exp > nowMs ? { id: row.id } : null
}
