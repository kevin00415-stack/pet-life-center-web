// SINGLE SOURCE for the public-eligibility rule. The SQL proposal (triggers + public_providers view), the API reader
// (public-read.ts), the medical overlay and the claim-token check are all built from the fragments below, so the three
// can never drift apart. Plain .mjs so the proposal generator (scripts/gen-provider-proposal.mjs) can run under bare Node.

/** Code points treated as "blank": Unicode White_Space plus invisible/default-ignorable characters that render as nothing. */
export const BLANK_CODEPOINTS = [
  0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x20, 0x85, 0xa0, 0xad, 0x034f, 0x061c, 0x115f, 0x1160, 0x1680, 0x180e,
  0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a, 0x200b, 0x200c, 0x200d, 0x200e, 0x200f,
  0x2028, 0x2029, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x202f, 0x205f, 0x2060, 0x2061, 0x2062, 0x2063, 0x2064,
  0x2066, 0x2067, 0x2068, 0x2069, 0x206a, 0x206b, 0x206c, 0x206d, 0x206e, 0x206f, 0x3000, 0x3164, 0xfeff, 0xffa0,
]
const BLANK_SET = new Set(BLANK_CODEPOINTS)
/** true for non-strings, empty strings and strings made only of BLANK_CODEPOINTS. Mirrors nonBlankSql(). */
export function isBlankText(v) {
  if (typeof v !== 'string') return true
  for (const ch of v) if (!BLANK_SET.has(ch.codePointAt(0))) return false
  return true
}
export const nonBlankSql = x => `(typeof(${x})='text' AND length(trim(${x},char(${BLANK_CODEPOINTS.join(',')})))>0)`

// ---- time: strict UTC "YYYY-MM-DDTHH:MM:SSZ" or "...SS.fffZ" (exactly 3 fractional digits), real calendar date ----
const D = '[0-9]'
const G1 = `'${D}${D}${D}${D}-${D}${D}-${D}${D}T${D}${D}:${D}${D}:${D}${D}Z'`
const G2 = `'${D}${D}${D}${D}-${D}${D}-${D}${D}T${D}${D}:${D}${D}:${D}${D}.${D}${D}${D}Z'`
export const STRICT_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/
export function strictUtc(value) {
  if (typeof value !== 'string' || !STRICT_UTC_RE.test(value)) return null
  const t = Date.parse(value)
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 19) === value.slice(0, 19) ? t : null
}
export const timeOkSql = x => `(typeof(${x})='text' AND (${x} GLOB ${G1} OR ${x} GLOB ${G2}) AND substr(${x},12,2) BETWEEN '00' AND '23' AND substr(${x},15,2) BETWEEN '00' AND '59' AND substr(${x},18,2) BETWEEN '00' AND '59' AND julianday(${x}) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',${x})=substr(${x},1,19))`
/** Both accepted forms normalised to ".fffZ" so plain string comparison is an exact millisecond comparison. Only valid after timeOkSql. */
export const timeNormSql = x => `(substr(${x},1,19)||'.'||CASE WHEN length(${x})=20 THEN '000' ELSE substr(${x},21,3) END||'Z')`
export const NOW_SQL = "strftime('%Y-%m-%dT%H:%M:%fZ','now')"

// ---- coordinates: all-null, or a complete sourced + confirmed point inside Taiwan ----
export const COORD_SOURCES = ['government', 'merchant-confirmed', 'approved-geocoder']
export const TAIWAN = { latMin: 21.5, latMax: 26.6, lngMin: 118, lngMax: 123 }
export const coordsNullSql = p => `(${p}.latitude IS NULL AND ${p}.longitude IS NULL AND ${p}.coordinate_source IS NULL AND ${p}.coordinate_confirmed_at IS NULL)`
export const coordsFullSql = (p, now) => `(${p}.latitude IS NOT NULL AND ${p}.longitude IS NOT NULL AND typeof(${p}.latitude) IN ('real','integer') AND typeof(${p}.longitude) IN ('real','integer')
      AND ${p}.latitude BETWEEN ${TAIWAN.latMin} AND ${TAIWAN.latMax} AND ${p}.longitude BETWEEN ${TAIWAN.lngMin}.0 AND ${TAIWAN.lngMax}.0
      AND ${p}.coordinate_source IN (${COORD_SOURCES.map(s => `'${s}'`).join(',')})
      AND ${timeOkSql(p + '.coordinate_confirmed_at')} AND ${timeNormSql(p + '.coordinate_confirmed_at')}<=${now})`
export const coordsOkSql = (p, now) => `(${coordsNullSql(p)} OR ${coordsFullSql(p, now)})`

// ---- the public rule ----
/** Eligibility that decides whether a row is shown anywhere (view, API reader, overlay). `now` is a SQL expression or '?'. */
export const publicConditions = (p, now) => `${p}.publication_status='published' AND ${p}.verification_status='verified' AND ${p}.claim_status='verified'
 AND ${p}.dedupe_status IN ('clear','linked') AND ${p}.duplicate_of IS NULL
 AND ${nonBlankSql(p + '.name_owned')} AND ${nonBlankSql(p + '.address_owned')}
 AND ${timeOkSql(p + '.verified_at')} AND ${timeOkSql(p + '.verification_expires_at')}
 AND ${timeNormSql(p + '.verified_at')}<=${now} AND ${timeNormSql(p + '.verification_expires_at')}>${now} AND ${timeNormSql(p + '.verification_expires_at')}>${timeNormSql(p + '.verified_at')}`
/** Same, minus the publication_status test: what a row must satisfy to be allowed to BECOME published (p is NEW). */
export const publishGate = (p, now) => `(${p}.verification_status='verified' AND ${p}.claim_status='verified' AND ${p}.dedupe_status IN ('clear','linked') AND ${p}.duplicate_of IS NULL
  AND ${p}.dedupe_key_strong IS NOT NULL AND length(${p}.dedupe_key_strong)=64
  AND ${nonBlankSql(p + '.name_owned')} AND ${nonBlankSql(p + '.address_owned')}
  AND ${timeOkSql(p + '.verified_at')} AND ${timeOkSql(p + '.verification_expires_at')}
  AND ${timeNormSql(p + '.verified_at')}<=${now} AND ${timeNormSql(p + '.verification_expires_at')}>${now} AND ${timeNormSql(p + '.verification_expires_at')}>${timeNormSql(p + '.verified_at')}
  AND ${coordsOkSql(p, now)})`
