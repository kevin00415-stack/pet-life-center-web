// Mac -> cloud publish interface for validated government snapshots (V1.3.4 round 2).
// Purpose: update what the website serves WITHOUT redeploying the website. The website reads (a) the optional live store
// (a KV namespace bound as GOV_SNAPSHOTS) and (b) the snapshot deployed with the site; the freshest valid one wins, so the
// deployed copy is always the fail-safe baseline.
//
// Protocol (every step verified; the pointer write is the single commit):
//   1. load the COMMITTED, re-validated generation from the sync output (never anything else)
//   2. refuse an expired snapshot
//   3. PUT immutable blob  gov:v1:<category>:blob:<sha256>   (30 day TTL on the target if supported)
//   4. GET it back and compare SHA-256            -> mismatch = abort, pointer untouched
//   5. PUT pointer gov:v1:<category>:current {file, version, fetchedAt, previous}
//   6. GET pointer back and compare               -> mismatch = report failure (reader still validates the blob it names)
// A failure at any step leaves the previously published pointer, and therefore what visitors see, unchanged.
// No credential is read here: the caller injects a target. Logs/results contain fixed codes, counts and times only.
import { createHash } from 'node:crypto'
import * as nodeFs from 'node:fs/promises'
import { SNAPSHOT_CATEGORIES, SNAPSHOT_EXPIRED_AFTER_MS, kvBlobKey, kvPointerKey } from '../../functions/api/places/gov-snapshot-contract'
import type { PublishPointer, SnapshotCategory } from '../../functions/api/places/gov-snapshot-contract'
import { loadCommittedSnapshot } from './gov-snapshot-sync-core'

export interface PublishTarget {
  put(key: string, value: string, options?: { ttlSeconds?: number }): Promise<void>
  get(key: string): Promise<string | null>
}
export type PublishFailure = 'no_committed_snapshot' | 'expired' | 'put_blob_failed' | 'verify_blob_failed' | 'put_pointer_failed' | 'verify_pointer_failed'
export type PublishResult = { category: SnapshotCategory; ok: true; status: 'published' | 'unchanged'; file: string } | { category: SnapshotCategory; ok: false; stage: PublishFailure }
export const BLOB_TTL_SECONDS = 30 * 24 * 60 * 60
const sha = (text: string) => createHash('sha256').update(text).digest('hex')

export async function publishSnapshots(options: { outDir: string; target: PublishTarget; now?: () => Date; categories?: readonly SnapshotCategory[]; log?: (line: Record<string, unknown>) => void }): Promise<{ results: PublishResult[]; exitCode: 0 | 1 }> {
  const now = options.now ?? (() => new Date()), log = options.log ?? ((line) => console.info(JSON.stringify({ scope: 'government-snapshot-publish', ...line })))
  const results: PublishResult[] = []
  for (const category of options.categories ?? SNAPSHOT_CATEGORIES) {
    const result = await publishOne(category)
    results.push(result)
    log(result.ok ? { event: result.status, category } : { event: 'failed', category, stage: result.stage })
  }
  return { results, exitCode: results.every((r) => r.ok) ? 0 : 1 }

  async function publishOne(category: SnapshotCategory): Promise<PublishResult> {
    const committed = await loadCommittedSnapshot(options.outDir, category, now())
    if (!committed) return { category, ok: false, stage: 'no_committed_snapshot' }
    if (now().getTime() - Date.parse(committed.upstreamFetchedAt) >= SNAPSHOT_EXPIRED_AFTER_MS) return { category, ok: false, stage: 'expired' }
    let existing: PublishPointer | null = null
    try { const raw = await options.target.get(kvPointerKey(category)); existing = raw ? JSON.parse(raw) as PublishPointer : null } catch { existing = null }
    if (existing?.file === committed.file) return { category, ok: true, status: 'unchanged', file: committed.file }
    try { await options.target.put(kvBlobKey(category, committed.file), committed.text, { ttlSeconds: BLOB_TTL_SECONDS }) } catch { return { category, ok: false, stage: 'put_blob_failed' } }
    try { const back = await options.target.get(kvBlobKey(category, committed.file)); if (back === null || sha(back) !== committed.file) return { category, ok: false, stage: 'verify_blob_failed' } } catch { return { category, ok: false, stage: 'verify_blob_failed' } }
    const pointer: PublishPointer = { file: committed.file, snapshotVersion: committed.snapshotVersion, upstreamFetchedAt: committed.upstreamFetchedAt, previous: existing ? { file: existing.file, snapshotVersion: existing.snapshotVersion, upstreamFetchedAt: existing.upstreamFetchedAt } : null }
    const body = JSON.stringify(pointer)
    try { await options.target.put(kvPointerKey(category), body) } catch { return { category, ok: false, stage: 'put_pointer_failed' } }
    try { if ((await options.target.get(kvPointerKey(category))) !== body) return { category, ok: false, stage: 'verify_pointer_failed' } } catch { return { category, ok: false, stage: 'verify_pointer_failed' } }
    return { category, ok: true, status: 'published', file: committed.file }
  }
}

/** Isolated simulation target: a directory standing in for the cloud store. Used by tests and rehearsals; creates no cloud resource. */
export function directoryTarget(dir: string, fs = nodeFs): PublishTarget {
  const path = (key: string) => `${dir}/${encodeURIComponent(key)}`
  return {
    async put(key, value) { await fs.mkdir(dir, { recursive: true }); const tmp = `${path(key)}.tmp`; await fs.writeFile(tmp, value); await fs.rename(tmp, path(key)) },
    async get(key) { try { return await fs.readFile(path(key), 'utf8') } catch { return null } },
  }
}

/** Cloudflare KV REST target. NOT wired into the CLI and NEVER exercised against Cloudflare in this release: request shapes are
 *  verified only against an injected fetch. The token is passed in by the caller (e.g. from the macOS Keychain), is never logged,
 *  never written to a file and never part of an error message. */
export function kvRestTarget(config: { accountId: string; namespaceId: string; token: string; fetcher?: typeof fetch }): PublishTarget {
  const fetcher = config.fetcher ?? fetch
  const base = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(config.accountId)}/storage/kv/namespaces/${encodeURIComponent(config.namespaceId)}/values/`
  const headers = { Authorization: `Bearer ${config.token}` }
  return {
    async put(key, value, options) {
      const response = await fetcher(base + encodeURIComponent(key) + (options?.ttlSeconds ? `?expiration_ttl=${options.ttlSeconds}` : ''), { method: 'PUT', headers: { ...headers, 'Content-Type': 'text/plain' }, body: value, redirect: 'error' })
      if (!response.ok) throw new Error(`kv_put_${response.status}`)
    },
    async get(key) {
      const response = await fetcher(base + encodeURIComponent(key), { method: 'GET', headers, redirect: 'error' })
      if (response.status === 404) return null
      if (!response.ok) throw new Error(`kv_get_${response.status}`)
      return response.text()
    },
  }
}
