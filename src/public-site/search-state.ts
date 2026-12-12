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
  const text = [q.category, q.scope, q.countryCode, q.admin1, q.district ?? ''].join('|')
  let h = 2166136261
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0 }
  return 'pl-search-ui-' + h.toString(36)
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
