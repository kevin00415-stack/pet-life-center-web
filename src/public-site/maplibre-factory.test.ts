import { describe, expect, test } from 'vitest'
import { resolveMaplibreFactory } from './maplibre-factory'

// V135-F01 regression: in the production bundle the plugin registers `maplibreGL` on the CommonJS default / window.L, not on the ES namespace.
describe('maplibreGL factory lookup (V135-F01)', () => {
  const factory = () => ({})
  test('finds the factory on the ES namespace', () => { expect(resolveMaplibreFactory({ maplibreGL: factory }, undefined)).toBe(factory) })
  test('finds the factory on the default export when the namespace has none (the real bundle layout)', () => { expect(resolveMaplibreFactory({ default: { maplibreGL: factory } }, undefined)).toBe(factory) })
  test('finds the factory on window.L when only the global has it', () => { expect(resolveMaplibreFactory({}, { L: { maplibreGL: factory } })).toBe(factory) })
  test('namespace without any factory resolves to null so the caller shows the fallback, never throws a TypeError', () => {
    expect(resolveMaplibreFactory({}, undefined)).toBeNull(); expect(resolveMaplibreFactory(null, {})).toBeNull(); expect(resolveMaplibreFactory({ maplibreGL: 'nope' }, undefined)).toBeNull()
  })
})
