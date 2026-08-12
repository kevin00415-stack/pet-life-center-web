import type { TranslationRecord, UserContentTranslationRequest } from '../models/translation'

export interface TranslationCache {
  get(request: UserContentTranslationRequest): Promise<TranslationRecord | undefined>
  set(request: UserContentTranslationRequest, record: TranslationRecord): Promise<void>
}
function cacheKey(request: UserContentTranslationRequest) {
  return JSON.stringify([request.contentClassification, request.sourceLocale, request.targetLocale, request.sourceText])
}

export class MemoryTranslationCache implements TranslationCache {
  private readonly records = new Map<string, TranslationRecord>()
  async get(request: UserContentTranslationRequest) { return this.records.get(cacheKey(request)) }
  async set(request: UserContentTranslationRequest, record: TranslationRecord) { this.records.set(cacheKey(request), record) }
}
