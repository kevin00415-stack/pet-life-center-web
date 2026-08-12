import type { Session, User } from '@supabase/supabase-js'
import { getGuardianSupabaseClient, isGuardianSupabaseConfigured } from '../../platform/supabase/client'

export const guardianAuthProviders = ['email_password', 'google', 'apple', 'phone_otp'] as const
export type GuardianAuthProvider = typeof guardianAuthProviders[number]

export const guardianAuthCapabilities = {
  email_password: 'enabled',
  google: 'reserved',
  apple: 'reserved',
  phone_otp: 'reserved',
} as const satisfies Record<GuardianAuthProvider, 'enabled' | 'reserved'>

export type GuardianAuthState = Readonly<{
  configured: boolean
  loading: boolean
  user?: User
  session?: Session
  error?: string
}>

export class GuardianAuthService {
  isConfigured() { return isGuardianSupabaseConfigured() }

  async getSession() {
    const client = await getGuardianSupabaseClient()
    const { data, error } = await client.auth.getSession()
    if (error) throw error
    return data.session
  }

  async signIn(email: string, password: string) {
    const client = await getGuardianSupabaseClient()
    const { data, error } = await client.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
    if (error) throw error
    return data.session
  }

  async signUp(email: string, password: string) {
    const client = await getGuardianSupabaseClient()
    const { data, error } = await client.auth.signUp({ email: email.trim().toLowerCase(), password })
    if (error) throw error
    return data
  }

  async signOut() {
    const client = await getGuardianSupabaseClient()
    const { error } = await client.auth.signOut()
    if (error) throw error
  }

  async subscribe(onSession: (session: Session | null) => void) {
    const client = await getGuardianSupabaseClient()
    const { data } = client.auth.onAuthStateChange((_event, session) => onSession(session))
    return () => data.subscription.unsubscribe()
  }
}

export const guardianAuthService = new GuardianAuthService()
