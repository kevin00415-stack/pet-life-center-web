import { afterEach, describe, expect, test, vi } from 'vitest'
import { LEGACY_STATE_PREFIX, clearLegacySearchState, readSearchState, searchStateKey, writeSearchState } from './search-state'

afterEach(() => vi.unstubAllGlobals())
const base = '?category=hospital&countryCode=TW&scope=country'
const stub = (seed: Record<string, string>) => {
  const m = new Map(Object.entries(seed))
  vi.stubGlobal('sessionStorage', {
    get length() { return m.size }, key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k),
  })
  return m
}

describe('round 3 — keyword never collides', () => {
  test('different keywords give different keys; same keyword gives the same key', () => {
    const a = searchStateKey(`${base}&q=${encodeURIComponent('動物醫院')}`)
    const b = searchStateKey(`${base}&q=${encodeURIComponent('美容')}`)
    expect(a).toBeTruthy(); expect(b).toBeTruthy(); expect(a).not.toBe(b)
    expect(searchStateKey(`${base}&q=${encodeURIComponent('動物醫院')}`)).toBe(a)
    expect(searchStateKey(`${base}&q=`)).not.toBe(a)
  })
  test('key and stored value hold no keyword, URL or coordinates', () => {
    const m = stub({})
    const key = searchStateKey(`${base}&q=${encodeURIComponent('動物醫院')}`)!
    writeSearchState(key, { selectedId: 'p1', scrollY: 120 })
    const dump = JSON.stringify([...m.entries()])
    for (const bad of ['動物', '醫院', 'hospital', 'countryCode', 'latitude', 'longitude', 'http', '?']) expect(dump).not.toContain(bad)
    expect(readSearchState(key)).toEqual({ selectedId: 'p1', scrollY: 120 })
  })
  test('location-bearing or invalid query stores nothing', () => {
    expect(searchStateKey(`${base}&q=x&latitude=25.03&longitude=121.56`)).toBeNull()
    expect(searchStateKey('?%zz') ?? '').not.toMatch(/zz|%/)
  })
})

describe('round 3 — legacy key cleanup', () => {
  test('removes only legacy keys, is idempotent', () => {
    const m = stub({ [`${LEGACY_STATE_PREFIX}?latitude=25&longitude=121`]: '{}', [`${LEGACY_STATE_PREFIX}b`]: '{}', other: '1', 'pl-search-ui-abc': '{}' })
    clearLegacySearchState(); clearLegacySearchState()
    expect([...m.keys()].sort()).toEqual(['other', 'pl-search-ui-abc'])
  })
  test('does not throw when storage is missing or throws', () => {
    vi.stubGlobal('sessionStorage', undefined)
    expect(() => clearLegacySearchState()).not.toThrow()
    vi.stubGlobal('sessionStorage', { get length(): number { throw new Error('denied') }, key() { throw new Error('denied') }, removeItem() { throw new Error('denied') }, getItem() { throw new Error('denied') }, setItem() { throw new Error('denied') } })
    expect(() => clearLegacySearchState()).not.toThrow()
    expect(() => writeSearchState('pl-search-ui-x', { selectedId: null, scrollY: 0 })).not.toThrow()
    expect(readSearchState('pl-search-ui-x')).toBeNull()
  })
})
