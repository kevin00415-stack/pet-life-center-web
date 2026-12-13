// Off-site government snapshot sync core (V1.3.4). Runs on an authorised machine (the Mac), never inside the website.
// Guarantees: a download/validation failure or an interruption at ANY step leaves the previous complete snapshot untouched
// (write temp -> re-read + validate -> copy current to previous -> atomic rename). No credentials are read or needed here:
// the registries are public open data. Logs/status contain fixed codes, counts and times only.
import * as nodeFs from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { GovernmentSourceError, fetchGovernmentRegistryDetailed } from '../../functions/api/places/search'
import { SNAPSHOT_CATEGORIES, SNAPSHOT_MAX_BYTES, buildSnapshot, utf8Bytes, validateSnapshotText } from '../../functions/api/places/gov-snapshot-contract'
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
  /** Flush a file / directory to disk (durability across power loss). Best effort on platforms that refuse directory sync. */
  fsync(path: string): Promise<void>
}
const IGNORABLE_FSYNC = new Set(['EISDIR', 'EPERM', 'EINVAL', 'ENOTSUP'])
export const realFs: SyncFs = {
  mkdir: (path, options) => nodeFs.mkdir(path, options), readFile: (path, encoding) => nodeFs.readFile(path, encoding), writeFile: (path, data, options) => nodeFs.writeFile(path, data, options),
  rename: (from, to) => nodeFs.rename(from, to), copyFile: (from, to) => nodeFs.copyFile(from, to), rm: (path, options) => nodeFs.rm(path, options), readdir: (path) => nodeFs.readdir(path), stat: (path) => nodeFs.stat(path),
  async fsync(path) { let handle; try { handle = await nodeFs.open(path, 'r'); await handle.sync() } catch (error) { if (!IGNORABLE_FSYNC.has((error as { code?: string }).code ?? '')) throw error } finally { await handle?.close() } },
}

export const SYNC_SHRINK_WARN_RATIO = 0.7        // >30% drop vs the previous good run is rejected until a human accepts it
export const SYNC_LOCK_STALE_MS = 30 * 60 * 1000
export type SyncFailure = GovernmentSourceError['stage'] | 'empty' | 'shrink' | 'write_failed' | 'self_check_failed' | 'snapshot_too_large'
export type CategoryResult = { category: SnapshotCategory; ok: true; records: number; rawRows: number; snapshotVersion: string; fileSha256: string } | { category: SnapshotCategory; ok: false; stage: SyncFailure }
export type SyncResult = { status: 'done' | 'locked'; results: CategoryResult[]; exitCode: 0 | 1 | 2 }
export interface SyncOptions { outDir: string; fetcher?: typeof fetch; now?: () => Date; fs?: SyncFs; acceptShrink?: boolean; categories?: readonly SnapshotCategory[]; log?: (line: Record<string, unknown>) => void; pid?: number }

const join = (...parts: string[]) => parts.join('/').replace(/\/+/g, '/')
const SAFE_STAGES = new Set(['timeout', 'network', 'redirect', 'http_status', 'too_large', 'invalid_json', 'invalid_schema', 'unexpected'])
const fileSha = (text: string) => createHash('sha256').update(text).digest('hex')

/** Immutable generations live in store/<category>/<sha256-of-file>.json. state/<category>.json is the ONLY commit point:
 *  one atomic rename decides BOTH which generation is current and which is previous. current/ and previous/ are derived views
 *  (what the build step reads); they are repaired from state at the start of every run. */
interface Generation { file: string; snapshotVersion: string; upstreamFetchedAt: string }
interface Pointer { current: Generation; previous: Generation | null }

