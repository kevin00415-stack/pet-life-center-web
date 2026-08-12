import type { TranslationProvider } from '../adapters/TranslationProvider'
import type { TranslationCache } from '../cache/TranslationCache'
import type { TranslationRequest, TranslationResult } from '../models/translation'

export class TranslationService {
  private readonly provider: TranslationProvider
  private readonly cache: TranslationCache

  constructor(
    provider: TranslationProvider,
    cache: TranslationCache,
  ) {
    this.provider = provider
    this.cache = cache
  }

  async translate(request: TranslationRequest): Promise<TranslationResult> {
    const originalText = request.sourceText
    const originalLanguage = request.sourceLocale
    if (request.contentClassification !== 'USER_CONTENT') {
      return { status: 'rejected', reason: 'content-classification-not-translatable', originalText, originalLanguage }
    }
    const cached = await this.cache.get(request)
    if (cached) return { status: 'translated', record: cached }
    if (this.provider.capability !== 'configured') {
      return { status: 'not_configured', originalText, originalLanguage }
    }
    try {
      const record = await this.provider.translate(request)
      if (record.originalText !== originalText || record.originalLanguage !== originalLanguage) {
        return { status: 'failed', originalText, originalLanguage }
      }
      await this.cache.set(request, record)
      return { status: 'translated', record }
    } catch {
      return { status: 'failed', originalText, originalLanguage }
    }
  }
}
