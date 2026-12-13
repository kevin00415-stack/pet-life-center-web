// Application-level rate limit for the government search API (V1.3.4 A01-A03).
// Counting key = HMAC(secret, ip | window); raw IPs and search text are never stored or logged.
// Failure policy (decision for operations to confirm): a broken counter store NEVER means "unlimited" and never causes a
// government download (visitors cannot trigger one at all). It degrades to a stricter in-isolate limiter instead.
export const GOV_LIMIT_PER_IP = 6          // demonstration values from the handoff, not a capacity promise
export const GOV_LIMIT_GLOBAL = 30
export const GOV_WINDOW_SECONDS = 60
export const GOV_COUNTER_PREFIX = 'gov-search:'

export interface CounterStore { increment(key: string, window: number): Promise<number> }
export interface D1Like { prepare(sql: string): { bind(...values: (string | number)[]): { first<T>(): Promise<T | null>; run(): Promise<unknown> } } }

/** Atomic counter on the existing request_limits table (same SQL pattern as guardian-ai). Needs a separately approved
 *  binding; nothing in this change creates or touches production D1. */
export const d1CounterStore = (db: D1Like): CounterStore => ({
  async increment(key, window) {
    const row = await db.prepare('INSERT INTO request_limits (key, window, count) VALUES (?, ?, 1) ON CONFLICT(key,window) DO UPDATE SET count=count+1 RETURNING count').bind(key, window).first<{ count: number }>()
    if (!row || !Number.isSafeInteger(row.count) || row.count < 1) throw new Error('counter_invalid')
    return row.count
  },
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

// Per-isolate random salt: used only when no server secret is configured, so a missing secret cannot take search down
// and cannot be guessed to craft bucket collisions.
let isolateSalt: string | undefined
const fallbackSecret = () => (isolateSalt ??= [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''))
const isolateFallback = memoryCounterStore()

/** Trusted client address: ONLY Cloudflare's own header. X-Forwarded-For / X-Real-IP / Forwarded are client-controlled and ignored.
 *  A request without it is not exempt: it lands in one shared bucket. */
export const trustedClientAddress = (request: Request) => { const value = request.headers.get('CF-Connecting-IP')?.trim(); return value && value.length <= 64 ? value : 'unknown' }

export type LimitDecision = { ok: true; degraded: boolean } | { ok: false; retryAfter: number }
export async function checkGovernmentRateLimit(request: Request, deps: { store?: CounterStore; secret?: string; now?: Date; perIp?: number; global?: number }): Promise<LimitDecision> {
  const now = deps.now ?? new Date(), window = Math.floor(now.getTime() / 1000 / GOV_WINDOW_SECONDS)
  const retryAfter = Math.max(1, (window + 1) * GOV_WINDOW_SECONDS - Math.floor(now.getTime() / 1000))
  const perIp = deps.perIp ?? GOV_LIMIT_PER_IP, global = deps.global ?? GOV_LIMIT_GLOBAL
  const ip = trustedClientAddress(request)
  const secret = deps.secret || fallbackSecret()
  const ipKey = GOV_COUNTER_PREFIX + 'ip:' + (await hmacHex(secret, `${ip}|${window}`)).slice(0, 32)
  const globalKey = GOV_COUNTER_PREFIX + 'global'
  const attempt = async (store: CounterStore, ipLimit: number, globalLimit: number): Promise<LimitDecision> => {
    const ipCount = await store.increment(ipKey, window)
    if (ipCount > ipLimit) return { ok: false, retryAfter }
    const globalCount = await store.increment(globalKey, window)
    return globalCount > globalLimit ? { ok: false, retryAfter } : { ok: true, degraded: false }
  }
  if (deps.store) {
    try { return await attempt(deps.store, perIp, global) }
    catch { console.error(JSON.stringify({ scope: 'government-rate-limit', event: 'counter_unavailable' })) }
  }
  // Degraded mode: stricter, in-isolate, still bounded. Never "allow everything".
  const decision = await attempt(isolateFallback, Math.max(1, Math.floor(perIp / 2)), Math.max(1, Math.floor(global / 2)))
  return decision.ok ? { ok: true, degraded: true } : decision
}