export async function runGovernmentSnapshotSync(options: SyncOptions): Promise<SyncResult> {
  const fs = options.fs ?? realFs, now = options.now ?? (() => new Date()), fetcher = options.fetcher ?? fetch, pid = options.pid ?? 0
  const log = options.log ?? ((line) => console.info(JSON.stringify({ scope: 'government-snapshot-sync', ...line })))
  const categories = options.categories ?? SNAPSHOT_CATEGORIES
  const out = options.outDir, lock = join(out, '.lock'), staging = join(out, 'staging')
  for (const dir of ['current', 'previous', 'staging', 'state', 'store']) await fs.mkdir(join(out, dir), { recursive: true })
  for (const category of SNAPSHOT_CATEGORIES) await fs.mkdir(join(out, 'store', category), { recursive: true })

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
    // Leftovers of an interrupted earlier run are temp files only; nothing a reader can see is ever half-written.
    for (const name of await fs.readdir(staging)) await fs.rm(join(staging, name), { force: true })
    for (const category of categories) {
      await reconcile(category).catch(() => undefined) // repair views from the committed pointer; never blocks a new sync
      const result = await syncOne(category)
      results.push(result)
      log(result.ok ? { event: 'ok', category, records: result.records, rawRows: result.rawRows } : { event: 'failed', category, stage: result.stage })
    }
    await writeAtomic(join(out, 'sync-status.json'), JSON.stringify({ finishedAt: now().toISOString(), results }, null, 1)).catch(() => undefined)
  } finally { await fs.rm(lock, { force: true }) }
  return { status: 'done', results, exitCode: results.every((r) => r.ok) ? 0 : 1 }

  async function writeAtomic(target: string, data: string) { const tmp = join(staging, `status.${pid}.tmp`); await fs.writeFile(tmp, data); await fs.fsync(tmp); await fs.rename(tmp, target) }
  function storePath(category: SnapshotCategory, g: Generation) { return join(out, 'store', category, `${g.file}.json`) }
  function statePath(category: SnapshotCategory) { return join(out, 'state', `${category}.json`) }

  /** A generation is usable only if its bytes still hash to its name AND pass the shared validation. */
  async function readGeneration(category: SnapshotCategory, g: Generation): Promise<string | null> {
    try {
      const text = await fs.readFile(storePath(category, g), 'utf8')
      if (fileSha(text) !== g.file) return null
      return (await validateSnapshotText(text, category, new Date(8.64e15 - 1))).ok ? text : null
    } catch { return null }
  }
  async function readPointer(category: SnapshotCategory): Promise<{ pointer: Pointer; raw: string } | null> {
    try {
      const raw = await fs.readFile(statePath(category), 'utf8'), pointer = JSON.parse(raw) as Pointer
      if (!pointer?.current?.file || !(await readGeneration(category, pointer.current))) return null
      if (pointer.previous && !(await readGeneration(category, pointer.previous))) pointer.previous = null
      return { pointer, raw }
    } catch { return null }
  }
  /** Adopt views written by an earlier version of the tool (no state yet) as the first generations. */
  async function bootstrap(category: SnapshotCategory): Promise<Pointer | null> {
    const adopt = async (view: string): Promise<Generation | null> => {
      try {
        const text = await fs.readFile(view, 'utf8'), checked = await validateSnapshotText(text, category, new Date(8.64e15 - 1))
        if (!checked.ok) return null
        const g = { file: fileSha(text), snapshotVersion: checked.snapshot.manifest.snapshotVersion, upstreamFetchedAt: checked.snapshot.manifest.upstreamFetchedAt }
        const tmp = join(staging, `${category}.${pid}.adopt.tmp`); await fs.writeFile(tmp, text); await fs.fsync(tmp); await fs.rename(tmp, storePath(category, g)); return g
      } catch { return null }
    }
    const current = await adopt(join(out, 'current', `${category}.json`)); if (!current) return null
    return { current, previous: await adopt(join(out, 'previous', `${category}.json`)) }
  }
  async function copyView(category: SnapshotCategory, g: Generation, view: string) {
    const tmp = join(staging, `${category}.${pid}.view.tmp`)
    await fs.copyFile(storePath(category, g), tmp); await fs.fsync(tmp); await fs.rename(tmp, view)
  }
  async function materialize(category: SnapshotCategory, pointer: Pointer) {
    await copyView(category, pointer.current, join(out, 'current', `${category}.json`))
    const previousView = join(out, 'previous', `${category}.json`)
    if (pointer.previous) await copyView(category, pointer.previous, previousView); else await fs.rm(previousView, { force: true })
    await fs.fsync(join(out, 'current')).catch(() => undefined); await fs.fsync(join(out, 'previous')).catch(() => undefined)
  }
  async function reconcile(category: SnapshotCategory) {
    const found = await readPointer(category)
    if (!found) return
    const same = async (view: string, g: Generation | null) => { try { return g ? fileSha(await fs.readFile(view, 'utf8')) === g.file : false } catch { return !g } }
    if (!(await same(join(out, 'current', `${category}.json`), found.pointer.current)) || !(await same(join(out, 'previous', `${category}.json`), found.pointer.previous))) await materialize(category, found.pointer)
  }

  async function syncOne(category: SnapshotCategory): Promise<CategoryResult> {
    const fetchedAt = now().toISOString()
    let detailed: Awaited<ReturnType<typeof fetchGovernmentRegistryDetailed>>
    try { detailed = await fetchGovernmentRegistryDetailed(category, fetcher) }
    catch (error) { const stage = error instanceof GovernmentSourceError && SAFE_STAGES.has(error.stage) ? error.stage : 'unexpected'; return { category, ok: false, stage } }
    if (detailed.records.length === 0) return { category, ok: false, stage: 'empty' } // an empty registry is never published
    // Shrink guard compares with the previous GOOD snapshot (validated; a corrupt old file is not a baseline).
    const found = (await readPointer(category)) ?? (await bootstrap(category).then((pointer) => pointer && { pointer, raw: '' }).catch(() => null))
    const old = found?.pointer ?? null
    if (old && !options.acceptShrink) {
      const oldText = await readGeneration(category, old.current)
      const oldCount = oldText ? (JSON.parse(oldText) as { records: unknown[] }).records.length : 0
      if (detailed.records.length < oldCount * SYNC_SHRINK_WARN_RATIO) return { category, ok: false, stage: 'shrink' }
    }
    const snapshot = await buildSnapshot(category, detailed.records, { rawRows: detailed.rawRows, upstreamFetchedAt: fetchedAt, publishedAt: now().toISOString() })
    const text = JSON.stringify(snapshot)
    if (utf8Bytes(text) > SNAPSHOT_MAX_BYTES) return { category, ok: false, stage: 'snapshot_too_large' } // same limit the website reader enforces
    const generation: Generation = { file: fileSha(text), snapshotVersion: snapshot.manifest.snapshotVersion, upstreamFetchedAt: fetchedAt }
    const tmp = join(staging, `${category}.${pid}.tmp`), tmpPointer = join(staging, `${category}.${pid}.state.tmp`)
    const pointer: Pointer = { current: generation, previous: old && old.current.file !== generation.file ? old.current : old?.previous ?? null }
    let committed = false
    try {
      await fs.writeFile(tmp, text); await fs.fsync(tmp)
      // Self-check: the bytes that will be published are re-read and pass the SAME shared validation the website applies.
      const check = await validateSnapshotText(await fs.readFile(tmp, 'utf8'), category, now())
      if (!check.ok) { await fs.rm(tmp, { force: true }); return { category, ok: false, stage: check.reason === 'size' ? 'snapshot_too_large' : 'self_check_failed' } }
      await fs.rename(tmp, storePath(category, generation)) // immutable generation: invisible until the pointer names it
      await fs.writeFile(tmpPointer, JSON.stringify(pointer)); await fs.fsync(tmpPointer)
      await fs.rename(tmpPointer, statePath(category)); committed = true // the single commit point for current AND previous
      await fs.fsync(join(out, 'state')).catch(() => undefined)
      await materialize(category, pointer)
    } catch {
      // Roll back to the previous pointer (best effort). Whatever happens here, both views stay complete valid snapshots,
      // and the next run's reconcile() re-derives them from the pointer.
      if (committed) {
        try { if (found?.raw) { const back = join(staging, `${category}.${pid}.rollback.tmp`); await fs.writeFile(back, found.raw); await fs.rename(back, statePath(category)) } else if (old) { await fs.writeFile(tmpPointer, JSON.stringify(old)); await fs.rename(tmpPointer, statePath(category)) } else await fs.rm(statePath(category), { force: true }); if (old) await materialize(category, old) } catch { /* reconcile repairs */ }
      }
      await fs.rm(tmp, { force: true }).catch(() => undefined); await fs.rm(tmpPointer, { force: true }).catch(() => undefined)
      return { category, ok: false, stage: 'write_failed' }
    }
    // Drop generations no longer referenced (best effort; never affects correctness).
    try { for (const name of await fs.readdir(join(out, 'store', category))) if (name !== `${pointer.current.file}.json` && name !== `${pointer.previous?.file}.json`) await fs.rm(join(out, 'store', category, name), { force: true }) } catch { /* ignore */ }
    return { category, ok: true, records: snapshot.manifest.records, rawRows: snapshot.manifest.rawRows, snapshotVersion: snapshot.manifest.snapshotVersion, fileSha256: generation.file }
  }
}

