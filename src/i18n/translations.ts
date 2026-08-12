import { useEffect, useState } from 'react'
import { en } from './en'
import { de } from './de'
import { fr } from './fr'
import { ja } from './ja'
import { ko } from './ko'
import { zhCN } from './zh-CN'
import { zhTW } from './zh-TW'
import type { TranslationKeys } from './zh-TW'
import type { GuardianCanonicalLocale } from './canon/locales'

export type AppLocale = GuardianCanonicalLocale
export type LocaleType = AppLocale
export type LocaleInput = AppLocale | 'zh' | 'en' | 'ja' | 'ko' | 'de' | 'fr'

export const supportedLocales: ReadonlyArray<{ code: AppLocale; label: string; nativeLabel: string }> = [
  { code: 'zh-TW', label: 'Traditional Chinese', nativeLabel: '繁體中文' },
  { code: 'zh-CN', label: 'Simplified Chinese', nativeLabel: '简体中文' },
  { code: 'en-US', label: 'English', nativeLabel: 'English' },
  { code: 'ja-JP', label: 'Japanese', nativeLabel: '日本語' },
  { code: 'ko-KR', label: 'Korean', nativeLabel: '한국어' },
  { code: 'de-DE', label: 'German', nativeLabel: 'Deutsch' },
  { code: 'fr-FR', label: 'French', nativeLabel: 'Français' },
]

export const translationDictionaries = {
  'zh-TW': zhTW,
  'zh-CN': zhCN,
  'en-US': en,
  'ja-JP': ja,
  'ko-KR': ko,
  'de-DE': de,
  'fr-FR': fr,
} satisfies Record<AppLocale, Record<TranslationKeys, string>>

export function detectLocale(
  languages: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages,
): AppLocale {
  for (const language of languages) {
    const normalized = language.toLowerCase()
    if (normalized === 'zh-cn' || normalized === 'zh-sg' || normalized.startsWith('zh-hans')) return 'zh-CN'
    if (normalized.startsWith('en')) return 'en-US'
    if (normalized.startsWith('ja')) return 'ja-JP'
    if (normalized.startsWith('ko')) return 'ko-KR'
    if (normalized.startsWith('de')) return 'de-DE'
    if (normalized.startsWith('fr')) return 'fr-FR'
    if (normalized.startsWith('zh')) return 'zh-TW'
  }
  return 'zh-TW'
}

const localeAliases: Record<LocaleInput, AppLocale> = {
  'zh-TW': 'zh-TW',
  'zh-CN': 'zh-CN',
  zh: 'zh-TW',
  'en-US': 'en-US',
  en: 'en-US',
  'ja-JP': 'ja-JP',
  ja: 'ja-JP',
  'ko-KR': 'ko-KR',
  ko: 'ko-KR',
  'de-DE': 'de-DE',
  de: 'de-DE',
  'fr-FR': 'fr-FR',
  fr: 'fr-FR',
}

const normalizeLocale = (locale: LocaleInput): AppLocale => localeAliases[locale]

export const alternateLocale = (locale: AppLocale): AppLocale =>
  ({ 'zh-TW': 'zh-CN', 'zh-CN': 'en-US', 'en-US': 'ja-JP', 'ja-JP': 'ko-KR', 'ko-KR': 'de-DE', 'de-DE': 'fr-FR', 'fr-FR': 'zh-TW' } as const)[locale]

let currentLocale: AppLocale = detectLocale()
try {
  const stored = typeof window !== 'undefined' && window.localStorage
    ? window.localStorage.getItem('maohai-app-locale')
    : null
  if (stored && stored in localeAliases) currentLocale = normalizeLocale(stored as LocaleInput)
} catch {
  // Safe fallback for SSR or test environments.
}

const listeners = new Set<(locale: AppLocale) => void>()

export function translate(key: TranslationKeys, locale: AppLocale = currentLocale): string {
  return translationDictionaries[locale][key] || (key as string)
}

export function getLocale(): AppLocale {
  return currentLocale
}

export function setLocale(input: LocaleInput) {
  const locale = normalizeLocale(input)
  if (locale !== currentLocale) {
    currentLocale = locale
    if (typeof document !== 'undefined') document.documentElement.lang = locale
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('maohai-app-locale', locale)
      }
    } catch {
      // Safe fallback for unavailable storage.
    }
    listeners.forEach((listener) => listener(locale))
  }
}

export function useTranslation() {
  const [locale, setLocaleState] = useState<AppLocale>(currentLocale)

  useEffect(() => {
    const handleLocaleChange = (nextLocale: AppLocale) => setLocaleState(nextLocale)
    listeners.add(handleLocaleChange)
    return () => {
      listeners.delete(handleLocaleChange)
    }
  }, [])

  const t = (key: TranslationKeys): string => translate(key, locale)

  return { t, locale, changeLocale: setLocale }
}

export function interpolate(template: string, values: Record<string, string | number>) {
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => key in values ? String(values[key]) : match)
}
