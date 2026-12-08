import { canonicalCategory, parseSearchQuery } from './search-contract'
import { searchCopy } from './search-copy'
import { getDetailGuidance } from './detail-guidance'
import type { LiveLocale } from './routes'
import integration from './integration.json'
import { internalHref, liveLocales, resolveRoute, routes } from './routes'
import type { RouteKey } from './routes'
import { parsePlaceRoute, placeHref } from './places-contract'

// Single authored origin: integration.json; the App consumes its generated mirror.
export const WEBSITE_BASE_URL = integration.websiteOrigin
// Keep only the accommodation category in canonical URLs; never index arbitrary keywords.
export function accommodationMetadata(search: string, locale: LiveLocale, detail = false) {
  const params = new URLSearchParams(search)
  const category = canonicalCategory(params.get('category') ?? '')
  if (params.getAll('category').length !== 1 || (!detail && parseSearchQuery(search).invalid)) return null
  if (category !== 'pet-boarding' && category !== 'pet-friendly-stay') return null
  return { category, title: searchCopy[locale][category], description: getDetailGuidance(category, locale)! }
}
export function canonicalUrl(pathname: string): string | null {
  const place = parsePlaceRoute(pathname)
  const search = pathname.includes('?') ? pathname.slice(pathname.indexOf('?') + 1).split('#')[0] : ''
  const accommodation = accommodationMetadata(search, place?.locale ?? resolveRoute(pathname).locale, !!place)
  const suffix = accommodation ? '?category=' + accommodation.category : ''
  if (place) return WEBSITE_BASE_URL + placeHref(place.id, place.locale) + suffix
  const { key, locale } = resolveRoute(pathname)
  return key ? WEBSITE_BASE_URL + internalHref(key, locale) + (key === 'search' ? suffix : '') : null
}
export function metadataTags(pathname: string): string {
  const url = canonicalUrl(pathname)
  return url ? '<link rel="canonical" href="' + url + '"/><meta property="og:url" content="' + url + '"/>' : ''
}
export function updateUrlMetadata(document: Document, pathname: string) {
  document.head.querySelectorAll('link[rel="canonical"], meta[property="og:url"]').forEach(node => node.remove())
  const url = canonicalUrl(pathname)
  if (!url) return
  const canonical = document.createElement('link')
  canonical.rel = 'canonical'; canonical.href = url
  const og = document.createElement('meta')
  og.setAttribute('property', 'og:url'); og.content = url
  document.head.append(canonical, og)
}
export function sitemapXml(): string {
  const urls = liveLocales.flatMap(locale => (Object.keys(routes) as RouteKey[]).map(key => WEBSITE_BASE_URL + internalHref(key, locale)))
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.map(url => '<url><loc>' + url + '</loc></url>').join('') + '</urlset>\n'
}
// Preserve the existing noindex policy; choosing an origin is not an indexing release.
export const robotsTxt = 'User-agent: *\nDisallow: /\nSitemap: ' + WEBSITE_BASE_URL + '/sitemap.xml\n'
