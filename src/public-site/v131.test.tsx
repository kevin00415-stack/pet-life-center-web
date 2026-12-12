import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test, vi } from 'vitest'
import { GovernmentAttribution } from './GoogleMapsAttribution'
import { SearchForm } from './SearchCenter'
import W1Website from './W1Website'
import { emptyQuery, governmentLicense, governmentSources } from './search-contract'
import { liveLocales } from './routes'

describe.each(liveLocales)('V1.3.1 structure (%s)', locale => {
  test('data-source notice is collapsible and still complete: every source link, the licence link and all four statements', () => {
    const html = renderToStaticMarkup(<GovernmentAttribution locale={locale} />)
    const [visible, rest] = html.split('<details')
    expect(visible).toContain('data-government-source'); expect(visible).toContain('sc-source-line')
    expect(rest).toContain('<summary>')
    const urls = new Set(Object.values(governmentSources).map(s => s.url))
    for (const url of urls) expect(rest).toContain(`href="${url.replaceAll('&', '&amp;')}"`)
    expect(rest).toContain(`href="${governmentLicense}"`)
    expect(rest).toContain('2026-11-30'); expect(rest.match(/<p>/g)!.length).toBeGreaterThanOrEqual(4)
    expect(html).not.toContain('<details open')
  })
  test('home has no search form, one prominent button to /search, and shortcuts that carry their category', () => {
    vi.stubEnv('VITE_PUBLIC_SEARCH_ENABLED', 'true')
    const html = renderToStaticMarkup(<W1Website pathname={locale === 'zh-TW' ? '/' : '/en-US'} />)
    const search = locale === 'zh-TW' ? '/search' : '/en-US/search'
    expect(html).not.toMatch(/role="search"|name="q"|name="category"|name="admin1"|sc-form/) // the only <form> left on home is the App-preview dialog's close button
    expect(html).toContain(`class="w2-button sc-entry-cta" href="${search}"`)
    for (const id of ['sos', 'hospital', 'pet-boarding', 'home-care', 'rescue-shelter', 'grooming', 'pet-friendly-stay', 'park']) expect(html).toContain(`href="${search}?category=${id}&amp;countryCode=TW&amp;scope=`)
    for (const section of ['hero', 'search', 'guardian']) expect(html).toContain(`data-section="${section}"`)
  })
  test('search form: city → district → category → keyword → location; district only appears with a city', () => {
    const none = renderToStaticMarkup(<SearchForm locale={locale} />)
    expect(none).not.toContain('name="district"')
    const withCity = renderToStaticMarkup(<SearchForm locale={locale} initial={{ ...emptyQuery, category: 'hospital', admin1: '臺北市', scope: 'admin1', district: '大安區' }} />)
    expect(withCity).toContain('name="district"'); expect(withCity).toContain('value="大安區"')
    expect(withCity).toContain('name="q"'); expect(withCity).toContain('sc-locate-button')
    const bad = renderToStaticMarkup(<SearchForm locale={locale} initial={{ ...emptyQuery, category: 'hospital', admin1: '臺北市', scope: 'admin1', district: '大安路' }} />)
    expect(bad).toContain('aria-invalid="true"'); expect(bad).toMatch(/<button class="w2-button sc-submit"[^>]*disabled/)
  })
})
