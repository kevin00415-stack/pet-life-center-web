import type { TranslationRecord, TranslationRequest } from '../models/translation'

export interface TranslationCache {
  get(request: TranslationRequest): Promise<TranslationRecord | undefined>
  set(request: TranslationRequest, record: TranslationRecord): Promise<void>
}
function cacheKey(request: TranslationRequest) {
  return JSON.stringify([request.sourceLocale, request.targetLocale, request.sourceText])
}

export class MemoryTranslationCache implements TranslationCache {
  private readonly records = new Map<string, TranslationRecord>()
  async get(request: TranslationRequest) { return this.records.get(cacheKey(request)) }
  async set(request: TranslationRequest, record: TranslationRecord) { this.records.set(cacheKey(request), record) }
}
