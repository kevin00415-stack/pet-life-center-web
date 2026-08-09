/**
 * Architecture-only identifiers for future Guardian translation capabilities.
 *
 * This module intentionally contains no provider, API client, model, runtime
 * translation, message transport, or medical-record processing.
 */
export const translationCapabilityIds = [
  'UI_LOCALIZATION',
  'CONTENT_TRANSLATION',
  'MESSAGE_TRANSLATION',
  'MEDICAL_RECORD_TRANSLATION',
  'SPEECH_TRANSLATION',
  'LIVE_CAPTION_TRANSLATION',
] as const

export type TranslationCapabilityId = typeof translationCapabilityIds[number]

export const translationTrustLevels = [
  'GENERAL_TRANSLATION',
  'CLINICAL_TRANSLATION',
] as const

export type TranslationTrustLevel = typeof translationTrustLevels[number]

export type TranslationProvenance = Readonly<{
  provider: string
  version: string
}>

export type GeneralTranslationRecord = Readonly<{
  trustLevel: 'GENERAL_TRANSLATION'
  originalText: string
  sourceLanguage: string
  targetLanguage: string
  translatedText: string
  provenance: TranslationProvenance
  originalRemainsAvailable: true
}>

export type ClinicalTranslationRecord = Readonly<{
  trustLevel: 'CLINICAL_TRANSLATION'
  original: Readonly<{
    text: string
    sourceLanguage: string
  }>
  structured: Readonly<{
    numbers: readonly string[]
    decimals: readonly string[]
    units: readonly string[]
    doses: readonly string[]
    frequencies: readonly string[]
    dates: readonly string[]
    identifiers: readonly string[]
  }>
  translatedView: Readonly<{
    text: string
    targetLanguage: string
  }>
  provenance: TranslationProvenance
  originalOverwritten: false
}>

export type TranslationFoundationContract = Readonly<{
  capability: TranslationCapabilityId
  trustLevel: TranslationTrustLevel
  sourceLocale: string
  targetLocale: string
  sourceTextPreserved: true
  providerConfigured: false
  runtimeEnabled: false
}>

export const legalTranslationStatus = {
  registration: 'REGISTRATION_PENDING',
  operatorInformation: 'HQ_OPERATOR_INFO_REQUIRED',
  review: 'LEGAL_REVIEW_REQUIRED',
} as const
