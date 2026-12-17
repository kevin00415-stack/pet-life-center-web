// Read-only access to the deployed government snapshot (V1.3.4). Visitors never trigger a government download.
import { filterRecords, governmentCategory, parseSearchQuery } from '../../../src/public-site/search-contract'
import type { SearchRecord } from '../../../src/public-site/search-contract'
import { currentRecords, isSnapshotCategory, kvBlobKey, kvPointerKey, sha256Hex, snapshotAssetPath, snapshotFreshness, validateSnapshotText, SNAPSHOT_MAX_BYTES, SNAPSHOT_SCHEMA_VERSION } from './gov-snapshot-contract'
import type { PublishPointer } from './gov-snapshot-contract'
import type { GovernmentSnapshot, SnapshotCategory } from './gov-snapshot-contract'
import { checkGovernmentRateLimit, d1CounterStore, GUARD_WRITE_SCOPES } from './gov-rate-limit'
import type { CounterStore } from './gov-rate-limit'
import { publicNoticeRecords } from './search'

/** Fixed internal TTL for the per-isolate parsed copy and the Cache API copy (handoff start point: 60 min). */
export const SNAPSHOT_MEMORY_TTL_MS = 60 * 60 * 1000
export type SnapshotStage = 'snapshot_missing' | 'snapshot_invalid' | 'snapshot_expired'
interface AssetsBinding { fetch(input: Request | string): Promise<Response> }
export interface CacheLike { match(key: Request | string): Promise<Response | undefined>; put(key: Request | string, response: Response): Promise<void> }
export interface KvLike { get(key: string, type?: 'text'): Promise<string | null> }
export interface GovSearchEnv { ASSETS?: AssetsBinding; PLACES_GUARD?: Parameters<typeof d1CounterStore>[0]; GOV_RATE_LIMIT_SECRET?: string; GOV_SNAPSHOTS?: KvLike; PLACES_GUARD_SCOPE?: string }
/** `limits` exists for tests only; production code never passes it and no env var can change the limits. */
export interface GovSearchDeps { waitUntil?: (promise: Promise<unknown>) => void; limits?: { perIp?: number; global?: number }; now?: () => Date; counterStore?: CounterStore; cache?: CacheLike | null; loadAsset?: (category: SnapshotCategory, origin: string) => Promise<Response> }

type Loaded = { snapshot: GovernmentSnapshot; loadedAt: number }
const memory = new Map<SnapshotCategory, Loaded>()
const inflight = new Map<SnapshotCategory, Promise<Loaded | { error: SnapshotStage }>>()
export const resetSnapshotMemoryForTests = () => { memory.clear(); inflight.clear() }
/** Counters for tests / diagnostics: how many times the static asset (never the government) was read. */
export const snapshotLoadStats = { assetReads: 0, cacheHits: 0, kvReads: 0 }

// Cache key: schema + category only. Never user input (q, location, query string), so queries cannot create new keys or force refresh.
const cacheKey = (category: SnapshotCategory) => `https://gov-snapshot.internal/v${SNAPSHOT_SCHEMA_VERSION}/${category}`

/** Reads at most SNAPSHOT_MAX_BYTES from the body (streaming, aborting early): an oversized body is never fully buffered. */
async function readBoundedText(response: Response): Promise<string | null> {
  const declared = Number(response.headers.get('Content-Length'))
  if (declared > SNAPSHOT_MAX_BYTES) { await response.body?.cancel().catch(() => undefined); return null }
  if (!response.body) return null
  const reader = response.body.getReader(), chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > SNAPSHOT_MAX_BYTES) { await reader.cancel().catch(() => undefined); return null }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total); let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  return new TextDecoder().decode(bytes)
}

