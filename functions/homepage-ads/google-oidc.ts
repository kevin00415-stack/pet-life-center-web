// Google endpoints are fixed: no discovery URLs or keys supplied by untrusted tokens.
export const GOOGLE_AUTHORIZATION = 'https://accounts.google.com/o/oauth2/v2/auth'
export const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token'
export const GOOGLE_KEYS = 'https://www.googleapis.com/oauth2/v3/certs'
export class GoogleUnavailable extends Error {}
export const encodeBytes = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export function decodeBytes(value: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw Error('invalid_encoding')
  const bytes = Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0))
  if (encodeBytes(bytes) !== value) throw Error('invalid_encoding')
  return bytes
}
export function parseObject(value: string): Record<string, unknown> {
  const data: unknown = JSON.parse(value)
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('invalid_object')
  return data as Record<string, unknown>
}
export async function limitedJson(response: Response): Promise<Record<string, unknown>> {
  if (!response.ok || !response.body) throw Error('provider_response')
  const reader = response.body.getReader(), chunks: Uint8Array[] = []
  let length = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    length += value.length
    if (length > 65536) { await reader.cancel(); throw Error('provider_response_limit') }
    chunks.push(value)
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  return parseObject(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
}
type GoogleKey = JsonWebKey & { kid: string }
let keyCache: { until: number; keys: Promise<GoogleKey[]> } | undefined
async function publicKeys() {
  if (keyCache && keyCache.until > Date.now()) return keyCache.keys
  const entry = { until: Date.now() + 60_000, keys: loadKeys() }
  keyCache = entry
  try { return await entry.keys } catch {
    if (keyCache === entry) keyCache = undefined
    throw new GoogleUnavailable()
  }
}
async function loadKeys(): Promise<GoogleKey[]> {
  const data = await limitedJson(await fetch(GOOGLE_KEYS, { redirect: 'error', signal: AbortSignal.timeout(4000) }))
  if (!Array.isArray(data.keys) || !data.keys.length || data.keys.length > 20) throw Error('invalid_keys')
  return data.keys
}
export async function verifyGoogleToken(token: string, clientId: string, nonce: string) {
  if (!token || token.length > 16384) throw Error('invalid_token')
  const parts = token.split('.')
  if (parts.length !== 3) throw Error('invalid_token')
  const object = (part: string) => parseObject(new TextDecoder('utf-8', { fatal: true }).decode(decodeBytes(part)))
  const header = object(parts[0]), claims = object(parts[1]), now = Math.floor(Date.now() / 1000)
  if (header.alg !== 'RS256' || (header.typ !== undefined && header.typ !== 'JWT')
    || typeof header.kid !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(header.kid)
    || header.crit !== undefined || header.jku !== undefined || header.x5u !== undefined
    || typeof claims.iss !== 'string' || !['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss)
    || claims.aud !== clientId || (claims.azp !== undefined && claims.azp !== clientId)
    || claims.nonce !== nonce || claims.email_verified !== true
    || typeof claims.sub !== 'string' || !/^[A-Za-z0-9_-]{1,255}$/.test(claims.sub)
    || typeof claims.email !== 'string' || claims.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(claims.email)
    || !Number.isSafeInteger(claims.iat) || !Number.isSafeInteger(claims.exp)
    || (claims.iat as number) > now + 30 || (claims.iat as number) < now - 300
    || (claims.exp as number) <= now || (claims.exp as number) <= (claims.iat as number)
    || (claims.exp as number) - (claims.iat as number) > 3900
    || (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || (claims.nbf as number) > now + 30))) throw Error('invalid_token')
  const keys = await publicKeys()
  const matches = keys.filter(key => key?.kid === header.kid && key.kty === 'RSA'
    && (key.alg === undefined || key.alg === 'RS256') && (key.use === undefined || key.use === 'sig'))
  if (matches.length !== 1 || !matches[0].n || decodeBytes(matches[0].n).length < 256) throw Error('invalid_key')
  const key = await crypto.subtle.importKey('jwk', matches[0], { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decodeBytes(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]))
    || (claims.exp as number) * 1000 <= Date.now()) throw Error('invalid_signature')
  return { email: (claims.email as string).toLowerCase(), sub: claims.sub as string, expiresAt: (claims.exp as number) * 1000 }
}
