import { BLANK_CODEPOINTS } from './eligibility-sql.mjs'
/**
 * Dedupe keys for self-registered merchants. The STRONG key keeps the floor/room, so two branches or two floors of one building are different
 * merchants; the STREET key drops floor/room and is only a flag for human review (never merges, never hides). Keys are sha256 hex, never public.
 */
const BLANK = new RegExp('[' + BLANK_CODEPOINTS.map(c => '\\u{' + c.toString(16) + '}').join('') + ']', 'gu')
const DIGITS: Record<string, string> = { 零: '0', 〇: '0', 一: '1', 二: '2', 三: '3', 四: '4', 五: '5', 六: '6', 七: '7', 八: '8', 九: '9' }
function cnNumber(s: string): string {
  if (/^\d+$/.test(s)) return String(Number(s))
  if (s === '十') return '10'
  const m = /^([一二三四五六七八九])?十([一二三四五六七八九])?$/.exec(s)
  if (m) return String((m[1] ? Number(DIGITS[m[1]]) : 1) * 10 + (m[2] ? Number(DIGITS[m[2]]) : 0))
  return s.length === 1 && DIGITS[s] ? DIGITS[s] : s
}
export function normalizeAddress(address: string): string {
  let a = address.normalize('NFKC').toLowerCase().replace(BLANK, '').replace(/[,，.。;；:：\-－‐–—_()（）\[\]【】]/g, '').replace(/台/g, '臺')
  a = a.replace(/(\d+|[零〇一二三四五六七八九十]+)(?:樓|層|f)/g, (_m, n: string) => cnNumber(n) + '樓')
  a = a.replace(/b(\d+)樓?/g, '地下$1樓').replace(/地下(\d+|[一二三四五六七八九十]+)(?:樓|層)?/g, (_m, n: string) => '地下' + cnNumber(n) + '樓')
  a = a.replace(/之(\d+|[一二三四五六七八九十]+)/g, (_m, n: string) => '之' + cnNumber(n))
  return a
}
export const normalizePhone = (phone: string): string => phone.normalize('NFKC').replace(/\D/g, '').replace(/^886/, '0')
/** Address up to and including the house number (號); floor / room / 之N are dropped. */
export function streetOf(normalized: string): string { const i = normalized.indexOf('號'); return i === -1 ? normalized : normalized.slice(0, i + 1) }
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(v => v.toString(16).padStart(2, '0')).join('')
export async function dedupeKeys(phone: string, address: string): Promise<{ strong: string; street: string }> {
  const a = normalizeAddress(address)
  return { strong: await sha(normalizePhone(phone) + '|' + a), street: await sha(streetOf(a)) }
}
