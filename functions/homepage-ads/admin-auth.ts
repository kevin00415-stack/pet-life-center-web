import { json, previewConfigured } from './service'
import type { AdsEnv } from './service'
import { googleConfiguration, openCookie, readCookie, SESSION_COOKIE, validRandom } from './google-session'

export interface AdminIdentity { email: string; role: 'admin'; expiresAt: number; csrfToken: string }
type AuthResult = { identity: AdminIdentity; response?: never } | { response: Response; identity?: never }

export async function requireAdsAdmin(request: Request, env: AdsEnv): Promise<AuthResult> {
  const config = googleConfiguration(env)
  if (!config || !previewConfigured(request, env)) return { response: json({ error: 'Google 管理者登入尚未啟用；目前僅可本機預覽。', code: 'auth_not_configured' }, 503) }
  const origin = request.headers.get('Origin'), write = !['GET', 'HEAD'].includes(request.method)
  if ((origin !== null && origin !== config.origin) || (write && origin !== config.origin)
    || request.headers.get('Sec-Fetch-Site') === 'cross-site') {
    return { response: json({ error: '請由本站管理頁面操作。', code: 'forbidden_origin' }, 403) }
  }
  // Never accept Access assertions, raw Google ID tokens, bearer secrets, or client roles here.
  let session: Record<string, unknown>
  try {
    session = await openCookie(config, 'session', readCookie(request, SESSION_COOKIE))
    if (typeof session.email !== 'string' || typeof session.sub !== 'string'
      || !/^[A-Za-z0-9_-]{1,255}$/.test(session.sub) || !validRandom(session.csrf)) throw Error('invalid_session')
  } catch { return { response: json({ error: '請先使用指定的 Google 帳號登入。', code: 'unauthenticated' }, 401) } }
  // Re-evaluate the server allowlist on every request, including after configuration changes.
  if (session.email !== config.admin) return { response: json({ error: '此帳號沒有廣告管理權限。', code: 'forbidden' }, 403) }
  if (write && request.headers.get('X-Owner-CSRF') !== session.csrf) {
    return { response: json({ error: '安全驗證已失效，請重新登入。', code: 'forbidden_csrf' }, 403) }
  }
  return { identity: { email: session.email, role: 'admin', expiresAt: session.exp as number, csrfToken: session.csrf } }
}
