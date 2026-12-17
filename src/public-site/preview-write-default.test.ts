import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

// V1.3.5-2: previews bind real data stores today; until isolated databases are approved, previews must not write by default.
const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8')) as { vars: Record<string, string>; env?: { production?: { vars?: Record<string, string> } } }

describe('preview environment defaults (config only; no cloud resource is created by this change)', () => {
  test('advertising and merchant/provider writes are off by default in the preview configuration', () => {
    expect(config.vars.ADS_PREVIEW_WRITE_ENABLED).toBe('false'); expect(config.vars.PROVIDER_WRITES_ENABLED).toBe('false')
  })
  test('paid Google places search stays hard-off in preview and production', () => {
    expect(config.vars.PLACES_ENABLED).toBe('false'); expect(config.env?.production?.vars?.PLACES_ENABLED).toBe('false')
  })
  test('no Google or other map API key is configured in the repository config', () => {
    expect(readFileSync('wrangler.jsonc', 'utf8')).not.toMatch(/AIza|GOOGLE_MAPS|MAPS_API_KEY|GOOGLE_PLACES_API_KEY/i)
  })
})
