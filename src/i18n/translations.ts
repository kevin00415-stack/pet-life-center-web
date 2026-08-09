import { useEffect, useState } from 'react'
import { en } from './en'
import { ja } from './ja'
import { ko } from './ko'
import { zhTW } from './zh-TW'
import type { TranslationKeys } from './zh-TW'

export type LocaleType = 'zh-TW' | 'en-US' | 'ja-JP' | 'ko-KR'
export type LocaleInput = LocaleType | 'en' | 'ja' | 'ko'

export const supportedLocales: ReadonlyArray<{ code: LocaleType; label: string; nativeLabel: string }> = [
  { code: 'zh-TW', label: 'Traditional Chinese', nativeLabel: '繁體中文' },
  { code: 'en-US', label: 'English', nativeLabel: 'English' },
  { code: 'ja-JP', label: 'Japanese', nativeLabel: '日本語' },
  { code: 'ko-KR', label: 'Korean', nativeLabel: '한국어' },
]

export const translationDictionaries = {
  'zh-TW': zhTW,
  'en-US': en,
  'ja-JP': ja,
  'ko-KR': ko,
} satisfies Record<LocaleType, Record<TranslationKeys, string>>

export function detectLocale(
  languages: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages,
): LocaleType {
  for (const language of languages) {
    const normalized = language.toLowerCase()
    if (normalized.startsWith('en')) return 'en-US'
    if (normalized.startsWith('ja')) return 'ja-JP'
    if (normalized.startsWith('ko')) return 'ko-KR'
    if (normalized.startsWith('zh')) return 'zh-TW'
  }
  return 'zh-TW'
}

const localeAliases: Record<LocaleInput, LocaleType> = {
  'zh-TW': 'zh-TW',
  'en-US': 'en-US',
  en: 'en-US',
  'ja-JP': 'ja-JP',
  ja: 'ja-JP',
  'ko-KR': 'ko-KR',
  ko: 'ko-KR',
}

const normalizeLocale = (locale: LocaleInput): LocaleType => localeAliases[locale]

export const alternateLocale = (locale: LocaleType): LocaleType =>
  ({ 'zh-TW': 'en-US', 'en-US': 'ja-JP', 'ja-JP': 'ko-KR', 'ko-KR': 'zh-TW' } as const)[locale]

let currentLocale: LocaleType = detectLocale()
try {
  const stored = typeof window !== 'undefined' && window.localStorage
    ? window.localStorage.getItem('maohai-app-locale')
    : null
  if (stored && stored in localeAliases) currentLocale = normalizeLocale(stored as LocaleInput)
} catch {
  // Safe fallback for SSR or test environments.
}

const listeners = new Set<(locale: LocaleType) => void>()

export function translate(key: TranslationKeys, locale: LocaleType = currentLocale): string {
  return translationDictionaries[locale][key] || zhTW[key] || (key as string)
}

export function getLocale(): LocaleType {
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
  const [locale, setLocaleState] = useState<LocaleType>(currentLocale)

  useEffect(() => {
    const handleLocaleChange = (nextLocale: LocaleType) => setLocaleState(nextLocale)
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
