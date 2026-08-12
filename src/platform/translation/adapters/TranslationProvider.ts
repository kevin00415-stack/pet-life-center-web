import type { TranslationRecord, TranslationRequest } from '../models/translation'

export interface TranslationProvider {
  readonly id: string
  readonly capability: 'unavailable' | 'configured'
  translate(request: TranslationRequest): Promise<TranslationRecord>
}
export class UnavailableTranslationProvider implements TranslationProvider {
  readonly id = 'not-configured'
  readonly capability = 'unavailable' as const
  async translate(): Promise<TranslationRecord> {
    throw new Error('guardian-translation-provider-not-configured')
  }
}
