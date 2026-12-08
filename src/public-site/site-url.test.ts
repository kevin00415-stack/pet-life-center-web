import { describe, expect, test } from 'vitest'
import { canonicalUrl, metadataTags, sitemapXml, robotsTxt, WEBSITE_BASE_URL } from './site-url'
import { internalHref, liveLocales, routes } from './routes'
import type { RouteKey } from './routes'
describe('Production URL contract', () => {
  test('uses the approved origin without trailing slash', () => {
    expect(WEBSITE_BASE_URL).toBe('https://pet-life-center-web.pages.dev')
  })
  for (const locale of liveLocales) for (const key of Object.keys(routes) as RouteKey[]) {
    test(locale + ' ' + key + ' has consistent canonical and OpenGraph', () => {
      const path = internalHref(key, locale)
      const expected = WEBSITE_BASE_URL + path
      expect(canonicalUrl(path)).toBe(expected)
      expect(canonicalUrl(path + (path === '/' ? '' : '/') + '?city=test#section')).toBe(expected)
      expect(metadataTags(path)).toBe('<link rel="canonical" href="' + expected + '"/><meta property="og:url" content="' + expected + '"/>')
    })
  }
  test('normalizes aliases and rejects unknown and external paths', () => {
    expect(canonicalUrl('/zh-TW/guide/')).toBe(WEBSITE_BASE_URL + '/guide')
    expect(canonicalUrl('/website')).toBe(WEBSITE_BASE_URL + '/')
    for (const path of ['/missing', '/ja-JP/guide', '//evil.test', 'https://evil.test', '/%ZZ']) {
      expect(canonicalUrl(path)).toBeNull(); expect(metadataTags(path)).toBe('')
    }
  })
  test('place details preserve ID and locale without query values', () => {
    expect(canonicalUrl('/zh-TW/places/ChIJ123456789/?from=search')).toBe(WEBSITE_BASE_URL + '/places/ChIJ123456789')
    expect(canonicalUrl('/en-US/places/ChIJ123456789')).toBe(WEBSITE_BASE_URL + '/en-US/places/ChIJ123456789')
  })
  test('sitemap has exactly the live canonical routes and robots retains crawl hold', () => {
    const locations = [...sitemapXml().matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1])
    expect(locations).toHaveLength(36); expect(new Set(locations).size).toBe(36)
    for (const url of locations) expect(canonicalUrl(new URL(url).pathname)).toBe(url)
    expect(robotsTxt).toBe('User-agent: *\nDisallow: /\nSitemap: ' + WEBSITE_BASE_URL + '/sitemap.xml\n')
  })
})
