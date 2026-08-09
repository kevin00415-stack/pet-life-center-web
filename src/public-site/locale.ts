import { useEffect, useState } from 'react'
import { publicSiteMetadata } from './content'

export type PublicSiteLocale = 'zh-TW' | 'zh-CN' | 'en-US' | 'ja-JP' | 'ko-KR' | 'de-DE' | 'fr-FR'

export const publicSiteLocales = ['zh-TW', 'zh-CN', 'en-US', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR'] as const satisfies readonly PublicSiteLocale[]

export const publicSiteLocaleOptions: ReadonlyArray<{ code: PublicSiteLocale; nativeLabel: string }> = [
  { code: 'zh-TW', nativeLabel: '繁體中文' },
  { code: 'zh-CN', nativeLabel: '简体中文' },
  { code: 'en-US', nativeLabel: 'English' },
  { code: 'ja-JP', nativeLabel: '日本語' },
  { code: 'ko-KR', nativeLabel: '한국어' },
  { code: 'de-DE', nativeLabel: 'Deutsch' },
  { code: 'fr-FR', nativeLabel: 'Français' },
]

const publicSiteLocaleStorageKey = 'maohai-public-site-locale'

export function parsePublicSiteLocale(value: string | null): PublicSiteLocale | null {
  switch (value?.toLowerCase()) {
    case 'zh':
    case 'zh-tw':
    case 'zh-hant':
    case 'zh-hk':
    case 'zh-mo':
      return 'zh-TW'
    case 'zh-cn':
    case 'zh-hans':
    case 'zh-sg':
      return 'zh-CN'
    case 'en':
    case 'en-us':
      return 'en-US'
    case 'ja':
    case 'ja-jp':
      return 'ja-JP'
    case 'ko':
    case 'ko-kr':
      return 'ko-KR'
    case 'de':
    case 'de-de':
      return 'de-DE'
    case 'fr':
    case 'fr-fr':
      return 'fr-FR'
    default:
      return null
  }
}

export function detectPublicSiteLocale(
  languages: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages,
): PublicSiteLocale {
  for (const language of languages) {
    const locale = parsePublicSiteLocale(language)
    if (locale) return locale
    const normalized = language.toLowerCase()
    if (normalized.startsWith('zh-hans') || normalized.startsWith('zh-cn') || normalized.startsWith('zh-sg')) return 'zh-CN'
    if (normalized.startsWith('zh-')) return 'zh-TW'
    if (normalized.startsWith('en-')) return 'en-US'
    if (normalized.startsWith('ja-')) return 'ja-JP'
    if (normalized.startsWith('ko-')) return 'ko-KR'
    if (normalized.startsWith('de-')) return 'de-DE'
    if (normalized.startsWith('fr-')) return 'fr-FR'
  }
  return 'zh-TW'
}

type LocaleStorageReader = Pick<Storage, 'getItem'>

type ResolvePublicSiteLocaleOptions = {
  languages?: readonly string[]
  storage?: LocaleStorageReader | null
  urlSearch?: string
}

function getBrowserStorage(): LocaleStorageReader | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function resolvePublicSiteLocale(options: ResolvePublicSiteLocaleOptions = {}): PublicSiteLocale {
  const search = options.urlSearch
    ?? (typeof window === 'undefined' ? '' : window.location.search)
  const requestedLocale = parsePublicSiteLocale(new URLSearchParams(search).get('lang'))
  if (requestedLocale) return requestedLocale

  const storage = options.storage === undefined ? getBrowserStorage() : options.storage
  const languages = options.languages
    ?? (typeof navigator === 'undefined' ? [] : navigator.languages)

  try {
    const savedPublicSiteLocale = parsePublicSiteLocale(storage?.getItem(publicSiteLocaleStorageKey) ?? null)
    if (savedPublicSiteLocale) return savedPublicSiteLocale
  } catch {
    // Browser language detection remains available when storage access fails.
  }

  return detectPublicSiteLocale(languages)
}

export const alternatePublicSiteLocale = (locale: PublicSiteLocale): PublicSiteLocale => {
  const index = publicSiteLocales.indexOf(locale)
  return publicSiteLocales[(index + 1) % publicSiteLocales.length]
}

export function buildPublicSiteLocaleUrl(baseUrl: string, locale: PublicSiteLocale): string {
  const url = new URL(baseUrl)
  url.hash = ''
  url.search = ''
  url.searchParams.set('lang', locale)
  return url.toString()
}

type ElementAttribute = readonly [name: string, value: string]

function ensureMeta(selector: string, attributes: readonly ElementAttribute[]) {
  let element = document.head.querySelector<HTMLMetaElement>(selector)
  if (!element) {
    element = document.createElement('meta')
    document.head.appendChild(element)
  }
  for (const [name, value] of attributes) element.setAttribute(name, value)
}

function ensureLink(selector: string, attributes: readonly ElementAttribute[]) {
  let element = document.head.querySelector<HTMLLinkElement>(selector)
  if (!element) {
    element = document.createElement('link')
    document.head.appendChild(element)
  }
  for (const [name, value] of attributes) element.setAttribute(name, value)
}

export function applyPublicSiteMetadata(locale: PublicSiteLocale) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  const metadata = publicSiteMetadata[locale]
  document.documentElement.lang = locale
  document.title = metadata.title
  ensureMeta('meta[name="description"]', [['name', 'description'], ['content', metadata.description]])
  ensureMeta('meta[property="og:title"]', [['property', 'og:title'], ['content', metadata.title]])
  ensureMeta('meta[property="og:description"]', [['property', 'og:description'], ['content', metadata.description]])
  ensureMeta('meta[property="og:locale"]', [['property', 'og:locale'], ['content', locale.replace('-', '_')]])
  ensureMeta('meta[name="twitter:title"]', [['name', 'twitter:title'], ['content', metadata.title]])
  ensureMeta('meta[name="twitter:description"]', [['name', 'twitter:description'], ['content', metadata.description]])

  const canonicalUrl = buildPublicSiteLocaleUrl(window.location.href, locale)
  ensureLink('link[rel="canonical"]', [['rel', 'canonical'], ['href', canonicalUrl]])
  for (const supportedLocale of publicSiteLocales) {
    ensureLink(`link[rel="alternate"][hreflang="${supportedLocale}"]`, [
      ['rel', 'alternate'],
      ['hreflang', supportedLocale],
      ['href', buildPublicSiteLocaleUrl(window.location.href, supportedLocale)],
    ])
  }
  ensureLink('link[rel="alternate"][hreflang="x-default"]', [
    ['rel', 'alternate'],
    ['hreflang', 'x-default'],
    ['href', buildPublicSiteLocaleUrl(window.location.href, 'zh-TW')],
  ])
}

export function usePublicSiteLocale(initialLocale?: PublicSiteLocale) {
  const [locale, setLocale] = useState<PublicSiteLocale>(() => initialLocale ?? resolvePublicSiteLocale())

  useEffect(() => {
    applyPublicSiteMetadata(locale)
  }, [locale])

  const changeLocale = (nextLocale: PublicSiteLocale) => {
    setLocale(nextLocale)
    try {
      if (typeof window !== 'undefined') {
        window.localStorage?.setItem(publicSiteLocaleStorageKey, nextLocale)
        window.history.replaceState(null, '', buildPublicSiteLocaleUrl(window.location.href, nextLocale))
      }
    } catch {
      // The website remains usable when storage or History APIs are unavailable.
    }
  }

  return { locale, changeLocale }
}
