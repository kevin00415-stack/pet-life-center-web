import { useEffect, useState } from 'react'

export type PublicSiteLocale = 'zh-TW' | 'en-US'

export const publicSiteLocales = ['zh-TW', 'en-US'] as const satisfies readonly PublicSiteLocale[]

const publicSiteLocaleStorageKey = 'maohai-public-site-locale'

export function parsePublicSiteLocale(value: string | null): PublicSiteLocale | null {
  switch (value?.toLowerCase()) {
    case 'zh':
    case 'zh-tw':
    case 'zh-hant':
      return 'zh-TW'
    case 'en':
    case 'en-us':
      return 'en-US'
    default:
      return null
  }
}

export function detectPublicSiteLocale(
  languages: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages,
): PublicSiteLocale {
  for (const language of languages) {
    const normalized = language.toLowerCase()
    if (normalized.startsWith('en')) return 'en-US'
    if (normalized.startsWith('zh')) return 'zh-TW'
  }
  return 'zh-TW'
}

type LocaleStorageReader = Pick<Storage, 'getItem'>

type ResolvePublicSiteLocaleOptions = {
  languages?: readonly string[]
  storage?: LocaleStorageReader | null
}

function getBrowserStorage(): LocaleStorageReader | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function resolvePublicSiteLocale(options: ResolvePublicSiteLocaleOptions = {}): PublicSiteLocale {
  const storage = options.storage === undefined
    ? getBrowserStorage()
    : options.storage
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

export const alternatePublicSiteLocale = (locale: PublicSiteLocale): PublicSiteLocale =>
  locale === 'zh-TW' ? 'en-US' : 'zh-TW'

export function usePublicSiteLocale(initialLocale?: PublicSiteLocale) {
  const [locale, setLocale] = useState<PublicSiteLocale>(() => initialLocale ?? resolvePublicSiteLocale())

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const changeLocale = (nextLocale: PublicSiteLocale) => {
    setLocale(nextLocale)
    if (typeof document !== 'undefined') document.documentElement.lang = nextLocale
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(publicSiteLocaleStorageKey, nextLocale)
      }
    } catch {
      // The website remains usable when storage is unavailable.
    }
  }

  return { locale, changeLocale }
}
