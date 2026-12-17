// V1.3.4 government snapshot contract (pure; no Node-only APIs so Workers, Node and the build step share it).
// Architecture (Codex-approved handoff, fixed baseline 5f3083a): an off-site sync downloads the two MOA registries,
// validates them with the existing parser, and produces a complete snapshot. The website only ever READS a validated,
// already-deployed snapshot; visitors can never trigger a government download.
import { governmentLicense, governmentSources, regions } from '../../../src/public-site/search-contract'
import type { SearchRecord } from '../../../src/public-site/search-contract'

export const SNAPSHOT_SCHEMA_VERSION = 1
export const SNAPSHOT_CATEGORIES = ['hospital', 'pet-boarding'] as const
export type SnapshotCategory = (typeof SNAPSHOT_CATEGORIES)[number]
export const isSnapshotCategory = (value: unknown): value is SnapshotCategory => typeof value === 'string' && (SNAPSHOT_CATEGORIES as readonly string[]).includes(value)
export const snapshotAssetPath = (category: SnapshotCategory) => `/gov-snapshots/${category}.json`
// Optional "live publish" store (a Cloudflare KV namespace bound as GOV_SNAPSHOTS). Immutable blobs + one small pointer per
// category; the pointer is the atomic commit point. Absent binding => the deployed asset is used (the fail-safe baseline).
export const kvPointerKey = (category: SnapshotCategory) => `gov:v${SNAPSHOT_SCHEMA_VERSION}:${category}:current`
export const kvBlobKey = (category: SnapshotCategory, fileSha256: string) => `gov:v${SNAPSHOT_SCHEMA_VERSION}:${category}:blob:${fileSha256}`
export interface PublishPointer { file: string; snapshotVersion: string; upstreamFetchedAt: string; previous?: { file: string; snapshotVersion: string; upstreamFetchedAt: string } | null }

// Starting thresholds from the handoff (24 h = "sync delayed", 7 d = stop claiming validity). Operations still has to confirm them.
export const SNAPSHOT_DELAYED_AFTER_MS = 24 * 60 * 60 * 1000
export const SNAPSHOT_EXPIRED_AFTER_MS = 7 * 24 * 60 * 60 * 1000
// Output is ~1.7 MB + ~2.5 MB today; 8 MB per file leaves room but keeps a runaway file out of an isolate.
// The SAME limit (UTF-8 bytes of the serialized file) is enforced by the producer, the publisher, the build gate and the reader.
export const SNAPSHOT_MAX_BYTES = 8_000_000
export const utf8Bytes = (text: string) => new TextEncoder().encode(text).length
const CLOCK_SKEW_MS = 5 * 60 * 1000

export interface SnapshotManifest {
  schemaVersion: number
  category: SnapshotCategory
  /** SHA-256 (hex) of JSON.stringify(records); also the cache/version key. */
  snapshotVersion: string
  /** SHA-256 (hex) over the other manifest fields + snapshotVersion. Detects accidental/partial edits of the manifest.
   *  NOT a signature: it does not authenticate the publisher; trust comes from the controlled deployment/publish path. */
  manifestDigest: string
  sourceUrl: string
  license: string
  rawRows: number
  records: number
  /** When the sync actually downloaded the registry. Never rewritten at read time. Not the dataset's own update date. */
  upstreamFetchedAt: string
  publishedAt: string
}
export interface GovernmentSnapshot { manifest: SnapshotManifest; records: SearchRecord[] }
export type SnapshotRejection = 'not_object' | 'schema' | 'category' | 'source' | 'license' | 'empty' | 'count' | 'record' | 'field' | 'date' | 'hash' | 'digest' | 'time' | 'size'
export type SnapshotValidation = { ok: true; snapshot: GovernmentSnapshot } | { ok: false; reason: SnapshotRejection }

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export const manifestDigestOf = (m: Omit<SnapshotManifest, 'manifestDigest'>) => sha256Hex(JSON.stringify([m.schemaVersion, m.category, m.snapshotVersion, m.sourceUrl, m.license, m.rawRows, m.records, m.upstreamFetchedAt, m.publishedAt]))