/** Reads the COMMITTED current generation of a category (state pointer -> immutable store file), re-validating it with the
 *  shared rules. Used by the publisher so it can only ever publish what the sync already validated and committed. */
export async function loadCommittedSnapshot(outDir: string, category: SnapshotCategory, now: Date, fs: SyncFs = realFs): Promise<{ text: string; file: string; snapshotVersion: string; upstreamFetchedAt: string } | null> {
  try {
    const pointer = JSON.parse(await fs.readFile(join(outDir, 'state', `${category}.json`), 'utf8')) as Pointer
    const text = await fs.readFile(join(outDir, 'store', category, `${pointer.current.file}.json`), 'utf8')
    if (fileSha(text) !== pointer.current.file) return null
    const checked = await validateSnapshotText(text, category, now)
    return checked.ok ? { text, file: pointer.current.file, snapshotVersion: checked.snapshot.manifest.snapshotVersion, upstreamFetchedAt: checked.snapshot.manifest.upstreamFetchedAt } : null
  } catch { return null }
}

/** Catch-up scheduling helper: launchd is asked to run every hour and at login/boot (a powered-off Mac misses calendar slots),
 *  while this decides whether a run is actually due. A fully successful sync newer than `minHours` => skip (no upstream request).
 *  A failed or partial last run is never "fresh", so the next hourly tick retries (bounded: at most one attempt per tick). */
export async function syncIsFresh(outDir: string, now: Date, minHours: number, fs: SyncFs = realFs): Promise<boolean> {
  try {
    const status = JSON.parse(await fs.readFile(join(outDir, 'sync-status.json'), 'utf8')) as { finishedAt?: string; results?: { ok?: boolean }[] }
    const finished = Date.parse(status.finishedAt ?? '')
    if (!Number.isFinite(finished) || finished > now.getTime() + 5 * 60_000) return false
    if (!Array.isArray(status.results) || status.results.length < SNAPSHOT_CATEGORIES.length || !status.results.every((r) => r.ok === true)) return false
    return now.getTime() - finished < minHours * 3_600_000
  } catch { return false }
}