type Candidate = { snapshot: GovernmentSnapshot; text: string } | { error: 'snapshot_missing' | 'snapshot_invalid' }
const accept = async (text: string | null, category: SnapshotCategory, now: Date): Promise<Candidate> => {
  if (text === null) return { error: 'snapshot_invalid' } // includes the SPA fallback returning index.html with 200
  const verdict = await validateSnapshotText(text, category, now)
  return verdict.ok ? { snapshot: verdict.snapshot, text } : { error: 'snapshot_invalid' }
}
const fromAsset = async (category: SnapshotCategory, origin: string, env: GovSearchEnv, deps: GovSearchDeps, now: Date): Promise<Candidate> => {
  let response: Response
  try { snapshotLoadStats.assetReads++; response = await (deps.loadAsset ? deps.loadAsset(category, origin) : env.ASSETS!.fetch(new Request(new URL(snapshotAssetPath(category), origin)))) } catch { return { error: 'snapshot_missing' } }
  if (!response.ok) return { error: 'snapshot_missing' }
  try { return await accept(await readBoundedText(response), category, now) } catch { return { error: 'snapshot_invalid' } }
}
/** Optional live-publish store: pointer -> immutable blob (integrity = SHA-256 of the blob bytes), falling back to the pointer's previous generation. */
const fromKv = async (category: SnapshotCategory, kv: KvLike, now: Date): Promise<Candidate> => {
  try {
    snapshotLoadStats.kvReads++
    const rawPointer = await kv.get(kvPointerKey(category), 'text')
    if (rawPointer === null) return { error: 'snapshot_missing' }
    if (rawPointer.length > 2000) return { error: 'snapshot_invalid' }
    const pointer = JSON.parse(rawPointer) as PublishPointer
    for (const generation of [pointer, pointer.previous]) {
      if (!generation || typeof generation.file !== 'string' || !/^[0-9a-f]{64}$/.test(generation.file)) continue
      snapshotLoadStats.kvReads++
      const blob = await kv.get(kvBlobKey(category, generation.file), 'text')
      if (blob === null || blob.length > SNAPSHOT_MAX_BYTES || await sha256Hex(blob) !== generation.file) continue
      const candidate = await accept(blob, category, now)
      if ('snapshot' in candidate) return candidate
    }
    return { error: 'snapshot_invalid' }
  } catch { return { error: 'snapshot_missing' } } // KV outage => the deployed baseline answers
}