export async function buildSnapshot(category: SnapshotCategory, records: SearchRecord[], meta: { rawRows: number; upstreamFetchedAt: string; publishedAt: string }): Promise<GovernmentSnapshot> {
  const base = { schemaVersion: SNAPSHOT_SCHEMA_VERSION, category, snapshotVersion: await sha256Hex(JSON.stringify(records)), sourceUrl: governmentSources[category].url, license: governmentLicense, rawRows: meta.rawRows, records: records.length, upstreamFetchedAt: meta.upstreamFetchedAt, publishedAt: meta.publishedAt }
  return { manifest: { ...base, manifestDigest: await manifestDigestOf(base) }, records }
}

const isoTime = (value: unknown): number | null => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value)) ? Date.parse(value) : null
/** Real calendar date (round-trips): 2027-02-30 is rejected instead of being silently normalised by Date.parse. */
export const isCalendarDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return y >= 1990 && y <= 2200 && date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}
const str = (value: unknown, max = 300): value is string => typeof value === 'string' && value.length > 0 && value.length <= max
const plainObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const onlyKeys = (value: Record<string, unknown>, allowed: readonly string[]) => Object.keys(value).every((key) => allowed.includes(key))

const MANIFEST_KEYS = ['schemaVersion', 'category', 'snapshotVersion', 'manifestDigest', 'sourceUrl', 'license', 'rawRows', 'records', 'upstreamFetchedAt', 'publishedAt'] as const
// Public-field allowlist: ANY other key (at any level) is rejected, so a private field can never ride along in a snapshot.
const RECORD_KEYS = ['id', 'name', 'mainCategory', 'subCategory', 'searchCategory', 'location', 'address', 'phone', 'services', 'source', 'fetchedAt', 'registration'] as const
const text2 = (value: unknown) => plainObject(value) && onlyKeys(value, ['zh-TW', 'en-US']) && str(value['zh-TW'], 500) && (value['en-US'] === undefined || str(value['en-US'], 500))
const PHONE = /^[^<>\u0000-\u001f]{1,120}$/ // real registry phones contain separators such as 、 and extensions; markup and control characters are not allowed

function recordProblem(record: unknown, category: SnapshotCategory): SnapshotRejection | null {
  if (!plainObject(record) || !onlyKeys(record, RECORD_KEYS)) return 'field'
  const expected = governmentSources[category], boarding = category === 'pet-boarding'
  if (!str(record.id, 1200) || !record.id.startsWith(`moa-${category}:`) || record.searchCategory !== category || record.subCategory !== category || record.mainCategory !== (boarding ? 'life' : 'medical')) return 'record'
  if (!text2(record.name) || !text2(record.address)) return 'record'
  const location = record.location
  if (!plainObject(location) || !onlyKeys(location, ['countryCode', 'admin1']) || location.countryCode !== 'TW' || !regions.some((region) => region.id === location.admin1)) return 'record'
  if (record.phone !== undefined && !(typeof record.phone === 'string' && (record.phone === '' || PHONE.test(record.phone)))) return 'field'
  if (!Array.isArray(record.services) || record.services.length !== 0) return 'field'
  const source = record.source
  if (!plainObject(source) || !onlyKeys(source, ['name', 'url']) || !text2(source.name) || source.url !== expected.url) return 'source'
  if (record.fetchedAt !== undefined && isoTime(record.fetchedAt) === null) return 'date'
  const registration = record.registration
  if (!plainObject(registration) || !onlyKeys(registration, ['licenseNumber', 'status', 'expiresOn']) || !str(registration.licenseNumber, 120) || !text2(registration.status)) return 'record'
  if (boarding ? !isCalendarDate(registration.expiresOn) : registration.expiresOn !== undefined) return 'date'
  return null
}

/** Validates an untrusted snapshot object (a static asset, a cache entry, a KV value or a freshly produced file). Never throws.
 *  This ONE function is used by the producer self-check, the publisher, the build gate and the reader. */
