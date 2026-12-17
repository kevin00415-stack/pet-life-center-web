// Synthetic (non-real) registry rows in the exact raw MOA shapes, for the V1.3.4 snapshot tests.
import { governmentRecords } from '../../functions/api/places/search'
import { buildSnapshot } from '../../functions/api/places/gov-snapshot-contract'
import type { SnapshotCategory } from '../../functions/api/places/gov-snapshot-contract'
import { governmentSources } from './search-contract'

export const T0 = new Date('2026-12-13T00:00:00.000Z')
export const hospitalRows = (count: number, overrides: Record<string, unknown>[] = []) => Array.from({ length: count }, (_, i) => ({ 縣市: i % 2 ? '臺北市' : '新北市', 字號: `H-${i}`, 執照類別: '獸醫師', 狀態: '開業', 機構名稱: `測試動物醫院${i}`, 機構地址: `測試路${i}號`, 機構電話: '02-0000-0000', ...(overrides[i] ?? {}) }))
export const boardingRows = (count: number, validdate = '2027-12-31', overrides: Record<string, unknown>[] = []) => Array.from({ length: count }, (_, i) => ({ legaltype: i % 2 ? 'A010' : 'A020', legalname: `測試寵物旅館${i}`, legaladdress: `旅館路${i}號`, busitem: 'C', validnum: `B-${i}`, validdate, state_flag: 'N', ...(overrides[i] ?? {}) }))
export const responseFor = (rows: unknown[]) => new Response(JSON.stringify(rows), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } })
/** Fake government fetcher: serves the rows below, records every URL it is asked for. */
export const governmentFetcher = (rows: Partial<Record<SnapshotCategory, unknown[] | Response | Error>>) => {
  const calls: { url: string; headers: Record<string, string> }[] = []
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input); calls.push({ url, headers: Object.fromEntries(new Headers(init?.headers).entries()) })
    const category = (Object.keys(governmentSources) as string[]).find((key) => (governmentSources as Record<string, { endpoint?: string }>)[key].endpoint === url) as SnapshotCategory | undefined
    const value = category ? rows[category] : undefined
    if (value instanceof Error) throw value
    if (value instanceof Response) return value.clone()
    if (!value) return new Response('not found', { status: 404 })
    return responseFor(value)
  }) as typeof fetch
  return { fetcher, calls }
}
export const snapshotOf = async (category: SnapshotCategory, rows: unknown[], at = T0) => buildSnapshot(category, governmentRecords(rows, category, at), { rawRows: rows.length, upstreamFetchedAt: at.toISOString(), publishedAt: at.toISOString() })
