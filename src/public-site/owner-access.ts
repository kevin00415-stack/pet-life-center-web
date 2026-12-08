export interface OwnerIdentity { email: string; role: 'admin'; expiresAt: number; csrfToken: string }
// API calls use the host-only session cookie; OAuth navigation is explicit and separate.
export const ownerRequestOptions = { credentials: 'same-origin', redirect: 'error', cache: 'no-store', headers: { 'X-Requested-With': 'XMLHttpRequest' } } as const
export class OwnerAccessError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}
export async function ownerResponse(response: Response) {
  if (!response.ok) {
    const message = response.status === 401 ? '登入已失效或尚未登入，請重新登入。' : response.status === 403 ? '此帳號沒有廣告管理權限，或請求來源不符。' : ''
    const data = await response.json().catch(() => null)
    throw new OwnerAccessError(response.status, message || (typeof data?.error === 'string' ? data.error : '管理服務暫時無法使用，草稿已保留。'))
  }
  try { return await response.json() } catch { throw new OwnerAccessError(503, '管理者登入尚未接通；目前僅可本機預覽。') }
}
export function parseOwnerIdentity(data: unknown): OwnerIdentity {
  const value = data as { authenticated?: unknown; user?: Partial<OwnerIdentity> } | null
  if (value?.authenticated !== true || value.user?.role !== 'admin' || typeof value.user.email !== 'string'
    || !Number.isSafeInteger(value.user.expiresAt) || value.user.expiresAt! <= Date.now()
    || value.user.expiresAt! > Date.now() + 930_000
    || typeof value.user.csrfToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value.user.csrfToken)) throw new OwnerAccessError(401, '登入狀態無效，請重新登入。')
  return value.user as OwnerIdentity
}
