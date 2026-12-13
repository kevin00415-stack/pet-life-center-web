// Off-site government snapshot sync core (V1.3.4). Runs on an authorised machine (the Mac), never inside the website.
// Guarantees: a download/validation failure or an interruption at ANY step leaves the previous complete snapshot untouched
// (write temp -> re-read + validate -> copy current to previous -> atomic rename). No credentials are read or needed here:
// the registries are public open data. Logs/status contain fixed codes, counts and times only.
import * as nodeFs from 'node:fs/promises'
import { GovernmentSourceError, fetchGovernmentRegistryDetailed } from '../../functions/api/places/search'
import { SNAPSHOT_CATEGORIES, buildSnapshot, validateSnapshot } from '../../functions/api/places/gov-snapshot-contract'
import type { SnapshotCategory } from '../../functions/api/places/gov-snapshot-contract'

export interface SyncFs {
  mkdir(path: string, options: { recursive: true }): Promise<unknown>
  readFile(path: string, encoding: 'utf8'): Promise<string>
  writeFile(path: string, data: string, options?: { flag?: string }): Promise<void>
  rename(from: string, to: string): Promise<void>
  copyFile(from: string, to: string): Promise<void>
  rm(path: string, options: { force: true; recursive?: boolean }): Promise<void>
  readdir(path: string): Promise<string[]>
  stat(path: string): Promise<{ mtimeMs: number }>
}
export const realFs: SyncFs = nodeFs as unknown as SyncFs

export const SYNC_SHRINK_WARN_RATIO = 0.7        // >30% drop vs the previous good run is rejected until a human accepts it
export const SYNC_LOCK_STALE_MS = 30 * 60 * 1000
export type SyncFailure = GovernmentSourceError['stage'] | 'empty' | 'shrink' | 'write_failed' | 'self_check_failed'
export type CategoryResult = { category: SnapshotCategory; ok: true; records: number; rawRows: number; snapshotVersion: string } | { category: SnapshotCategory; ok: false; stage: SyncFailure }
export type SyncResult = { status: 'done' | 'locked'; results: CategoryResult[]; exitCode: 0 | 1 | 2 }
export interface SyncOptions { outDir: string; fetcher?: typeof fetch; now?: () => Date; fs?: SyncFs; acceptShrink?: boolean; categories?: readonly SnapshotCategory[]; log?: (line: Record<string, unknown>) => void; pid?: number }

const join = (...parts: string[]) => parts.join('/').replace(/\/+/g, '/')
const SAFE_STAGES = new Set(['timeout', 'network', 'redirect', 'http_status', 'too_large', 'invalid_json', 'invalid_schema', 'unexpected'])

export async function runGovernmentSnapshotSync(options: SyncOptions): Promise<SyncResult> {
  const fs = options.fs ?? realFs, now = options.now ?? (() => new Date()), fetcher = options.fetcher ?? fetch, pid = options.pid ?? 0
  const log = options.log ?? ((line) => console.info(JSON.stringify({ scope: 'government-snapshot-sync', ...line })))
  const categories = options.categories ?? SNAPSHOT_CATEGORIES
  const out = options.outDir, lock = join(out, '.lock'), staging = join(out, 'staging')
  await fs.mkdir(join(out, 'current'), { recursive: true }); await fs.mkdir(join(out, 'previous'), { recursive: true }); await fs.mkdir(staging, { recursive: true })

  // Mutual exclusion: a second overlapping run exits without touching anything; a lock older than 30 min is treated as a crashed run.
  const acquire = async () => { try { await fs.writeFile(lock, JSON.stringify({ pid, startedAt: now().toISOString() }), { flag: 'wx' }); return true } catch { return false } }
  if (!(await acquire())) {
    let stale = false
    try { stale = now().getTime() - (await fs.stat(lock)).mtimeMs > SYNC_LOCK_STALE_MS } catch { stale = false }
    if (!stale) { log({ event: 'locked' }); return { status: 'locked', results: [], exitCode: 2 } }
    await fs.rm(lock, { force: true })
    if (!(await acquire())) { log({ event: 'locked' }); return { status: 'locked', results: [], exitCode: 2 } }
  }
  const results: CategoryResult[] = []
  try {
    // Leftovers of an interrupted earlier run are temp files only; current/ is never half-written.
    for (const name of await fs.readdir(staging)) await fs.rm(join(staging, name), { force: true })
    for (const category of categories) {
      const result = await syncOne(category)
      results.push(result)
      log(result.ok ? { event: 'ok', category, records: result.records, rawRows: result.rawRows } : { event: 'failed', category, stage: result.stage })
    }
    await writeAtomic(join(out, 'sync-status.json'), JSON.stringify({ finishedAt: now().toISOString(), results }, null, 1))
  } finally { await fs.rm(lock, { force: true }) }
  return { status: 'done', results, exitCode: results.every((r) => r.ok) ? 0 : 1 }

  async function writeAtomic(target: string, data: string) { const tmp = join(staging, `status.${pid}.tmp`); await fs.writeFile(tmp, data); await fs.rename(tmp, target) }

  async function syncOne(category: SnapshotCategory): Promise<CategoryResult> {
    const fetchedAt = now().toISOString()
    let detailed: Awaited<ReturnType<typeof fetchGovernmentRegistryDetailed>>
    try { detailed = await fetchGovernmentRegistryDetailed(category, fetcher) }
    catch (error) { const stage = error instanceof GovernmentSourceError && SAFE_STAGES.has(error.stage) ? error.stage : 'unexpected'; return { category, ok: false, stage } }
    if (detailed.records.length === 0) return { category, ok: false, stage: 'empty' } // an empty registry is never published
    const current = join(out, 'current', `${category}.json`), previous = join(out, 'previous', `${category}.json`)
    // Shrink guard compares with the previous GOOD snapshot (validated; a corrupt old file is not a baseline).
    let hadCurrent = false
    try {
      const old = await validateSnapshot(JSON.parse(await fs.readFile(current, 'utf8')), category, new Date(8.64e15 - 1))
      if (old.ok) { hadCurrent = true; if (!options.acceptShrink && detailed.records.length < old.snapshot.records.length * SYNC_SHRINK_WARN_RATIO) return { category, ok: false, stage: 'shrink' } }
    } catch { /* no usable previous file */ }
    const snapshot = await buildSnapshot(category, detailed.records, { rawRows: detailed.rawRows, upstreamFetchedAt: fetchedAt, publishedAt: now().toISOString() })
    const tmp = join(staging, `${category}.${pid}.tmp`), tmpPrev = join(staging, `${category}.${pid}.prev.tmp`)
    try {
      await fs.writeFile(tmp, JSON.stringify(snapshot))
      // Self-check: the bytes that will be published must parse and pass the same validation the website applies.
      const check = await validateSnapshot(JSON.parse(await fs.readFile(tmp, 'utf8')), category, now())
      if (!check.ok) { await fs.rm(tmp, { force: true }); return { category, ok: false, stage: 'self_check_failed' } }
      if (hadCurrent) { await fs.copyFile(current, tmpPrev); await fs.rename(tmpPrev, previous) }
      await fs.rename(tmp, current) // the single atomic switch
    } catch {
      await fs.rm(tmp, { force: true }).catch(() => undefined); await fs.rm(tmpPrev, { force: true }).catch(() => undefined)
      return { category, ok: false, stage: 'write_failed' }
    }
    return { category, ok: true, records: snapshot.manifest.records, rawRows: snapshot.manifest.rawRows, snapshotVersion: snapshot.manifest.snapshotVersion }
  }
}
