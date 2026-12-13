// Read-only access to the deployed government snapshot (V1.3.4). Visitors never trigger a government download.
import { filterRecords, governmentCategory, parseSearchQuery } from '../../../src/public-site/search-contract'
import type { SearchRecord } from '../../../src/public-site/search-contract'
import { currentRecords, isSnapshotCategory, snapshotAssetPath, snapshotFreshness, validateSnapshot, SNAPSHOT_MAX_BYTES, SNAPSHOT_SCHEMA_VERSION } from './gov-snapshot-contract'
import type { GovernmentSnapshot, SnapshotCategory } from './gov-snapshot-contract'
import { checkGovernmentRateLimit, d1CounterStore } from './gov-rate-limit'
import type { CounterStore } from './gov-rate-limit'
import { publicNoticeRecords } from './search'

/** Fixed internal TTL for the per-isolate parsed copy and the Cache API copy (handoff start point: 60 min). */
export const SNAPSHOT_MEMORY_TTL_MS = 60 * 60 * 1000
export type SnapshotStage = 'snapshot_missing' | 'snapshot_invalid' | 'snapshot_expired'
interface AssetsBinding { fetch(input: Request | string): Promise<Response> }
export interface CacheLike { match(key: Request | string): Promise<Response | undefined>; put(key: Request | string, response: Response): Promise<void> }
export interface GovSearchEnv { ASSETS?: AssetsBinding; PLACES_GUARD?: Parameters<typeof d1CounterStore>[0]; GOV_RATE_LIMIT_SECRET?: string }
/** `limits` exists for tests only; production code never passes it and no env var can change the limits. */
export interface GovSearchDeps { limits?: { perIp?: number; global?: number }; now?: () => Date; counterStore?: CounterStore; cache?: CacheLike | null; loadAsset?: (category: SnapshotCategory, origin: string) => Promise<Response> }

type Loaded = { snapshot: GovernmentSnapshot; loadedAt: number }
const memory = new Map<SnapshotCategory, Loaded>()
const inflight = new Map<SnapshotCategory, Promise<Loaded | { error: SnapshotStage }>>()
export const resetSnapshotMemoryForTests = () => { memory.clear(); inflight.clear() }
/** Counters for tests / diagnostics: how many times the static asset (never the government) was read. */
export const snapshotLoadStats = { assetReads: 0, cacheHits: 0 }

// Cache key: schema + category only. Never user input (q, location, query string), so queries cannot create new keys or force refresh.
const cacheKey = (category: SnapshotCategory) => `https://gov-snapshot.internal/v${SNAPSHOT_SCHEMA_VERSION}/${category}`

async function readBounded(response: Response): Promise<unknown | null> {
  const length = Number(response.headers.get('Content-Length'))
  if (length > SNAPSHOT_MAX_BYTES) return null
  const text = await response.text()
  if (text.length > SNAPSHOT_MAX_BYTES) return null
  try { return JSON.parse(text) } catch { return null }
}

async function load(category: SnapshotCategory, origin: string, env: GovSearchEnv, deps: GovSearchDeps, now: Date): Promise<Loaded | { error: SnapshotStage }> {
  const held = memory.get(category)
  if (held && now.getTime() - held.loadedAt < SNAPSHOT_MEMORY_TTL_MS && now.getTime() >= held.loadedAt) return held
  const pending = inflight.get(category)
  if (pending) return pending // concurrent first requests share one load
  const work = (async (): Promise<Loaded | { error: SnapshotStage }> => {
    // 1) Cache API copy (optional optimisation). A corrupt / tampered / stale-format entry is simply ignored.
    let good: GovernmentSnapshot | null = null
    if (deps.cache) {
      try {
        const hit = await deps.cache.match(cacheKey(category))
        const cached = hit ? await readBounded(hit) : null
        if (cached !== null) { const verdict = await validateSnapshot(cached, category, now); if (verdict.ok) { good = verdict.snapshot; snapshotLoadStats.cacheHits++ } }
      } catch { good = null }
    }
    // 2) The deployed static snapshot is the source of truth.
    if (!good) {
      let response: Response
      try { snapshotLoadStats.assetReads++; response = await (deps.loadAsset ? deps.loadAsset(category, origin) : env.ASSETS!.fetch(new Request(new URL(snapshotAssetPath(category), origin)))) }
      catch { return { error: 'snapshot_missing' } }
      if (!response.ok) return { error: 'snapshot_missing' }
      const parsed = await readBounded(response)
      if (parsed === null) return { error: 'snapshot_invalid' } // includes the SPA fallback returning index.html with 200
      const verdict = await validateSnapshot(parsed, category, now)
      if (!verdict.ok) return { error: 'snapshot_invalid' }
      good = verdict.snapshot
      if (deps.cache) {
        // Only a validated public dataset is cached, under an explicit TTL, never an upstream/no-store response.
        try { await deps.cache.put(cacheKey(category), new Response(JSON.stringify(parsed), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${SNAPSHOT_MEMORY_TTL_MS / 1000}` } })) } catch { /* cache is an optimisation only */ }
      }
    }
    const loaded: Loaded = { snapshot: good, loadedAt: now.getTime() }
    memory.set(category, loaded)
    return loaded
  })().finally(() => { inflight.delete(category) })
  inflight.set(category, work)
  return work
}

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra } })

export async function snapshotSearch(request: Request, env: GovSearchEnv, deps: GovSearchDeps = {}): Promise<Response> {
  const now = deps.now ? deps.now() : new Date()
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)
  const url = new URL(request.url), origin = request.headers.get('Origin')
  if ((origin && origin !== url.origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') return json({ error: 'forbidden' }, 403)
  // Cheap, side-effect-free validation first: bad input never costs a counter write or a snapshot read.
  const query = parseSearchQuery(url.search)
  if (query.invalid || !query.category || query.q.length > 100 || [...url.searchParams.keys()].some((key) => !['category', 'scope', 'countryCode', 'admin1', 'city', 'q'].includes(key))) return json({ error: 'invalid_query' }, 400)
  if (!governmentCategory(query.category)) return json({ error: 'category_not_available_from_government_data' }, 422)
  if (query.category !== 'sos' && query.category !== 'hospital' && query.category !== 'pet-boarding') return json({ records: filterRecords(publicNoticeRecords(query.category), query) })
  const limit = await checkGovernmentRateLimit(request, { store: deps.counterStore ?? (env.PLACES_GUARD ? d1CounterStore(env.PLACES_GUARD) : undefined), secret: env.GOV_RATE_LIMIT_SECRET, now, perIp: deps.limits?.perIp, global: deps.limits?.global })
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
