import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ConfigEnv, UserConfig } from 'vite'
vi.mock('vite', async () => ({ ...await vi.importActual<typeof import('vite')>('vite'), loadEnv: () => ({}) }))
import websiteConfig from '../../vite.website.config'
const resolve = () => (websiteConfig as (env: ConfigEnv) => UserConfig)({ mode: 'production', command: 'build' })
afterEach(() => vi.unstubAllEnvs())
describe('canonical public website build', () => {
  it('keeps approved public Search enabled with no shell environment', () => {
    vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED', undefined)
    expect(resolve().define?.['import.meta.env.VITE_PUBLIC_SEARCH_ENABLED']).toBe('"true"')
  })
  it('preserves an explicit emergency/canary disable', () => {
    vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED', 'false')
    expect(resolve().define?.['import.meta.env.VITE_PUBLIC_SEARCH_ENABLED']).toBe('"false"')
  })
  it('rejects a mistyped setting instead of silently hiding Search', () => {
    vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED', 'TRUEE')
    expect(resolve).toThrow('VITE_PUBLIC_SEARCH_ENABLED must be true or false')
  })
})
