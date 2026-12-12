// Google Places paid-API cost guard (server side, fail closed).
// Hard monthly cap = 4500 outgoing Google requests; warning at 3600. This is a cost *limiter*, not a
// guarantee of zero charges: Google's free-usage terms/SKU pricing can change, other projects sharing the
// key are not counted, and the counter only sees requests made by this code.
export const GOOGLE_MONTHLY_HARD_CAP = 4500
export const GOOGLE_MONTHLY_WARN_AT = 3600

interface Statement { bind(...values: (string | number)[]): Statement; first<T>(): Promise<T | null>; run(): Promise<unknown> }
export interface QuotaDb { prepare(sql: string): Statement }
export type QuotaDecision = { ok: true; count: number; warned: boolean } | { ok: false; reason: 'cap_reached' | 'counter_anomaly' | 'counter_unavailable' | 'background_request' | 'forbidden_field' }

// Google bills/resets by calendar month in Pacific time; using it (not UTC) never resets earlier than Google.
export function billingMonth(now = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit' }).formatToParts(now)
  return `${p.find(x => x.type === 'year')!.value}-${p.find(x => x.type === 'month')!.value}`
}

// Field-mask allowlist: Text Search Essentials/Pro fields only. Phone, opening hours, website, payment,
// rating, price level, reviews and other Enterprise/Atmosphere fields are rejected before any request is made.
const ALLOWED_FIELDS = new Set(['id', 'displayName', 'formattedAddress', 'addressComponents', 'location', 'types', 'businessStatus', 'attributions'])
export function fieldMaskAllowed(mask: string) {
  const fields = mask.split(',').map(f => f.trim().replace(/^places\./, ''))
  return fields.length > 0 && fields.every(f => ALLOWED_FIELDS.has(f))
}

// Background/speculative requests (prefetch, prerender) must never reach the paid API.
export function userInitiated(request: Request) {
  const purpose = `${request.headers.get('Purpose') ?? ''} ${request.headers.get('Sec-Purpose') ?? ''}`.toLowerCase()
  return !/prefetch|prerender/.test(purpose)
}

const log = (level: 'warn' | 'error', event: string, data: Record<string, unknown>) =>
  console[level](JSON.stringify({ scope: 'google-places-quota', event, ...data }))

/** Atomically reserve one Google request. The UPDATE only succeeds while count < cap, so the
 *  stored counter can never exceed the cap even under concurrent requests. */
export async function reserveGoogleRequest(db: QuotaDb | undefined, now = new Date()): Promise<QuotaDecision> {
  if (!db) return { ok: false, reason: 'counter_unavailable' }
  const month = billingMonth(now)
  try {
    const row = await db.prepare(
      'INSERT INTO google_api_usage (month, count) VALUES (?, 1) ON CONFLICT(month) DO UPDATE SET count = count + 1 WHERE count >= 0 AND count < ? RETURNING count'
    ).bind(month, GOOGLE_MONTHLY_HARD_CAP).first<{ count: number }>()
    if (row === null) {
      // No row returned: either the cap was reached, or the stored value is abnormal (negative / non-integer / > cap).
      const cur = await db.prepare('SELECT count FROM google_api_usage WHERE month = ?').bind(month).first<{ count: number }>()
      if (cur && Number.isSafeInteger(cur.count) && cur.count >= GOOGLE_MONTHLY_HARD_CAP && cur.count === GOOGLE_MONTHLY_HARD_CAP) {
        log('error', 'cap_reached', { month, cap: GOOGLE_MONTHLY_HARD_CAP }); return { ok: false, reason: 'cap_reached' }
      }
      log('error', 'counter_anomaly', { month, stored: cur?.count ?? null }); return { ok: false, reason: 'counter_anomaly' }
    }
    const count = row.count
    if (!Number.isSafeInteger(count) || count < 1 || count > GOOGLE_MONTHLY_HARD_CAP) {
      log('error', 'counter_anomaly', { month, returned: String(count) }); return { ok: false, reason: 'counter_anomaly' }
    }
    const warned = count >= GOOGLE_MONTHLY_WARN_AT
    if (count === GOOGLE_MONTHLY_WARN_AT) log('warn', 'warn_threshold_reached', { month, count, warnAt: GOOGLE_MONTHLY_WARN_AT, cap: GOOGLE_MONTHLY_HARD_CAP })
    else if (warned && count % 100 === 0) log('warn', 'above_warn_threshold', { month, count, cap: GOOGLE_MONTHLY_HARD_CAP })
    return { ok: true, count, warned }
  } catch (error) {
    log('error', 'counter_unavailable', { month, message: error instanceof Error ? error.message : 'unknown' })
    return { ok: false, reason: 'counter_unavailable' }
  }
}