export async function validateSnapshot(value: unknown, category: SnapshotCategory, now = new Date()): Promise<SnapshotValidation> {
  if (!plainObject(value)) return { ok: false, reason: 'not_object' }
  const { manifest, records } = value as { manifest?: unknown; records?: unknown }
  if (!plainObject(value) || !onlyKeys(value, ['manifest', 'records']) || !plainObject(manifest) || !Array.isArray(records)) return { ok: false, reason: 'schema' }
  if (!onlyKeys(manifest, MANIFEST_KEYS) || manifest.schemaVersion !== SNAPSHOT_SCHEMA_VERSION || !str(manifest.snapshotVersion, 64) || !str(manifest.manifestDigest, 64) || !Number.isSafeInteger(manifest.rawRows) || !Number.isSafeInteger(manifest.records)) return { ok: false, reason: 'schema' }
  if (manifest.category !== category) return { ok: false, reason: 'category' }
  if (manifest.sourceUrl !== governmentSources[category].url) return { ok: false, reason: 'source' }
  if (manifest.license !== governmentLicense) return { ok: false, reason: 'license' }
  if (records.length === 0) return { ok: false, reason: 'empty' }
  if (manifest.records !== records.length || (manifest.rawRows as number) < records.length || (manifest.rawRows as number) > 20000) return { ok: false, reason: 'count' }
  const fetchedAt = isoTime(manifest.upstreamFetchedAt), publishedAt = isoTime(manifest.publishedAt)
  // A future timestamp would make a stale file look fresh forever, so it is rejected.
  if (fetchedAt === null || publishedAt === null || fetchedAt > now.getTime() + CLOCK_SKEW_MS || publishedAt > now.getTime() + CLOCK_SKEW_MS || publishedAt < fetchedAt) return { ok: false, reason: 'time' }
  for (const record of records) { const problem = recordProblem(record, category); if (problem) return { ok: false, reason: problem } }
  if (await sha256Hex(JSON.stringify(records)) !== manifest.snapshotVersion) return { ok: false, reason: 'hash' }
  if (await manifestDigestOf(manifest as unknown as Omit<SnapshotManifest, 'manifestDigest'>) !== manifest.manifestDigest) return { ok: false, reason: 'digest' }
  return { ok: true, snapshot: { manifest: manifest as unknown as SnapshotManifest, records: records as SearchRecord[] } }
}

/** Same checks starting from the raw bytes: UTF-8 size limit first (before parsing), then JSON, then validateSnapshot. */
export async function validateSnapshotText(raw: string, category: SnapshotCategory, now = new Date()): Promise<SnapshotValidation> {
  if (utf8Bytes(raw) > SNAPSHOT_MAX_BYTES) return { ok: false, reason: 'size' }
  let parsed: unknown
  try { parsed = JSON.parse(raw) } catch { return { ok: false, reason: 'not_object' } }
  return validateSnapshot(parsed, category, now)
}

export type Freshness = { status: 'fresh' | 'delayed' | 'expired'; ageMs: number }
export function snapshotFreshness(manifest: Pick<SnapshotManifest, 'upstreamFetchedAt'>, now = new Date()): Freshness {
  const ageMs = Math.max(0, now.getTime() - Date.parse(manifest.upstreamFetchedAt))
  return { status: ageMs >= SNAPSHOT_EXPIRED_AFTER_MS ? 'expired' : ageMs >= SNAPSHOT_DELAYED_AFTER_MS ? 'delayed' : 'fresh', ageMs }
}

export const taipeiToday = (now: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)

/** Re-evaluated on EVERY read: a permit that expired after the sync must disappear at Taipei midnight without a new sync.
 *  The snapshot's age never extends a permit. Same rule as governmentRecords (expiresOn < today => excluded). */
export function currentRecords(snapshot: GovernmentSnapshot, now = new Date()): SearchRecord[] {
  if (snapshot.manifest.category !== 'pet-boarding') return snapshot.records
  const today = taipeiToday(now)
  return snapshot.records.filter((record) => { const expiresOn = record.registration?.expiresOn; return typeof expiresOn === 'string' && expiresOn >= today })
}
