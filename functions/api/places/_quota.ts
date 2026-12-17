// Google Places paid-API cost guard (server side, fail closed).
// Hard monthly cap = 4500 outgoing Google requests; warning at 3600. This is a cost *limiter*, not a
// guarantee of zero charges: Google's free-usage terms/SKU pricing can change, other projects sharing the
// key are not counted, and the counter only sees requests made by this code.
// PHASE 1 KILL SWITCH (V1.2.4 round 2): paid Google Places requests are disabled in code, not only by config.
// Neither PLACES_ENABLED nor an API key can turn this on. The counter below is kept for future research and its
// month-boundary behaviour is NOT considered fully verified: re-enabling is blocked until that is independently proven.
export const GOOGLE_PAID_REQUESTS_ENABLED: boolean = false
export const GOOGLE_MONTHLY_HARD_CAP = 4500
export const GOOGLE_MONTHLY_WARN_AT = 3600

interface Statement { bind(...values: (string | number)[]): Statement; first<T>(): Promise<T | null>; run(): Promise<unknown> }
export interface QuotaDb { prepare(sql: string): Statement }
export type QuotaDecision = { ok: true; count: number; warned: boolean; month: string } | { ok: false; reason: 'cap_reached' | 'counter_anomaly' | 'counter_unavailable' | 'background_request' | 'forbidden_field' | 'month_boundary' }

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

// Log safety: fixed event codes, month keys, numbers and whitelisted classes only. Raw error messages and raw stored
// values (which could carry anything a database or a tampered row returns) are never written.
const SAFE_ERROR_CLASSES = new Set(['TimeoutError', 'AbortError', 'TypeError', 'RangeError', 'SyntaxError', 'Error'])
const errorClassOf = (error: unknown) => (error instanceof Error && SAFE_ERROR_CLASSES.has(error.name) ? error.name : 'Other')
const kindOf = (v: unknown) => v === null || v === undefined ? 'missing' : typeof v === 'number' ? (Number.isNaN(v) ? 'nan' : !Number.isInteger(v) ? 'non_integer' : v < 0 ? 'negative' : 'out_of_range') : 'non_number'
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
      log('error', 'counter_anomaly', { month, storedKind: kindOf(cur?.count) }); return { ok: false, reason: 'counter_anomaly' }
    }
    const count = row.count
    if (!Number.isSafeInteger(count) || count < 1 || count > GOOGLE_MONTHLY_HARD_CAP) {
      log('error', 'counter_anomaly', { month, returnedKind: kindOf(count) }); return { ok: false, reason: 'counter_anomaly' }
    }
    const warned = count >= GOOGLE_MONTHLY_WARN_AT
    if (count === GOOGLE_MONTHLY_WARN_AT) log('warn', 'warn_threshold_reached', { month, count, warnAt: GOOGLE_MONTHLY_WARN_AT, cap: GOOGLE_MONTHLY_HARD_CAP })
    else if (warned && count % 100 === 0) log('warn', 'above_warn_threshold', { month, count, cap: GOOGLE_MONTHLY_HARD_CAP })
    return { ok: true, count, warned, month }
  } catch (error) {
    log('error', 'counter_unavailable', { month, errorClass: errorClassOf(error) })
    return { ok: false, reason: 'counter_unavailable' }
  }
}

// ---- Month-boundary safety -------------------------------------------------------------------------
// A reservation is made for month M, but the HTTP request leaves later (after D1 round-trips). If the clock
// crosses the month boundary in between, the request would be billed to M+1 while counted in M. So:
//  1. no paid request is started within BOUNDARY_BLACKOUT_MS before a month ends (it could arrive after);
//  2. the month is re-read at the moment of dispatch (same tick as the send); a reservation made for a
//     different month is released and the request is re-reserved ONCE in the current month;
//  3. if the release fails the old month stays over-counted (the safe side) and the request is not sent twice.
export const BOUNDARY_BLACKOUT_MS = 5000
export function inBoundaryBlackout(t: Date) { return billingMonth(new Date(t.getTime() + BOUNDARY_BLACKOUT_MS)) !== billingMonth(t) }

async function releaseReservation(db: QuotaDb, month: string) {
  try { await db.prepare('UPDATE google_api_usage SET count = count - 1 WHERE month = ? AND count > 0 RETURNING count').bind(month).first<{ count: number }>() }
  catch (error) { log('error', 'release_failed', { month, errorClass: errorClassOf(error) }) }
}

/** Reserve + dispatch with the month of the reservation guaranteed to equal the month of the send. */
export async function dispatchGoogleRequest<T>(db: QuotaDb | undefined, send: () => Promise<T>, clock: () => Date = () => new Date()): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const t1 = clock()
    if (inBoundaryBlackout(t1)) throw new QuotaRefused('month_boundary')
    const reservation = await reserveGoogleRequest(db, t1)
    if (!reservation.ok) throw new QuotaRefused(reservation.reason)
    const t2 = clock() // read immediately before the send; nothing awaited between this check and send()
    if (billingMonth(t2) === reservation.month && !inBoundaryBlackout(t2)) return send()
    await releaseReservation(db!, reservation.month)
  }
  throw new QuotaRefused('month_boundary')
}
export class QuotaRefused extends Error { constructor(readonly reason: string) { super(reason) } }
