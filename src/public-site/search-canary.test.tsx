import { afterEach, describe, expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import W1Website from './W1Website'

afterEach(() => vi.unstubAllEnvs())
describe('Canary public UI gate', () => {
  test.each([undefined, 'false', 'TRUE', '1', ''])('fails closed for flag %s on home, search and direct details', flag => {
    vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED', flag)
    for (const prefix of ['', '/zh-TW', '/en-US']) for (const suffix of ['', '/search?admin1=臺北市&category=hospital', '/places/ChIJ_TEST_PLACE?category=sos']) {
      const html = renderToStaticMarkup(<W1Website pathname={prefix + suffix || '/'}/>)
      expect(html).toContain('data-public-search-enabled="false"')
      expect(html).not.toContain('role="search"')
      expect(html).not.toContain('aria-busy=')
      expect(html).not.toContain('Loading details')
      expect(html).not.toContain('正在取得詳情')
    }
  })
  test('only explicit true enables the existing search entry', () => {
    vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED', 'true')
    // V1.3: the home carries one prominent doorway; the search form itself lives on the standalone /search/ page.
    const home = renderToStaticMarkup(<W1Website pathname="/"/>)
    expect(home).toContain('data-section="search"'); expect(home).toContain('href="/search"'); expect(home).not.toContain('role="search"')
    expect(renderToStaticMarkup(<W1Website pathname="/search"/>)).toContain('role="search"')
  })
})
