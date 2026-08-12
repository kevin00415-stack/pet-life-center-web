export type TranslationRuntimeStatus = 'unavailable' | 'not_configured' | 'translating' | 'translated' | 'failed'

export type TranslationRequest = Readonly<{
  sourceText: string
  sourceLocale: string
  targetLocale: string
}>

export type TranslationMetadata = Readonly<{
  provider: string
  sourceLocale: string
  targetLocale: string
  translatedAt: string
  providerVersion?: string
}>

export type TranslationRecord = Readonly<{
  originalText: string
  originalLanguage: string
  translatedText: string
  metadata: TranslationMetadata
}>

export type TranslationResult =
  | Readonly<{ status: 'translated'; record: TranslationRecord }>
  | Readonly<{ status: 'unavailable' | 'not_configured' | 'failed'; originalText: string; originalLanguage: string }>
