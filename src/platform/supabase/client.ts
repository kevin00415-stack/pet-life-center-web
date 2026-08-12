import type { SupabaseClient } from '@supabase/supabase-js'

export type GuardianSupabaseConfig = Readonly<{
  url: string
  publishableKey: string
  projectRef: 'snscpstnsgvhmyhmpxan'
}>

const PROJECT_REF = 'snscpstnsgvhmyhmpxan' as const
let clientPromise: Promise<SupabaseClient> | undefined

export function getGuardianSupabaseConfig(): GuardianSupabaseConfig | undefined {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !publishableKey) return undefined
  const parsed = new URL(url)
  if (parsed.protocol !== 'https:' || parsed.hostname !== `${PROJECT_REF}.supabase.co`) {
    throw new Error('guardian-supabase-project-mismatch')
  }
  if (!publishableKey.startsWith('sb_publishable_')) {
    throw new Error('guardian-supabase-publishable-key-required')
  }
  return { url: parsed.origin, publishableKey, projectRef: PROJECT_REF }
}
export function isGuardianSupabaseConfigured() {
  try { return Boolean(getGuardianSupabaseConfig()) }
  catch { return false }
}

export async function getGuardianSupabaseClient(): Promise<SupabaseClient> {
  const config = getGuardianSupabaseConfig()
  if (!config) throw new Error('guardian-supabase-not-configured')
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(config.url, config.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: { eventsPerSecond: 10 },
      },
    }),
  )
  return clientPromise
}
