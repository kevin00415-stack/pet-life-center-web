export const guardianCanonicalLocales = [
  'zh-TW',
  'zh-CN',
  'en-US',
  'ja-JP',
  'ko-KR',
  'de-DE',
  'fr-FR',
] as const

export type GuardianCanonicalLocale = typeof guardianCanonicalLocales[number]
