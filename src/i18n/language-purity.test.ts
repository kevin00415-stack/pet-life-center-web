import { describe, expect, test } from 'vitest'
import { translationDictionaries } from './translations'

const han = /\p{Script=Han}/u
const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u
const hangul = /\p{Script=Hangul}/u

describe('Guardian seven-language dictionary purity', () => {
  test('keeps English free of Han, Kana, and Hangul contamination', () => {
    const findings = Object.entries(translationDictionaries['en-US'])
      .filter(([, value]) => han.test(value) || kana.test(value) || hangul.test(value))
      .map(([key]) => key)
    expect(findings).toEqual([])
  })

  test('keeps Japanese free of Hangul contamination', () => {
    const findings = Object.entries(translationDictionaries['ja-JP'])
      .filter(([, value]) => hangul.test(value))
      .map(([key]) => key)
    expect(findings).toEqual([])
  })

  test('keeps Korean free of Han and Kana contamination', () => {
    const findings = Object.entries(translationDictionaries['ko-KR'])
      .filter(([, value]) => han.test(value) || kana.test(value))
      .map(([key]) => key)
    expect(findings).toEqual([])
  })

  test('keeps Traditional Chinese free of Kana and Hangul contamination', () => {
    const findings = Object.entries(translationDictionaries['zh-TW'])
      .filter(([, value]) => kana.test(value) || hangul.test(value))
      .map(([key]) => key)
    expect(findings).toEqual([])
  })

  test('keeps Simplified Chinese free of Kana and Hangul contamination', () => {
    const findings = Object.entries(translationDictionaries['zh-CN'])
      .filter(([, value]) => kana.test(value) || hangul.test(value))
      .map(([key]) => key)
    expect(findings).toEqual([])
  })

  test.each(['de-DE', 'fr-FR'] as const)('keeps %s free of CJK contamination', (locale) => {
    const findings = Object.entries(translationDictionaries[locale])
      .filter(([, value]) => han.test(value) || kana.test(value) || hangul.test(value))
      .map(([key]) => key)
    expect(findings).toEqual([])
  })
})
