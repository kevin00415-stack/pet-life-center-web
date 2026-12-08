import type { AdsEnv } from './service'
import { googlePreviewOrigin } from './preview-origin'
import { decodeBytes, encodeBytes, parseObject } from './google-oidc'

export const SESSION_COOKIE = '__Host-guardian_ads_session'
export const LOGIN_COOKIE = '__Host-guardian_ads_login'
export const SESSION_SECONDS = 900
export const LOGIN_SECONDS = 300
export const randomValue = () => encodeBytes(crypto.getRandomValues(new Uint8Array(32)))
export const validRandom = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value)
export function googleConfiguration(env: AdsEnv) {
  try {
    if (env.ADS_AUTH_MODE !== 'google'
      || !/^[A-Za-z0-9_-]{10,200}\.apps\.googleusercontent\.com$/.test(env.ADS_GOOGLE_CLIENT_ID || '')
      || !/^[\x21-\x7e]{16,256}$/.test(env.ADS_GOOGLE_CLIENT_SECRET || '')
      || !validRandom(env.ADS_SESSION_SECRET) || decodeBytes(env.ADS_SESSION_SECRET).length !== 32) return null
    const list: unknown = JSON.parse(env.ADS_ADMIN_EMAILS || '')
    // Exactly one BOSS-selected account. No wildcard, domain, or multiple-user fallback.
    if (!Array.isArray(list) || list.length !== 1 || typeof list[0] !== 'string'
      || list[0].length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(list[0])) return null
    // One explicitly selected alias is shared by OAuth, host-only cookies and CSRF.
    // An immutable deployment URL is metadata only, never an alternate login origin.
    const origin = googlePreviewOrigin(env)
    if (!origin) return null
    const redirectUri = origin + '/api/owner/callback'
    if (env.ADS_GOOGLE_REDIRECT_URI !== undefined && env.ADS_GOOGLE_REDIRECT_URI !== redirectUri) return null
    return { clientId: env.ADS_GOOGLE_CLIENT_ID!, clientSecret: env.ADS_GOOGLE_CLIENT_SECRET!,
      redirectUri, origin, admin: list[0].toLowerCase(), secret: env.ADS_SESSION_SECRET }
  } catch { return null }
}
export type GoogleConfiguration = NonNullable<ReturnType<typeof googleConfiguration>>
export function readCookie(request: Request, name: string) {
  const source = request.headers.get('Cookie') || ''
  if (source.length > 16384) return null
  const values = source.split(';').map(value => value.trim()).filter(value => value.startsWith(name + '='))
  return values.length === 1 ? values[0].slice(name.length + 1) : null
}
export function cookie(name: string, value: string, age: number) {
  return `${name}=${value}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`
}
// AEAD binds each cookie to this exact origin, OAuth client, and purpose.
function additionalData(config: GoogleConfiguration, purpose: string) {
  return new TextEncoder().encode(JSON.stringify(['guardian-ads-v1', config.origin, config.clientId, purpose]))
}
async function encryptionKey(config: GoogleConfiguration) {
  return crypto.subtle.importKey('raw', decodeBytes(config.secret), 'AES-GCM', false, ['encrypt', 'decrypt'])
}
export async function sealCookie(config: GoogleConfiguration, purpose: 'login' | 'session', data: Record<string, unknown>) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: additionalData(config, purpose) },
    await encryptionKey(config), new TextEncoder().encode(JSON.stringify({ ...data, v: 1 })))
  return encodeBytes(iv) + '.' + encodeBytes(new Uint8Array(ciphertext))
}
export async function openCookie(config: GoogleConfiguration, purpose: 'login' | 'session', token: string | null) {
  if (!token || token.length > 3800) throw Error('invalid_cookie')
  const parts = token.split('.')
  if (parts.length !== 2 || decodeBytes(parts[0]).length !== 12) throw Error('invalid_cookie')
  const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decodeBytes(parts[0]), additionalData: additionalData(config, purpose) },
    await encryptionKey(config), decodeBytes(parts[1]))
  const data = parseObject(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  const maximum = (purpose === 'session' ? SESSION_SECONDS : LOGIN_SECONDS) * 1000
  if (data.v !== 1 || !Number.isSafeInteger(data.iat) || !Number.isSafeInteger(data.exp)
    || (data.iat as number) > Date.now() || (data.exp as number) <= Date.now()
    || (data.exp as number) <= (data.iat as number) || (data.exp as number) - (data.iat as number) > maximum) throw Error('expired_cookie')
  return data
}
