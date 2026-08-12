import { describe, expect, test } from 'vitest'
import { classifyGuardianAuthError } from './GuardianAuthError'

describe('Guardian Auth error classification', () => {
  test.each([
    [{ code: 'invalid_credentials', message: 'Invalid login credentials', status: 400 }, 'invalid_credentials'],
    [{ code: 'email_not_confirmed', message: 'Email not confirmed', status: 400 }, 'email_not_confirmed'],
    [new TypeError('Failed to fetch'), 'network'],
    [new Error('guardian-supabase-not-configured'), 'not_configured'],
    [{ code: 'over_request_rate_limit', message: 'rate limit', status: 429 }, 'service_unavailable'],
    [{ message: 'upstream unavailable', status: 503 }, 'service_unavailable'],
  ] as const)('maps %o to %s', (error, expected) => {
    expect(classifyGuardianAuthError(error)).toBe(expected)
  })

  test('fails safely for unknown values', () => {
    expect(classifyGuardianAuthError('no details')).toBe('unknown')
  })
})
