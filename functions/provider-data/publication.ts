import type { Database, Value } from './database'
import { dedupeKeys } from './dedupe'
import { publicationAvailable, publicRow } from './public-read'

export async function changePublication(db: Database, actor: string, input: Record<string, unknown>) {
  if (!Number.isSafeInteger(input.version) || !['published', 'withdrawn', 'suspended'].includes(String(input.decision))) throw Error('input')
  if (input.decision === 'published' && input.dedupe_confirmed !== true) throw Error('input')
  if (!await publicationAvailable(db)) throw Error('publication_unavailable')
  const row = await db.prepare('SELECT * FROM providers WHERE id=?').bind(String(input.id)).first<Record<string, Value>>()
  if (!row || row.version !== input.version) throw Error('conflict')
  const at = new Date().toISOString(), statements = []
  if (input.decision === 'published') {
    if (row.publication_status === 'suspended' || row.verification_status !== 'verified' || row.claim_status !== 'verified' || row.duplicate_of !== null || !publicRow(row)) throw Error('conflict')
    const keys = await dedupeKeys(String(row.phone_owned ?? ''), String(row.address_owned))
    const duplicate = await db.prepare("SELECT id FROM providers WHERE id<>? AND publication_status='published' AND dedupe_key_strong=?").bind(String(input.id), keys.strong).first()
    if (duplicate) throw Error('conflict')
    // Key changes invalidate the verdict in SQL; publication is a separate write in the same transaction.
    statements.push(db.prepare("UPDATE providers SET dedupe_key_strong=?,dedupe_key_street=? WHERE id=? AND version=? AND publication_status<>'published'").bind(keys.strong, keys.street, String(input.id), Number(input.version)))
  }
  statements.push(db.prepare(`UPDATE providers SET publication_status=?,publication_changed_at=?,${input.decision === 'published' ? "dedupe_status='clear'," : ''}version=version+1,updated_at=? WHERE id=? AND version=?`).bind(String(input.decision), at, at, String(input.id), Number(input.version)))
  statements.push(db.prepare("INSERT INTO provider_verifications(id,provider_id,actor_id,action,source_kind,evidence,before_json,after_json,created_at) SELECT ?,?,?,?,'official',?,?,?,? WHERE EXISTS(SELECT 1 FROM providers WHERE id=? AND version=? AND updated_at=?)").bind(crypto.randomUUID(), String(input.id), actor, input.decision === 'published' ? 'publish' : String(input.decision), String(input.evidence), JSON.stringify(row), JSON.stringify({ publication_status: input.decision }), at, String(input.id), Number(input.version) + 1, at))
  let results
  try { results = await db.batch(statements) } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed: providers.dedupe_key_strong|publish_not_eligible/.test(error.message)) throw Error('conflict')
    throw error
  }
  if (!results[statements.length - 2].meta.changes) throw Error('conflict')
  return { status: input.decision, version: Number(input.version) + 1 }
}
