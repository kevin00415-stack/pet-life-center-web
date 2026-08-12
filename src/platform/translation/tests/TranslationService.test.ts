import { describe, expect, test } from 'vitest'
import { MemoryTranslationCache } from '../cache/TranslationCache'
import { UnavailableTranslationProvider, type TranslationProvider } from '../adapters/TranslationProvider'
import { TranslationService } from '../services/TranslationService'

const request = { contentClassification: 'USER_CONTENT', sourceText: '今日は散歩が楽しかったです。', sourceLocale: 'ja-JP', targetLocale: 'zh-TW' } as const

describe('TranslationService', () => {
  test('fails closed without sending text when no provider is configured', async () => {
    const service = new TranslationService(new UnavailableTranslationProvider(), new MemoryTranslationCache())
    await expect(service.translate(request)).resolves.toEqual({
      status: 'not_configured',
      originalText: request.sourceText,
      originalLanguage: request.sourceLocale,
    })
  })

  test('preserves original text and caches provider-neutral metadata', async () => {
    let calls = 0
    const provider: TranslationProvider = {
      id: 'test-fixture',
      capability: 'configured',
      async translate(value) {
        calls += 1
        return {
          originalText: value.sourceText,
          originalLanguage: value.sourceLocale,
          translatedText: '今天散步很開心。',
          metadata: { provider: 'test-fixture', sourceLocale: value.sourceLocale, targetLocale: value.targetLocale, translatedAt: new Date(0).toISOString() },
        }
      },
    }
    const service = new TranslationService(provider, new MemoryTranslationCache())
    expect((await service.translate(request)).status).toBe('translated')
    expect((await service.translate(request)).status).toBe('translated')
    expect(calls).toBe(1)
  })

  test('rejects a provider result that mutates the original', async () => {
    const provider: TranslationProvider = {
      id: 'invalid',
      capability: 'configured',
      async translate(value) {
        return { originalText: 'changed', originalLanguage: value.sourceLocale, translatedText: 'x', metadata: { provider: 'invalid', sourceLocale: value.sourceLocale, targetLocale: value.targetLocale, translatedAt: new Date(0).toISOString() } }
      },
    }
    await expect(new TranslationService(provider, new MemoryTranslationCache()).translate(request)).resolves.toMatchObject({ status: 'failed', originalText: request.sourceText })
  })

  test.each(['PRODUCT_LANGUAGE', 'SYSTEM_INTERNAL'] as const)('rejects %s before cache or provider access', async (contentClassification) => {
    let providerCalls = 0
    let cacheCalls = 0
    const provider: TranslationProvider = {
      id: 'must-not-run', capability: 'configured',
      async translate(value) {
        providerCalls += 1
        return { originalText: value.sourceText, originalLanguage: value.sourceLocale, translatedText: 'x', metadata: { provider: 'must-not-run', sourceLocale: value.sourceLocale, targetLocale: value.targetLocale, translatedAt: new Date(0).toISOString() } }
      },
    }
    const cache = {
      async get() { cacheCalls += 1; return undefined },
      async set() { cacheCalls += 1 },
    }
    const result = await new TranslationService(provider, cache).translate({ ...request, contentClassification })
    expect(result).toMatchObject({ status: 'rejected', reason: 'content-classification-not-translatable', originalText: request.sourceText })
    expect(providerCalls).toBe(0)
    expect(cacheCalls).toBe(0)
  })
})
