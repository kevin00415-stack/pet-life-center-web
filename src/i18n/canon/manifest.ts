import { guardianCanonicalLocales } from './locales'
import { approvedCanonicalTerminologyMappings, guardianContextExceptions, guardianProhibitedTerminology, guardianTerminologyConcepts } from './terminology'

export const guardianLanguageNamespaces = ['core','app','website','messages','auth','health','scanner','tracking','lost-alert','professional-workspaces'] as const

export const guardianLanguageSnapshotSources = {
  app: 'src/i18n/{locale}.ts',
  website: 'src/public-site/content.ts',
  messages: 'src/features/messages/messages-copy.ts',
  auth: 'src/i18n/canon/authSnapshot.ts',
  professionalWorkspaces: 'guardian-platform-web:contract-only',
} as const

export const guardianLanguageCanonHashInput = {
  languageCanonVersion: '1.0.0',
  terminologyVersion: '1.1.0',
  locales: guardianCanonicalLocales,
  namespaces: guardianLanguageNamespaces,
  approvedCanonicalTerminologyMappings,
  concepts: guardianTerminologyConcepts,
  contextExceptions: guardianContextExceptions,
  prohibitedTerminology: guardianProhibitedTerminology,
} as const

export const guardianLanguageCanon = {
  ...guardianLanguageCanonHashInput,
  generatedAt: '2026-08-12T12:34:30.237Z',
  snapshotSources: guardianLanguageSnapshotSources,
  canonHashAlgorithm: 'SHA-256',
  canonHash: '2d641be01648492d83a06c00f0fe5f21f4d4527e7ca7abf637961e2adc578e1b',
} as const
