import { describe, expect, test } from 'vitest'
import type { AppLocale } from '../../../i18n/translations'
import { messagesCopy } from '../messages-copy'

describe('Messages locale copy', () => {
  test('has complete safe copy for every supported Guardian locale', () => {
    const locales: AppLocale[] = ['zh-TW', 'zh-CN', 'en-US', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR']
    const baseline = Object.keys(messagesCopy('en-US')).sort()
    for (const locale of locales) {
      const copy = messagesCopy(locale)
      expect(Object.keys(copy).sort()).toEqual(baseline)
      expect(Object.values(copy).every(Boolean)).toBe(true)
    }
  })
})
