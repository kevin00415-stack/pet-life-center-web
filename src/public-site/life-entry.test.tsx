import { afterEach, expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import W1Website from './W1Website'
import { lifeSearchPath, navigation, resolveRoute, searchEntryLocale } from './routes'
import { parseSearchQuery } from './search-contract'
afterEach(() => vi.unstubAllEnvs())
test('Life reuses the category-neutral public search route and header entry', () => {
  vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED', 'true')
  expect(lifeSearchPath).toBe('/search')
  expect(resolveRoute(lifeSearchPath).key).toBe('search')
  expect(navigation).toContain('search')
  const html = renderToStaticMarkup(<W1Website pathname={lifeSearchPath}/>)
  expect(html).toContain('role="search"')
  expect(html).toContain('href="/search" aria-current="page"')
  expect(parseSearchQuery('').category).toBe('')
})
test.each(['park', 'pet-boarding', 'pet-friendly-stay', 'sos'])('preserves %s and country scope rules', category => {
  const suffix = category === 'sos' ? '&scope=admin1&admin1=臺北市' : '&scope=country'
  expect(parseSearchQuery('?countryCode=TW&category='+category+suffix)).toMatchObject({category, countryCode:'TW', invalid:false})
  expect(parseSearchQuery('?countryCode=JP&category='+category).invalid).toBe(true)
})
test('optional locale query respects enabled locales and explicit paths', () => {
  expect(searchEntryLocale('/search', '?locale=en-US', 'zh-TW')).toBe('en-US')
  expect(searchEntryLocale('/zh-TW/search', '?locale=en-US', 'zh-TW')).toBe('zh-TW')
  for (const query of ['?locale=ja-JP', '?locale=en-US&locale=zh-TW', '?locale=evil']) expect(searchEntryLocale('/search', query, 'zh-TW')).toBe('zh-TW')
  vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED', 'true')
  const html = renderToStaticMarkup(<W1Website pathname="/search?locale=en-US&countryCode=TW&category=park"/>)
  expect(html).toContain('action="/en-US/search"')
  expect(html).toContain('name="countryCode" value="TW"')
  expect(html).toContain('value="park" selected=""')
})
test('public search release gate remains closed when disabled', () => {
  vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED', 'false')
  expect(renderToStaticMarkup(<W1Website pathname="/search"/>)).not.toContain('role="search"')
})
