/** Remembers only UI state for "back keeps my search": which result was selected and where the page was scrolled.
 *  Never coordinates, location, query text or personal data; tab-scoped (session) storage; failures are silent. */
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
