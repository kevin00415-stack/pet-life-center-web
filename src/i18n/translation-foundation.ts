/**
 * Architecture-only identifiers for future Guardian translation capabilities.
 *
 * This module intentionally contains no provider, API client, model, runtime
 * translation, message transport, or medical-record processing.
 */
export const translationCapabilityIds = [
  'GENERAL_TRANSLATION',
  'CLINICAL_TRANSLATION',
  'MESSAGE_TRANSLATION',
  'MEDICAL_RECORD_TRANSLATION',
  'SPEECH_TRANSLATION',
  'LIVE_CAPTION_TRANSLATION',
] as const

export type TranslationCapabilityId = typeof translationCapabilityIds[number]

export type TranslationFoundationContract = Readonly<{
  capability: TranslationCapabilityId
  sourceLocale: string
  targetLocale: string
  sourceTextPreserved: true
  providerConfigured: false
  runtimeEnabled: false
}>

export const legalTranslationStatus = {
  operatorInformation: 'HQ_OPERATOR_INFO_REQUIRED',
  review: 'LEGAL_REVIEW_REQUIRED',
} as const
