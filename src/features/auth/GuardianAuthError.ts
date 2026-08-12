export type GuardianAuthErrorKind =
  | 'invalid_credentials'
  | 'email_not_confirmed'
  | 'network'
  | 'not_configured'
  | 'service_unavailable'
  | 'unknown'

type ErrorLike = Readonly<{ code?: unknown; message?: unknown; status?: unknown; name?: unknown }>

export function classifyGuardianAuthError(error: unknown): GuardianAuthErrorKind {
  if (!(error instanceof Error) && (typeof error !== 'object' || error === null)) return 'unknown'
  const value = error as ErrorLike
  const code = typeof value.code === 'string' ? value.code.toLowerCase() : ''
  const message = typeof value.message === 'string' ? value.message.toLowerCase() : ''
  const name = typeof value.name === 'string' ? value.name.toLowerCase() : ''
  const status = typeof value.status === 'number' ? value.status : undefined

  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) return 'email_not_confirmed'
  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) return 'invalid_credentials'
  if (message.includes('guardian-supabase-not-configured') || message.includes('guardian-supabase-project-mismatch') || message.includes('guardian-supabase-publishable-key-required')) return 'not_configured'
  if (name === 'typeerror' && (message.includes('fetch') || message.includes('network'))) return 'network'
  if (code.includes('network') || message.includes('failed to fetch') || message.includes('networkerror')) return 'network'
  if (status !== undefined && status >= 500) return 'service_unavailable'
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || status === 429) return 'service_unavailable'
  return 'unknown'
}
