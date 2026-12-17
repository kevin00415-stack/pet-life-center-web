// Application-level rate limit for the government search API (V1.3.4 A01-A03).
// Counting key = HMAC(secret, ip | window); raw IPs and search text are never stored or logged.
// Failure policy (decision for operations to confirm): a broken counter store NEVER means "unlimited" and never causes a
// government download (visitors cannot trigger one at all). It degrades to a stricter in-isolate limiter instead.
export const GOV_LIMIT_PER_IP = 6          // demonstration values from the handoff, not a capacity promise
export const GOV_LIMIT_GLOBAL = 30
export const GOV_WINDOW_SECONDS = 60
export const GOV_COUNTER_TIMEOUT_MS = 1500 // a counter call that never settles is treated as a failure (-> stricter isolate limiter)
export const GOV_COUNTER_PREFIX = 'gov-search:'
/** Environments allowed to write the shared request_limits database (see V135-F02). */
export const GUARD_WRITE_SCOPES = ['production', 'isolated-preview']

export interface CounterStore { increment(key: string, window: number): Promise<number>; /** Deletes this feature's rows older than `beforeWindow` (bounded batch). Optional. */ cleanup?(beforeWindow: number): Promise<unknown> }
export interface D1Like { prepare(sql: string): { bind(...values: (string | number)[]): { first<T>(): Promise<T | null>; run(): Promise<unknown> } } }
export const GOV_CLEANUP_LIMIT = 200

/** Atomic counter on the existing request_limits table (same SQL pattern as guardian-ai). Needs a separately approved
 *  binding; nothing in this change creates or touches production D1. */
const d1Stores = new WeakMap<object, CounterStore>()
/** One store object per D1 binding object, so the per-store refusal memory below survives across requests in an isolate. */
export const d1CounterStore = (db: D1Like): CounterStore => { let store = d1Stores.get(db); if (!store) { store = createD1CounterStore(db); d1Stores.set(db, store) } return store }
const createD1CounterStore = (db: D1Like): CounterStore => ({
  async increment(key, window) {
    const row = await db.prepare('INSERT INTO request_limits (key, window, count) VALUES (?, ?, 1) ON CONFLICT(key,window) DO UPDATE SET count=count+1 RETURNING count').bind(key, window).first<{ count: number }>()
    if (!row || !Number.isSafeInteger(row.count) || row.count < 1) throw new Error('counter_invalid')
    return row.count
  },
  // Only this feature's rows (prefix), oldest windows first, bounded batch: never a table-wide delete, never unbounded work.
  cleanup: (beforeWindow) => db.prepare("DELETE FROM request_limits WHERE rowid IN (SELECT rowid FROM request_limits WHERE key LIKE 'gov-search:%' AND window < ? LIMIT ?)").bind(beforeWindow, GOV_CLEANUP_LIMIT).run(),
})

export const memoryCounterStore = (): CounterStore & { size(): number } => {
  const counts = new Map<string, number>()
  return {
    async increment(key, window) { const k = `${key}|${window}`; for (const old of counts.keys()) { if (Number(old.split('|')[1]) < window - 2) counts.delete(old) } const next = (counts.get(k) ?? 0) + 1; counts.set(k, next); return next },
    size: () => counts.size,
  }
}

const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)))
}

// Key derivation. With a configured secret the key is HMAC(secret, ip|window): not reversible from D1 contents.
// WITHOUT a secret two cases exist, and both are deliberate:
//  - shared counter store (D1): a per-isolate random salt would give every isolate its own buckets and silently defeat the
//    per-IP limit (Codex finding F06). A fixed label is used instead so all isolates share ONE bucket per IP, and the
//    missing secret is reported as a configuration error on every cold start. Release checklist: GOV_RATE_LIMIT_SECRET is mandatory.
//  - no shared store (in-isolate only): a random per-isolate salt (nothing is shared, nothing needs to match).
const UNSET_SECRET_LABEL = 'gov-search/unset-secret/v1'
let isolateSalt: string | undefined
const isolateSecret = () => (isolateSalt ??= [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''))
const isolateFallback = memoryCounterStore()
let secretWarned = false
const warnMissingSecret = () => { if (secretWarned) return; secretWarned = true; console.error(JSON.stringify({ scope: 'government-rate-limit', event: 'config_error', code: 'GOV_RATE_LIMIT_SECRET_missing' })) }

