import type { AdsEnv } from './service'
import { json, previewConfigured } from './service'
import { GOOGLE_AUTHORIZATION, GOOGLE_TOKEN, GoogleUnavailable, encodeBytes, limitedJson, verifyGoogleToken } from './google-oidc'
import { googleConfiguration, cookie, readCookie, randomValue, validRandom, openCookie, sealCookie, LOGIN_COOKIE, SESSION_COOKIE, LOGIN_SECONDS, SESSION_SECONDS } from './google-session'

const unavailable = () => json({ error: 'Google 管理者登入尚未啟用；目前僅可本機預覽。', code: 'auth_not_configured' }, 503)
function clearTransaction(response: Response) {
  response.headers.append('Set-Cookie', cookie(LOGIN_COOKIE, '', 0))
  response.headers.set('Referrer-Policy', 'no-referrer')
  return response
}
export async function startGoogleLogin(request: Request, env: AdsEnv) {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)
  const config = googleConfiguration(env)
  if (!config || !previewConfigured(request, env)) return unavailable()
  const origin = request.headers.get('Origin')
  if ((origin !== null && origin !== config.origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') return json({ error: 'forbidden_origin' }, 403)
  const state = randomValue(), nonce = randomValue(), verifier = randomValue(), now = Date.now()
  const challenge = encodeBytes(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
  const transaction = await sealCookie(config, 'login', { state, nonce, verifier, iat: now, exp: now + LOGIN_SECONDS * 1000 })
  const location = new URL(GOOGLE_AUTHORIZATION)
  location.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: config.redirectUri,
    response_type: 'code', scope: 'openid email', state, nonce, code_challenge: challenge,
    code_challenge_method: 'S256', prompt: 'select_account' }).toString()
  return new Response(null, { status: 303, headers: { Location: location.href, 'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer', 'Set-Cookie': cookie(LOGIN_COOKIE, transaction, LOGIN_SECONDS) } })
}
export async function finishGoogleLogin(request: Request, env: AdsEnv) {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)
  const config = googleConfiguration(env)
  if (!config || !previewConfigured(request, env)) return clearTransaction(unavailable())
  const params = new URL(request.url).searchParams
  let nonce: string, verifier: string
  try {
    const transaction = await openCookie(config, 'login', readCookie(request, LOGIN_COOKIE))
    if (params.getAll('state').length !== 1 || !validRandom(params.get('state')) || params.get('state') !== transaction.state
      || !validRandom(transaction.nonce) || !validRandom(transaction.verifier)) throw Error('invalid_state')
    nonce = transaction.nonce; verifier = transaction.verifier
  } catch { return clearTransaction(json({ error: '登入要求已失效，請由管理頁面重新登入。', code: 'invalid_state' }, 403)) }
  if (params.has('error') || params.getAll('code').length !== 1 || !params.get('code') || params.get('code')!.length > 2048) {
    return clearTransaction(json({ error: 'Google 登入未完成，請返回管理頁面重試。', code: 'login_incomplete' }, 401))
  }
  let data: Record<string, unknown>
  try {
    // Code is single-use at Google; PKCE also binds its redemption to this browser transaction.
    data = await limitedJson(await fetch(GOOGLE_TOKEN, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: params.get('code')!, client_id: config.clientId, client_secret: config.clientSecret,
        redirect_uri: config.redirectUri, grant_type: 'authorization_code', code_verifier: verifier }) }))
  } catch { return clearTransaction(json({ error: 'Google 登入暫時無法完成，請重新登入。', code: 'oauth_unavailable' }, 503)) }
  try {
    if (typeof data.id_token !== 'string') throw Error('missing_id_token')
    const identity = await verifyGoogleToken(data.id_token, config.clientId, nonce)
    if (identity.email !== config.admin) return clearTransaction(json({ error: '此 Google 帳號沒有廣告管理權限。', code: 'forbidden' }, 403))
    const now = Date.now(), exp = Math.min(identity.expiresAt, now + SESSION_SECONDS * 1000)
    if (exp <= now) throw Error('expired')
    const session = await sealCookie(config, 'session', { email: identity.email, sub: identity.sub,
      csrf: randomValue(), iat: now, exp })
    // Discard Google access/refresh/ID tokens. Only a short-lived encrypted local session is kept.
    const response = new Response(null, { status: 303, headers: { Location: '/owner/ads/', 'Cache-Control': 'no-store' } })
    response.headers.append('Set-Cookie', cookie(SESSION_COOKIE, session, Math.floor((exp - now) / 1000)))
    return clearTransaction(response)
  } catch (error) {
    return clearTransaction(json({ error: '無法驗證 Google 登入，請重新登入。', code: error instanceof GoogleUnavailable ? 'auth_unavailable' : 'invalid_identity' }, error instanceof GoogleUnavailable ? 503 : 401))
  }
}
