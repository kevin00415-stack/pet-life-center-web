// Build-time gate: copies validated snapshots into the website build output. An invalid snapshot FAILS the build (a bad
// file is never shipped); a missing one only warns (the API then answers 503 snapshot_missing, never an empty 200).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { SNAPSHOT_CATEGORIES, snapshotFreshness, validateSnapshot } from '../../functions/api/places/gov-snapshot-contract'

export async function stageGovernmentSnapshots(inputDir: string, outputDir: string, now = new Date(), warn: (message: string) => void = console.warn) {
  const staged: string[] = []
  for (const category of SNAPSHOT_CATEGORIES) {
    const source = resolve(inputDir, `${category}.json`)
    if (!existsSync(source)) { warn(`[gov-snapshot] ${category}: no snapshot file; search will report snapshot_missing`); continue }
    let parsed: unknown
    try { parsed = JSON.parse(readFileSync(source, 'utf8')) } catch { throw new Error(`gov-snapshot ${category}: file is not valid JSON; refusing to build`) }
    const checked = await validateSnapshot(parsed, category, now)
    if (!checked.ok) throw new Error(`gov-snapshot ${category}: rejected (${checked.reason}); refusing to build`)
    if (snapshotFreshness(checked.snapshot.manifest, now).status === 'expired') warn(`[gov-snapshot] ${category}: older than 7 days at build time; the site will report it unavailable`)
    mkdirSync(resolve(outputDir, 'gov-snapshots'), { recursive: true })
    writeFileSync(resolve(outputDir, 'gov-snapshots', `${category}.json`), JSON.stringify(checked.snapshot))
    staged.push(category)
  }
  return staged
}
