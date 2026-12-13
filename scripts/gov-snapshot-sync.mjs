#!/usr/bin/env node
// Manual / launchd entry for the off-site government snapshot sync. Needs no credentials: it only reads public open data.
// Usage: node scripts/gov-snapshot-sync.mjs [--out <dir>] [--accept-shrink] [--category hospital|pet-boarding]
// --min-interval-hours <n>: skip when the last FULLY successful sync is newer than n hours (catch-up scheduling, see docs).
// --publish-dir <dir>: after a successful sync, publish to an ISOLATED directory that simulates the cloud store (rehearsal only).
// Output stays on this machine (default ./.gov-snapshots-out, git-ignored). Publishing is a separate, explicitly approved step.
import { build } from 'vite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const value = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
const unknown = args.filter((a, i) => a.startsWith('--') && !['--out', '--accept-shrink', '--category', '--publish-dir', '--min-interval-hours'].includes(a))
if (unknown.length) { console.error(JSON.stringify({ scope: 'government-snapshot-sync', event: 'bad_arguments' })); process.exit(64) }
const outDir = resolve(value('--out') ?? '.gov-snapshots-out')
const category = value('--category')
if (category && !['hospital', 'pet-boarding'].includes(category)) { console.error(JSON.stringify({ scope: 'government-snapshot-sync', event: 'bad_category' })); process.exit(64) }

const minHours = value('--min-interval-hours') === undefined ? 0 : Number(value('--min-interval-hours'))
if (!Number.isFinite(minHours) || minHours < 0 || minHours > 168) { console.error(JSON.stringify({ scope: 'government-snapshot-sync', event: 'bad_arguments' })); process.exit(64) }

const work = mkdtempSync(join(tmpdir(), 'gov-sync-'))
try {
  await build({ configFile: false, logLevel: 'silent', build: { ssr: resolve('scripts/lib/gov-snapshot-sync-core.ts'), outDir: work, emptyOutDir: true, rollupOptions: { output: { entryFileNames: 'core.mjs', format: 'es' } } }, ssr: { noExternal: true } })
  const core = await import(pathToFileURL(join(work, 'core.mjs')).href)
  if (minHours > 0 && !category && await core.syncIsFresh(outDir, new Date(), minHours)) { console.info(JSON.stringify({ scope: 'government-snapshot-sync', event: 'fresh_skip' })); process.exit(0) }
  const result = await core.runGovernmentSnapshotSync({ outDir, acceptShrink: flag('--accept-shrink'), categories: category ? [category] : undefined, pid: process.pid })
  process.exitCode = result.exitCode
  const publishDir = value('--publish-dir')
  if (publishDir) {
    await build({ configFile: false, logLevel: 'silent', build: { ssr: resolve('scripts/lib/gov-snapshot-publish.ts'), outDir: work, emptyOutDir: false, rollupOptions: { output: { entryFileNames: 'publish.mjs', format: 'es' } } }, ssr: { noExternal: true } })
    const publish = await import(pathToFileURL(join(work, 'publish.mjs')).href)
    const published = await publish.publishSnapshots({ outDir, target: publish.directoryTarget(resolve(publishDir)), categories: category ? [category] : undefined })
    if (published.exitCode !== 0) process.exitCode = 1
  }
} finally { rmSync(work, { recursive: true, force: true }) }