// Known-refused subjects are remembered per counter store (= per D1 binding) for the rest of their window, so a flood from one
// address stops costing D1 writes after its first refusal (Codex finding F07). Bounded; cleared when the window changes.
const BLOCKED_MAX = 5000
interface StoreMemory { window: number; blocked: Set<string>; lastCleanupWindow: number }
const memories = new WeakMap<CounterStore, StoreMemory>()
const memoryOf = (store: CounterStore) => { let m = memories.get(store); if (!m) { m = { window: -1, blocked: new Set(), lastCleanupWindow: -1 }; memories.set(store, m) } return m }
const markBlocked = (store: CounterStore, window: number, key: string) => { const m = memoryOf(store); if (m.window !== window) { m.window = window; m.blocked.clear() } if (m.blocked.size < BLOCKED_MAX) m.blocked.add(key) }
const isBlocked = (store: CounterStore, window: number, key: string) => { const m = memoryOf(store); return m.window === window && m.blocked.has(key) }
export const resetGovernmentRateLimitForTests = () => { secretWarned = false }

/** Trusted client address: ONLY Cloudflare's own header. X-Forwarded-For / X-Real-IP / Forwarded are client-controlled and ignored.
 *  A request without it is not exempt: it lands in one shared bucket. */
export const trustedClientAddress = (request: Request) => { const value = request.headers.get('CF-Connecting-IP')?.trim(); return value && value.length <= 64 ? value : 'unknown' }

export type LimitDecision = { ok: true; degraded: boolean } | { ok: false; retryAfter: number }
export async function checkGovernmentRateLimit(request: Request, deps: { store?: CounterStore; secret?: string; now?: Date; perIp?: number; global?: number; waitUntil?: (promise: Promise<unknown>) => void }): Promise<LimitDecision> {
  const now = deps.now ?? new Date(), window = Math.floor(now.getTime() / 1000 / GOV_WINDOW_SECONDS)
  const retryAfter = Math.max(1, (window + 1) * GOV_WINDOW_SECONDS - Math.floor(now.getTime() / 1000))
  const perIp = deps.perIp ?? GOV_LIMIT_PER_IP, global = deps.global ?? GOV_LIMIT_GLOBAL
  const ip = trustedClientAddress(request)
  if (deps.store && !deps.secret) warnMissingSecret()
  const secret = deps.secret || (deps.store ? UNSET_SECRET_LABEL : isolateSecret())
  const ipKey = GOV_COUNTER_PREFIX + 'ip:' + (await hmacHex(secret, `${ip}|${window}`)).slice(0, 32)
  const globalKey = GOV_COUNTER_PREFIX + 'global'
  if (deps.store && (isBlocked(deps.store, window, ipKey) || isBlocked(deps.store, window, globalKey))) return { ok: false, retryAfter } // no D1 write for an already-refused subject
  const bounded = <T,>(work: Promise<T>) => { let timer: ReturnType<typeof setTimeout>; return Promise.race([work, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('counter_timeout')), GOV_COUNTER_TIMEOUT_MS) })]).finally(() => clearTimeout(timer)) }
  const attempt = async (store: CounterStore, ipLimit: number, globalLimit: number, shared: boolean): Promise<LimitDecision> => {
    const ipCount = await (shared ? bounded(store.increment(ipKey, window)) : store.increment(ipKey, window))
    if (ipCount > ipLimit) { if (shared) markBlocked(store, window, ipKey); return { ok: false, retryAfter } }
    const globalCount = await (shared ? bounded(store.increment(globalKey, window)) : store.increment(globalKey, window))
    if (globalCount > globalLimit) { if (shared) markBlocked(store, window, globalKey); return { ok: false, retryAfter } }
    return { ok: true, degraded: false }
  }
  if (deps.store) {
    try {
      const decision = await attempt(deps.store, perIp, global, true)
      const memory = memoryOf(deps.store); if (memory.lastCleanupWindow < window) { memory.lastCleanupWindow = window; const cleanup = deps.store.cleanup?.(window - 2).catch(() => undefined); if (cleanup && deps.waitUntil) deps.waitUntil(cleanup) }
      return decision
    } catch { console.error(JSON.stringify({ scope: 'government-rate-limit', event: 'counter_unavailable' })) }
  }
  // Degraded mode: stricter, in-isolate, still bounded. Never "allow everything". This is an ISOLATE-level limit only:
  // it does not provide a globally consistent ceiling while the shared store is down (documented, tested).
  const decision = await attempt(isolateFallback, Math.max(1, Math.floor(perIp / 2)), Math.max(1, Math.floor(global / 2)), false)
  return decision.ok ? { ok: true, degraded: true } : decision
}
