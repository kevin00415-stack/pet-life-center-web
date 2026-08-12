export type TranslationRuntimeStatus = 'unavailable' | 'not_configured' | 'translating' | 'translated' | 'failed' | 'rejected'

export type TranslationContentClassification = 'USER_CONTENT' | 'PRODUCT_LANGUAGE' | 'SYSTEM_INTERNAL'

type TranslationRequestContent = Readonly<{
  sourceText: string
  sourceLocale: string
  targetLocale: string
}>

export type UserContentTranslationRequest = TranslationRequestContent & Readonly<{
  contentClassification: 'USER_CONTENT'
}>

export type RestrictedTranslationRequest = TranslationRequestContent & Readonly<{
  contentClassification: Exclude<TranslationContentClassification, 'USER_CONTENT'>
}>

export type TranslationRequest = UserContentTranslationRequest | RestrictedTranslationRequest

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
  | Readonly<{ status: 'rejected'; reason: 'content-classification-not-translatable'; originalText: string; originalLanguage: string }>
