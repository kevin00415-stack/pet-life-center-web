import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import {
  legalTranslationStatus,
  translationCapabilityIds,
  translationTrustLevels,
  type ClinicalTranslationRecord,
  type GeneralTranslationRecord,
} from '../i18n/translation-foundation'
import { setLocale, supportedLocales } from '../i18n/translations'
import { publicSiteContent, publicSiteMetadata } from './content'
import {
  alternatePublicSiteLocale,
  buildPublicSiteLocaleUrl,
  detectPublicSiteLocale,
  parsePublicSiteLocale,
  publicSiteLocales,
  resolvePublicSiteLocale,
} from './locale'
import PublicWebsite from './PublicWebsite'

const locales = ['zh-TW', 'zh-CN', 'en-US', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR'] as const
const han = /\p{Script=Han}/u
const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u
const hangul = /\p{Script=Hangul}/u

describe('PublicWebsite seven-language locale contract', () => {
  afterEach(() => setLocale('zh-TW'))

  test('contains exactly the seven approved Website locales independently of the App contract', () => {
    expect(publicSiteLocales).toEqual(locales)
    expect(Object.keys(publicSiteContent)).toEqual(locales)
    expect(Object.keys(publicSiteMetadata)).toEqual(locales)
    expect(publicSiteLocales).not.toBe(supportedLocales)
    expect(readFileSync(resolve(process.cwd(), 'src/public-site/locale.ts'), 'utf8')).not.toMatch(/AppLocale|LocaleType|i18n\/translations/)
    expect(readFileSync(resolve(process.cwd(), 'src/public-site/content.ts'), 'utf8')).toContain("import type { PublicSiteLocale } from './locale'")
  })

  test('keeps every Website locale complete and non-empty', () => {
    const canonicalKeys = Object.keys(publicSiteContent['zh-TW']).sort()
    for (const locale of locales) {
      const content = publicSiteContent[locale]
      expect(Object.keys(content).sort(), locale).toEqual(canonicalKeys)
      const serialized = JSON.stringify(content)
      expect(serialized, locale).not.toMatch(/""/)
      expect(serialized, `${locale}.encoding`).not.toMatch(/\?{3,}/)
      expect(publicSiteMetadata[locale].title.trim(), `${locale}.title`).toBeTruthy()
      expect(publicSiteMetadata[locale].description.trim(), `${locale}.description`).toBeTruthy()
    }
  })

  test('keeps Website dictionaries free of cross-script contamination', () => {
    for (const locale of ['en-US', 'de-DE', 'fr-FR'] as const) {
      const content = JSON.stringify(publicSiteContent[locale]).replaceAll('毛孩一生', '')
      expect(han.test(content) || kana.test(content) || hangul.test(content), locale).toBe(false)
    }
    expect(hangul.test(JSON.stringify(publicSiteContent['ja-JP']))).toBe(false)
    const koreanContentWithoutInvariantBrand = JSON.stringify(publicSiteContent['ko-KR']).replaceAll('毛孩一生', '')
    expect(han.test(koreanContentWithoutInvariantBrand) || kana.test(koreanContentWithoutInvariantBrand)).toBe(false)
    expect(kana.test(JSON.stringify(publicSiteContent['zh-CN'])) || hangul.test(JSON.stringify(publicSiteContent['zh-CN']))).toBe(false)
  })

  test.each(locales)('renders direct %s Website content without an App dictionary fallback', (locale) => {
    const html = renderToStaticMarkup(<PublicWebsite initialLocale={locale} />)
    expect(html).toContain(renderToStaticMarkup(<>{publicSiteContent[locale].title}</>))
    expect(html).toContain(renderToStaticMarkup(<>{publicSiteContent[locale].privacyTitle}</>))
    expect(html).toContain(renderToStaticMarkup(<>{publicSiteContent[locale].termsTitle}</>))
  })

  test('parses canonical IDs and safe browser aliases', () => {
    expect(parsePublicSiteLocale('zh-Hant')).toBe('zh-TW')
    expect(parsePublicSiteLocale('zh-Hans')).toBe('zh-CN')
    expect(parsePublicSiteLocale('en-GB')).toBeNull()
    expect(parsePublicSiteLocale('ja')).toBe('ja-JP')
    expect(parsePublicSiteLocale('ko')).toBe('ko-KR')
    expect(parsePublicSiteLocale('de')).toBe('de-DE')
    expect(parsePublicSiteLocale('fr')).toBe('fr-FR')
    expect(parsePublicSiteLocale('fr-DE')).toBeNull()
  })

  test('detects only supported Website locales and uses an explicit zh-TW default', () => {
    expect(detectPublicSiteLocale(['zh-CN'])).toBe('zh-CN')
    expect(detectPublicSiteLocale(['zh-Hans-SG'])).toBe('zh-CN')
    expect(detectPublicSiteLocale(['de-AT'])).toBe('de-DE')
    expect(detectPublicSiteLocale(['de', 'en-US'])).toBe('de-DE')
    expect(detectPublicSiteLocale(['es-ES'])).toBe('zh-TW')
    expect(locales.map(alternatePublicSiteLocale)).toEqual(['zh-CN', 'en-US', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR', 'zh-TW'])
  })

  test('gives a valid URL selection priority over storage and browser detection', () => {
    const storage = { getItem: () => 'en-US' }
    expect(resolvePublicSiteLocale({ urlSearch: '?lang=fr-FR', languages: ['ja-JP'], storage })).toBe('fr-FR')
    expect(resolvePublicSiteLocale({ urlSearch: '?lang=es-ES', languages: ['ja-JP'], storage })).toBe('en-US')
  })

  test('does not let a stored App locale influence Website locale resolution', () => {
    const storage = {
      getItem: (key: string) => key === 'maohai-app-locale' ? 'fr-FR' : null,
    }
    expect(resolvePublicSiteLocale({ urlSearch: '', languages: ['zh-TW'], storage })).toBe('zh-TW')
  })

  test('keeps App locale changes isolated from explicitly selected Website content', () => {
    setLocale('de-DE')
    const html = renderToStaticMarkup(<PublicWebsite initialLocale="fr-FR" />)
    expect(html).toContain(publicSiteContent['fr-FR'].title)
    expect(html).not.toContain(publicSiteContent['de-DE'].title)
  })

  test('builds deterministic localized canonical and hreflang URLs', () => {
    expect(buildPublicSiteLocaleUrl('https://example.test/website?utm=x#faq', 'ja-JP')).toBe('https://example.test/website?lang=ja-JP')
  })

  test('preserves legal gates and keeps the future language foundation provider-free', () => {
    expect(legalTranslationStatus).toEqual({
      registration: 'REGISTRATION_PENDING',
      operatorInformation: 'HQ_OPERATOR_INFO_REQUIRED',
      review: 'LEGAL_REVIEW_REQUIRED',
    })
    expect(translationCapabilityIds).toEqual([
      'UI_LOCALIZATION',
      'CONTENT_TRANSLATION',
      'MESSAGE_TRANSLATION',
      'MEDICAL_RECORD_TRANSLATION',
      'SPEECH_TRANSLATION',
      'LIVE_CAPTION_TRANSLATION',
    ])
    expect(translationTrustLevels).toEqual(['GENERAL_TRANSLATION', 'CLINICAL_TRANSLATION'])

    const general: GeneralTranslationRecord = {
      trustLevel: 'GENERAL_TRANSLATION',
      originalText: 'source',
      sourceLanguage: 'en-US',
      targetLanguage: 'ja-JP',
      translatedText: 'translated',
      provenance: { provider: 'unconfigured', version: 'unconfigured' },
      originalRemainsAvailable: true,
    }
    const clinical: ClinicalTranslationRecord = {
      trustLevel: 'CLINICAL_TRANSLATION',
      original: { text: '5.0 mg twice daily', sourceLanguage: 'en-US' },
      structured: {
        numbers: ['5.0'], decimals: ['5.0'], units: ['mg'], doses: ['5.0 mg'],
        frequencies: ['twice daily'], dates: [], identifiers: [],
      },
      translatedView: { text: 'translated view', targetLanguage: 'de-DE' },
      provenance: { provider: 'unconfigured', version: 'unconfigured' },
      originalOverwritten: false,
    }
    expect(general.originalRemainsAvailable).toBe(true)
    expect(clinical.originalOverwritten).toBe(false)

    const source = readFileSync(resolve(process.cwd(), 'src/i18n/translation-foundation.ts'), 'utf8')
    expect(source).not.toMatch(/\bfetch\s*\(|axios|openai|anthropic|googleapis/i)
  })
})
