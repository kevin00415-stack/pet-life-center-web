import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { formatDate, formatNumber, formatTemperature, formatTime, formatWeight } from './formatters'
import {
  alternateLocale,
  detectLocale,
  getLocale,
  interpolate,
  setLocale,
  supportedLocales,
  translate,
  translationDictionaries,
  type AppLocale,
} from './translations'

const locales = ['zh-TW', 'zh-CN', 'en-US', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR'] as const satisfies readonly AppLocale[]
const releaseBaselineKeyCount = 947

const placeholders = (value: string) =>
  [...value.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]).sort()

function dictionaryPropertyNames(file: string, variableName: string): string[] {
  const source = readFileSync(resolve(process.cwd(), file), 'utf8')
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const names: string[] = []

  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText(tree) === variableName && node.initializer) {
      let initializer: ts.Expression = node.initializer
      if (ts.isAsExpression(initializer) || ts.isSatisfiesExpression(initializer)) initializer = initializer.expression
      if (ts.isObjectLiteralExpression(initializer)) {
        for (const property of initializer.properties) {
          if (ts.isPropertyAssignment(property)) names.push(property.name.getText(tree).replace(/^['"]|['"]$/g, ''))
        }
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(tree)
  return names
}

describe('Guardian seven-language i18n contract', () => {
  beforeAll(() => setLocale('zh-TW'))
  afterAll(() => setLocale('zh-TW'))

  test('exposes exactly the seven canonical locale IDs', () => {
    expect(supportedLocales.map(({ code }) => code)).toEqual(locales)
    expect(supportedLocales.map(({ nativeLabel }) => nativeLabel)).toEqual(['繁體中文', '简体中文', 'English', '日本語', '한국어', 'Deutsch', 'Français'])
  })

  test('detects all supported locales and keeps Traditional and Simplified Chinese distinct', () => {
    expect(detectLocale(['en-GB'])).toBe('en-US')
    expect(detectLocale(['ja'])).toBe('ja-JP')
    expect(detectLocale(['ko-KR'])).toBe('ko-KR')
    expect(detectLocale(['zh-HK'])).toBe('zh-TW')
    expect(detectLocale(['zh-CN'])).toBe('zh-CN')
    expect(detectLocale(['zh-Hans-SG'])).toBe('zh-CN')
    expect(detectLocale(['de-AT'])).toBe('de-DE')
    expect(detectLocale(['fr-CA'])).toBe('fr-FR')
  })

  test('switches locale immediately through canonical IDs and supported aliases', () => {
    setLocale('en')
    expect(getLocale()).toBe('en-US')
    setLocale('ja')
    expect(getLocale()).toBe('ja-JP')
    setLocale('ko')
    expect(getLocale()).toBe('ko-KR')
    setLocale('de')
    expect(getLocale()).toBe('de-DE')
    setLocale('fr')
    expect(getLocale()).toBe('fr-FR')
    setLocale('zh-CN')
    expect(getLocale()).toBe('zh-CN')
    setLocale('zh-TW')
    expect(getLocale()).toBe('zh-TW')
  })

  test('cycles through the seven canonical locales only', () => {
    expect(locales.map(alternateLocale)).toEqual(['zh-CN', 'en-US', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR', 'zh-TW'])
  })

  test('preserves the 947-key release baseline and adds navigation IA and Today UI keys in every locale', () => {
    const canonicalKeys = Object.keys(translationDictionaries['zh-TW']).sort()
    expect(canonicalKeys.length).toBeGreaterThanOrEqual(releaseBaselineKeyCount)

    for (const locale of locales) {
      const dictionary = translationDictionaries[locale]
      expect(Object.keys(dictionary).sort(), locale).toEqual(canonicalKeys)
      for (const key of canonicalKeys as Array<keyof typeof dictionary>) {
        expect(dictionary[key].trim(), `${locale}.${key}`).toBeTruthy()
      }
    }
  })

  test('preserves placeholders for every key and locale', () => {
    const canonical = translationDictionaries['zh-TW']
    for (const locale of locales) {
      const dictionary = translationDictionaries[locale]
      for (const key of Object.keys(canonical) as Array<keyof typeof canonical>) {
        expect(placeholders(dictionary[key]), `${locale}.${key}`).toEqual(placeholders(canonical[key]))
      }
    }
  })

  test('resolves every canonical key from its direct locale dictionary without fallback', () => {
    const canonicalKeys = Object.keys(translationDictionaries['zh-TW']) as Array<keyof typeof translationDictionaries['zh-TW']>
    for (const locale of locales) {
      for (const key of canonicalKeys) {
        expect(translate(key, locale), `${locale}.${key}`).toBe(translationDictionaries[locale][key])
      }
    }
    expect(translate('notARealKey' as keyof typeof translationDictionaries['zh-TW'], 'ja-JP')).toBe('notARealKey')
  })

  test('contains no duplicate dictionary properties', () => {
    const canonicalKeyCount = Object.keys(translationDictionaries['zh-TW']).length
    const files = [
      ['src/i18n/zh-TW.ts', 'zhTW'],
      ['src/i18n/zh-CN.ts', 'zhCN'],
      ['src/i18n/en.ts', 'en'],
      ['src/i18n/ja.ts', 'ja'],
      ['src/i18n/ko.ts', 'ko'],
      ['src/i18n/de.ts', 'de'],
      ['src/i18n/fr.ts', 'fr'],
    ] as const

    for (const [file, variable] of files) {
      const names = dictionaryPropertyNames(file, variable)
      expect(names, file).toHaveLength(canonicalKeyCount)
      expect(new Set(names).size, file).toBe(names.length)
    }
  })

  test('keeps data locale-neutral while formatting presentation values by locale', () => {
    const storedDate = '2026-08-09T10:30:00+08:00'
    const storedWeightKg = 10
    const storedTemperatureC = 20

    for (const locale of locales) {
      expect(formatNumber(1234.5, locale)).toBe(new Intl.NumberFormat(locale).format(1234.5))
      expect(formatDate(storedDate, locale)).toBe(new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(storedDate)))
      expect(formatTime(storedDate, locale)).toBe(new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(new Date(storedDate)))
    }

    expect(formatWeight(storedWeightKg, 'en-US', 'lb')).toContain('22')
    expect(formatTemperature(storedTemperatureC, 'en-US', 'fahrenheit')).toContain('68')
    expect(storedDate).toBe('2026-08-09T10:30:00+08:00')
    expect(storedWeightKg).toBe(10)
    expect(storedTemperatureC).toBe(20)
  })

  test('interpolates known values and preserves unknown placeholders', () => {
    expect(interpolate('Hello {name}, {count}', { name: 'Mochi' })).toBe('Hello Mochi, {count}')
  })

  test('registers only the seven approved canonical locale IDs', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/i18n/translations.ts'), 'utf8')
    expect(source).not.toMatch(/fr-DE/)
    expect(Object.keys(translationDictionaries)).toEqual(locales)
  })

  test('uses authored Simplified Chinese and reviewed German/French terminology without runtime conversion', () => {
    expect(translationDictionaries['zh-CN']).toMatchObject({
      settingsDisplayLanguage: '显示语言',
      vetReportMedication: '目前用药提醒',
      weatherConditionCloudy: '多云',
    })
    expect(translationDictionaries['de-DE']).toMatchObject({
      settingsDisplayLanguage: 'Anzeigesprache',
      vetReportMedication: 'Aktuelle Medikamentenerinnerungen',
      weatherConditionCloudy: 'Bewölkt',
    })
    expect(translationDictionaries['fr-FR']).toMatchObject({
      settingsDisplayLanguage: 'Langue d’affichage',
      vetReportMedication: 'Rappels de médication actuels',
      weatherConditionCloudy: 'Nuageux',
    })
    const source = readFileSync(resolve(process.cwd(), 'src/i18n/translations.ts'), 'utf8')
    expect(source).not.toMatch(/OpenCC|characterConvert|convertTraditional|convertSimplified/i)
  })

  test('keeps Weather UI source free from hardcoded CJK presentation strings', () => {
    const files = ['src/features/weather/WeatherContextCard.tsx', 'src/features/weather/EnvironmentSnapshotView.tsx']
    for (const file of files) {
      expect(readFileSync(resolve(process.cwd(), file), 'utf8'), file).not.toMatch(/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/)
    }
  })
})