async function load(category: SnapshotCategory, origin: string, env: GovSearchEnv, deps: GovSearchDeps, now: Date): Promise<Loaded | { error: SnapshotStage }> {
  const held = memory.get(category)
  if (held && now.getTime() - held.loadedAt < SNAPSHOT_MEMORY_TTL_MS && now.getTime() >= held.loadedAt) return held
  const pending = inflight.get(category)
  if (pending) return pending // concurrent first requests share one load
  const work = (async (): Promise<Loaded | { error: SnapshotStage }> => {
    // 1) Cache API copy (optional optimisation). Corrupt / tampered / EXPIRED entries are ignored so a fresh deployment is never hidden.
    let good: GovernmentSnapshot | null = null
    if (deps.cache) {
      try {
        const hit = await deps.cache.match(cacheKey(category))
        const cached = hit ? await accept(await readBoundedText(hit), category, now) : null
        if (cached && 'snapshot' in cached && snapshotFreshness(cached.snapshot.manifest, now).status !== 'expired') { good = cached.snapshot; snapshotLoadStats.cacheHits++ }
      } catch { good = null }
    }
    // 2) Sources of truth: the live-publish KV (when bound) and the deployed static snapshot. The freshest VALID one wins, so a
    //    KV outage, an empty KV or a bad blob can never make search worse than the deployed baseline.
    if (!good) {
      const candidates = await Promise.all([fromAsset(category, origin, env, deps, now), ...(env.GOV_SNAPSHOTS ? [fromKv(category, env.GOV_SNAPSHOTS, now)] : [])])
      const valid = candidates.filter((c): c is { snapshot: GovernmentSnapshot; text: string } => 'snapshot' in c)
      if (valid.length === 0) return { error: candidates.some((c) => 'error' in c && c.error === 'snapshot_invalid') ? 'snapshot_invalid' : 'snapshot_missing' }
      const best = valid.reduce((a, b) => Date.parse(b.snapshot.manifest.upstreamFetchedAt) > Date.parse(a.snapshot.manifest.upstreamFetchedAt) ? b : a)
      good = best.snapshot
      if (deps.cache && snapshotFreshness(good.manifest, now).status !== 'expired') {
        // Only a validated public dataset is cached, under an explicit TTL.
        try { await deps.cache.put(cacheKey(category), new Response(best.text, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${SNAPSHOT_MEMORY_TTL_MS / 1000}` } })) } catch { /* cache is an optimisation only */ }
      }
    }
    const loaded: Loaded = { snapshot: good, loadedAt: now.getTime() }
    memory.set(category, loaded)
    return loaded
  })().finally(() => { inflight.delete(category) })
  inflight.set(category, work)
  return work
}

/** V135-F02: the shared D1 counter may only be written by an environment that declares it owns that database
 *  (`PLACES_GUARD_SCOPE` = production, or isolated-preview once a dedicated preview database is approved).
 *  Anywhere else (preview, local, unset) the limiter stays ON but runs in-isolate: stricter and never persistent. Logged, never silent. */
let sharedGuardWarned = false
export const resetSharedGuardWarningForTests = () => { sharedGuardWarned = false }
function sharedCounterStoreFor(env: GovSearchEnv) {
  if (!env.PLACES_GUARD) return undefined
  if (env.PLACES_GUARD_SCOPE && GUARD_WRITE_SCOPES.includes(env.PLACES_GUARD_SCOPE)) return d1CounterStore(env.PLACES_GUARD)
  if (!sharedGuardWarned) { sharedGuardWarned = true; console.error(JSON.stringify({ scope: 'government-rate-limit', event: 'shared_counter_not_declared_for_environment', action: 'in_isolate_limiter_used' })) }
  return undefined
}

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra } })

export async function snapshotSearch(request: Request, envIn: GovSearchEnv | undefined, deps: GovSearchDeps = {}): Promise<Response> {
  const env: GovSearchEnv = envIn ?? {} // a missing environment must answer 503 snapshot_missing, never crash
  const now = deps.now ? deps.now() : new Date()
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)
  const url = new URL(request.url), origin = request.headers.get('Origin')
  if ((origin && origin !== url.origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') return json({ error: 'forbidden' }, 403)
  // Cheap, side-effect-free validation first: bad input never costs a counter write or a snapshot read.
  const query = parseSearchQuery(url.search)
  if (query.invalid || !query.category || query.q.length > 100 || [...url.searchParams.keys()].some((key) => !['category', 'scope', 'countryCode', 'admin1', 'city', 'district', 'q'].includes(key))) return json({ error: 'invalid_query' }, 400)
  if (!governmentCategory(query.category)) return json({ error: 'category_not_available_from_government_data' }, 422)
  if (query.category !== 'sos' && query.category !== 'hospital' && query.category !== 'pet-boarding') return json({ records: filterRecords(publicNoticeRecords(query.category), query) })
  const limit = await checkGovernmentRateLimit(request, { store: deps.counterStore ?? sharedCounterStoreFor(env), secret: env.GOV_RATE_LIMIT_SECRET, now, perIp: deps.limits?.perIp, global: deps.limits?.global, waitUntil: deps.waitUntil })
  if (!limit.ok) return json({ error: 'rate_limited' }, 429, { 'Retry-After': String(limit.retryAfter) })
  const registryCategory: SnapshotCategory = query.category === 'sos' ? 'hospital' : query.category
  if (!isSnapshotCategory(registryCategory)) return json({ error: 'government_source_unavailable', stage: 'unexpected' }, 503)
  const loaded = await load(registryCategory, url.origin, env, deps, now)
  const unavailable = (stage: SnapshotStage) => { console.error(JSON.stringify({ scope: 'government-snapshot', event: 'unavailable', category: query.category, stage })); return json({ error: 'government_source_unavailable', stage }, 503) }
  if ('error' in loaded) return unavailable(loaded.error)
  const freshness = snapshotFreshness(loaded.snapshot.manifest, now)
  if (freshness.status === 'expired') return unavailable('snapshot_expired') // clear "service temporarily unavailable", never an empty 200
  const registry = currentRecords(loaded.snapshot, now)
  const candidates: SearchRecord[] = query.category === 'sos' ? publicNoticeRecords('sos').flatMap((notice) => {
    const current = registry.filter((row) => row.location.admin1 === notice.location.admin1 && row.name['zh-TW'] === notice.name['zh-TW'])
    if (current.length !== 1) return []
    return [{ ...notice, address: current[0].address, phone: current[0].phone, registration: current[0].registration, fetchedAt: current[0].fetchedAt }]
  }) : registry
  const m = loaded.snapshot.manifest
  return json({ records: filterRecords(candidates, query), snapshot: { status: freshness.status, ageHours: Math.floor(freshness.ageMs / 3_600_000), upstreamFetchedAt: m.upstreamFetchedAt, publishedAt: m.publishedAt, snapshotVersion: m.snapshotVersion } })
}
