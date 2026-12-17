/** Remembers only UI state for "back keeps my search": which result was selected and where the page was scrolled.
 *  Never coordinates, location, query text or personal data; tab-scoped (session) storage; failures are silent. */
import { parseSearchQuery } from './search-contract'
/** Storage key from a FIXED prefix plus a one-way hash of the *validated* filter fields only (category, scope, country,
 *  city, district). The raw URL, keyword and any latitude/longitude/location-looking parameter never reach the key or value;
 *  an invalid query gets no key (nothing is stored). */
export function searchStateKey(search: string): string | null {
  let q
  try { q = parseSearchQuery(search) } catch { return null }
  if (q.invalid) return null
  // The keyword takes part ONLY as a one-way digest, so different keywords restore different state (no collisions on
  // selected result / scroll) while the text itself never appears in a key or value.
  const text = [q.category, q.scope, q.countryCode, q.admin1, q.district ?? '', (q.q ?? '').normalize('NFKC').trim().toLowerCase()].join('\u0001')
  return 'pl-search-ui-' + digest53(text).toString(36)
}
/** cyrb53: 53-bit non-cryptographic one-way digest (collision-resistant enough for a per-tab UI-state key). */
function digest53(str: string): number {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57
  for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677) }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}
/** One-time, idempotent removal of the OLD key family ('pl-search-state:' + raw URL). Touches nothing else; never throws. */
export const LEGACY_STATE_PREFIX = 'pl-search-state:'
export function clearLegacySearchState(): void {
  try {
    const doomed: string[] = []
    for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); if (k && k.startsWith(LEGACY_STATE_PREFIX)) doomed.push(k) }
    for (const k of doomed) sessionStorage.removeItem(k)
  } catch { /* storage disabled or blocked: nothing to clear, nothing breaks */ }
}
export interface SearchUiState { selectedId: string | null; scrollY: number }
const SAFE_ID = /^[\w.:-]{1,120}$/
export function readSearchState(key: string): SearchUiState | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (!raw || typeof raw !== 'object') return null
    const id = typeof raw.selectedId === 'string' && SAFE_ID.test(raw.selectedId) ? raw.selectedId : null
    const y = Number.isFinite(raw.scrollY) && raw.scrollY >= 0 && raw.scrollY < 1e6 ? Math.round(raw.scrollY) : 0
    return { selectedId: id, scrollY: y }
  } catch { return null }
}
export function writeSearchState(key: string, state: SearchUiState): void {
  try { sessionStorage.setItem(key, JSON.stringify({ selectedId: state.selectedId && SAFE_ID.test(state.selectedId) ? state.selectedId : null, scrollY: Math.max(0, Math.round(state.scrollY)) })) } catch { /* storage unavailable: state just isn't kept */ }
}
