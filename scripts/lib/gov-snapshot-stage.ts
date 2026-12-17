// Build-time gate: copies validated snapshots into the website build output. An invalid snapshot FAILS the build (a bad
// file is never shipped). A missing/expired one only warns for ordinary builds; a release build (`required: true`, set by
// GOV_SNAPSHOT_REQUIRED=1) fails instead, because "build succeeded" must not be mistaken for "search works".
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { resolve } from 'node:path'
import { SNAPSHOT_MAX_BYTES, SNAPSHOT_CATEGORIES, snapshotFreshness, validateSnapshotText } from '../../functions/api/places/gov-snapshot-contract'

export async function stageGovernmentSnapshots(inputDir: string, outputDir: string, now = new Date(), warn: (message: string) => void = console.warn, options: { required?: boolean } = {}) {
  const staged: string[] = []
  const problem = (message: string) => { if (options.required) throw new Error(`gov-snapshot ${message}; release build refused`); warn(`[gov-snapshot] ${message}`) }
  for (const category of SNAPSHOT_CATEGORIES) {
    const source = resolve(inputDir, `${category}.json`)
    // Release archives are compressed in Git. Prefer fresh plain files supplied by the sync tool.
    const compressed = source + '.gz'
    const plain = existsSync(source)
    if (!plain && !existsSync(compressed)) { problem(`${category}: no snapshot file; search will report snapshot_missing`); continue }
    const raw = plain ? readFileSync(source, 'utf8') : gunzipSync(readFileSync(compressed), { maxOutputLength: SNAPSHOT_MAX_BYTES }).toString('utf8')
    // Same shared validation (size in UTF-8 bytes, fields, dates, license, hashes) as the producer and the reader.
    const checked = await validateSnapshotText(raw, category, now)
    if (!checked.ok) throw new Error(`gov-snapshot ${category}: rejected (${checked.reason}); refusing to build`)
    if (snapshotFreshness(checked.snapshot.manifest, now).status === 'expired') problem(`${category}: older than 7 days at build time; the site will report it unavailable`)
    mkdirSync(resolve(outputDir, 'gov-snapshots'), { recursive: true })
    writeFileSync(resolve(outputDir, 'gov-snapshots', `${category}.json`), raw)
    staged.push(category)
  }
  return staged
}
