import { useEffect, useState } from 'react'
import { guardianAuthService, type GuardianAuthState } from './GuardianAuthService'

const initialState: GuardianAuthState = {
  configured: guardianAuthService.isConfigured(),
  loading: guardianAuthService.isConfigured(),
}

export function useGuardianAuth() {
  const [state, setState] = useState<GuardianAuthState>(initialState)

  useEffect(() => {
    if (!guardianAuthService.isConfigured()) return
    let active = true
    let unsubscribe: () => void = () => undefined
    void guardianAuthService.getSession()
      .then((session) => {
        if (active) setState({ configured: true, loading: false, session: session || undefined, user: session?.user })
      })
      .catch(() => {
        if (active) setState({ configured: true, loading: false, error: 'guardian-auth-session-error' })
      })
    void guardianAuthService.subscribe((session) => {
      if (active) setState({ configured: true, loading: false, session: session || undefined, user: session?.user })
    }).then((cleanup) => {
      if (active) unsubscribe = cleanup
      else cleanup()
    })
    return () => { active = false; unsubscribe() }
  }, [])

  return state
}
