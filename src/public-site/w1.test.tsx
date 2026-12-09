import { governmentSources, governmentLicense } from './search-contract'
import { officialContactSources } from './official-contact-sources'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import W1Website from './W1Website'
import guardianPoster from './assets/guardian-os-poster.webp'
import { copy } from './copy'
import { downloads, footer, homeCtas, internalHref, liveLocales, localeSchema, navigation, resolveRoute, routes, storeLink } from './routes'

describe('W1 website routes and links', () => {
  test('has exactly the requested public routes and a seven-locale schema', () => {
    expect(Object.values(routes)).toEqual(['/guardian/ai', '/', '/guardian', '/guardian-local', '/guardian-care', '/guide', '/features', '/download', '/online', '/services', '/business', '/lost-pet', '/knowledge', '/support', '/privacy', '/terms', '/search', '/adoption'])
    expect(Object.keys(localeSchema)).toHaveLength(7)
    expect(new Set(Object.values(routes)).size).toBe(18)
    expect(footer).toHaveLength(17)
    for (const key of [...navigation, ...footer, ...homeCtas]) expect(routes[key]).toBeDefined()
  })
  for (const locale of liveLocales) for (const key of Object.keys(routes) as (keyof typeof routes)[]) {
    test(`${locale} ${key}: content, owner and every rendered link resolve`, () => {
      const path = internalHref(key, locale)
      expect(resolveRoute(path)).toEqual({ key, locale })
      expect(resolveRoute(`${path === '/' ? '' : path}/`)).toEqual({ key, locale })
      const html = renderToStaticMarkup(<W1Website pathname={path} />)
      expect(html).toContain(key === 'search' ? (locale === 'zh-TW' ? '搜尋結果' : 'Search results') : key === 'home' ? (locale === 'zh-TW' ? '找醫療、住宿與毛孩生活服務' : 'Find everyday care for your pet') : copy[locale].pages[key].title)
      expect(html).toContain('id="main"')
      for (const [, href] of html.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
        if (href === 'mailto:service@mcjcpet.com.tw') continue
        if (href.startsWith('#')) { expect(html).toContain('id="' + href.slice(1) + '"'); continue }
        if (href === 'https://kevin00415-stack.github.io/home') { expect(key).toBe('home'); continue }
        if (href === guardianPoster) { expect(key).toBe('guardian'); continue }
        if(href.startsWith('https://')) {
          expect(['home','guardian','search','lostPet','adoption','terms','privacy']).toContain(key)
          const allowed = ['home','guardian','search','terms','privacy'].includes(key) ? [...Object.values(governmentSources).map(s=>s.url), governmentLicense].map(url=>url.replaceAll('&','&amp;')) : officialContactSources.map(s=>s.url.replaceAll('&','&amp;'))
          expect(allowed).toContain(href)
          expect(html).toContain('target="_blank" rel="noopener noreferrer"')
          continue
        }
        expect(href).toMatch(/^\//)
        expect(resolveRoute(href.split('#')[0]).key, href).not.toBeNull()
      }
      expect(html).not.toMatch(/href="(?:#"|javascript:|http:)/)
    })
  }
  test('downloads are disabled without verified store URLs', () => {
    expect(downloads).toEqual({ ios: null, android: null })
    expect(storeLink('ios')).toBeNull()
    expect(storeLink('android')).toBeNull()
    for (const key of ['guardian', 'download'] as const) {
      const html = renderToStaticMarkup(<W1Website pathname={routes[key]} />)
      expect(html.match(/<button[^>]*disabled=""[^>]*>(?:Apple App Store|Google Play) · 即將推出<\/button>/g)).toHaveLength(2)
      expect(html).toContain('Apple App Store · 即將推出')
      expect(html).toContain('Google Play · 即將推出')
    }
  })
  test('external store links fail closed and isolate new tabs', () => {
    for (const value of ['javascript:alert(1)', 'http://apps.apple.com/app/id123', 'https://apps.apple.com.evil.test/app/id123', 'https://user@apps.apple.com/app/id123', 'https://example.com', 'https://apps.apple.com/']) {
      expect(storeLink('ios', value)).toBeNull()
    }
    expect(storeLink('ios', 'https://apps.apple.com/tw/app/id123')).toEqual({ href: 'https://apps.apple.com/tw/app/id123', target: '_blank', rel: 'noopener noreferrer' })
    expect(storeLink('android', 'https://play.google.com/store/apps/details')).toBeNull()
    expect(storeLink('android', 'https://play.google.com/store/apps/details?id=example.test')?.rel).toBe('noopener noreferrer')
  })
  test('unknown routes are a website 404, never an App fallback', () => {
    for (const path of ['/missing', '/guide/unknown', '/ja-JP/guide', '/en-US/missing', '/%ZZ', '//evil.test']) {
      expect(resolveRoute(path).key).toBeNull()
      const html = renderToStaticMarkup(<W1Website pathname={path} />)
      expect(html).toContain(path.startsWith('/en-US') ? 'Page not found' : '找不到這個頁面')
    }
    expect(resolveRoute('/website').key).toBe('home')
  })
})
