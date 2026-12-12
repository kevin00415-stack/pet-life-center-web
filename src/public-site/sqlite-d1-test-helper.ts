// TEST HELPER ONLY: an isolated in-memory SQLite (node:sqlite) exposing the minimal D1 contract used by provider-data.
// Never connects to Cloudflare D1 (preview or production).
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import type { Database, Statement, Value } from '../../functions/provider-data/database'
export function openIsolated(extraSql: string[] = [], rawSql: string[] = []): { db: Database; raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:')
  raw.exec('PRAGMA foreign_keys = ON')
  raw.exec(readFileSync('migrations/provider-data/0001_owned_providers.sql', 'utf8'))
  for (const f of extraSql) raw.exec(readFileSync(f, 'utf8'))
  for (const q of rawSql) raw.exec(q)
  const stmt = (sql: string, values: Value[] = []): Statement => ({
    bind: (...v: Value[]) => stmt(sql, v),
    first: async <T>() => (raw.prepare(sql).get(...values) as T | undefined) ?? null,
    all: async <T = Record<string, unknown>>() => ({ results: raw.prepare(sql).all(...values) as T[] }),
    run: async () => { const r = raw.prepare(sql).run(...values); return { results: [], meta: { changes: Number(r.changes) } } },
  })
  return { raw, db: { prepare: (sql: string) => stmt(sql), batch: async (list: Statement[]) => { const out = []; raw.exec('BEGIN'); try { for (const s of list) out.push(await s.run()); raw.exec('COMMIT') } catch (e) { raw.exec('ROLLBACK'); throw e } return out } } }
}
