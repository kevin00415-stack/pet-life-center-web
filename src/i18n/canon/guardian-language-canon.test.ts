import { createHash } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import { guardianAuthSnapshot } from './authSnapshot'
import { guardianCanonicalLocales } from './locales'
import { guardianLanguageCanon, guardianLanguageCanonHashInput, guardianLanguageNamespaces } from './manifest'
import { approvedCanonicalTerminologyMappings, guardianContextExceptions, guardianProhibitedTerminology, guardianTerminologyConcepts } from './terminology'
import { supportedLocales, translationDictionaries } from '../translations'
import { publicSiteLocales } from '../../public-site/locale'
import { publicSiteContent } from '../../public-site/content'
import { messagesCopy } from '../../features/messages/messages-copy'

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

describe('Guardian Global Language Canon v1', () => {
  test('locks exactly one seven-locale product set across runtime snapshots', () => {
    expect(guardianCanonicalLocales).toEqual(['zh-TW','zh-CN','en-US','ja-JP','ko-KR','de-DE','fr-FR'])
    expect(supportedLocales.map(({ code }) => code)).toEqual(guardianCanonicalLocales)
    expect(publicSiteLocales).toBe(guardianCanonicalLocales)
    expect(Object.keys(guardianAuthSnapshot)).toEqual(guardianCanonicalLocales)
  })

  test('registers every approved namespace once', () => {
    expect(guardianLanguageNamespaces).toEqual(['core','app','website','messages','auth','health','scanner','tracking','lost-alert','professional-workspaces'])
    expect(new Set(guardianLanguageNamespaces).size).toBe(guardianLanguageNamespaces.length)
  })

  test('reproduces the checked-in deterministic SHA-256 Canon hash', () => {
    const actual = createHash('sha256').update(stableStringify(guardianLanguageCanonHashInput), 'utf8').digest('hex')
    expect(guardianLanguageCanon.canonHashAlgorithm).toBe('SHA-256')
    expect(actual).toBe(guardianLanguageCanon.canonHash)
  })

  test('keeps approved Auth Eye terminology complete in every locale', () => {
    for (const locale of guardianCanonicalLocales) {
      expect(guardianAuthSnapshot[locale].showPassword).toBe(approvedCanonicalTerminologyMappings['guardian.auth.password.show'][locale])
      expect(guardianAuthSnapshot[locale].hidePassword).toBe(approvedCanonicalTerminologyMappings['guardian.auth.password.hide'][locale])
    }
  })

  test('locks every Batch A concept while preserving pending native review truthfully', () => {
    expect(guardianTerminologyConcepts).toHaveLength(11)
    expect(guardianTerminologyConcepts.every(({ status }) => status === 'APPROVED')).toBe(true)
    const concept = (id: string) => guardianTerminologyConcepts.find(({ conceptId }) => conceptId === id)
    expect(concept('guardian.life_journal')?.nativeReviewStatus).toMatchObject({ 'ja-JP':'pending','ko-KR':'pending','de-DE':'pending','fr-FR':'pending' })
    expect(concept('guardian.reminder')?.nativeReviewStatus['ko-KR']).toBe('pending')
    expect(concept('guardian.scanner')).toMatchObject({ productStatus:'RESEARCH_ONLY' })
    expect(concept('guardian.lost_alert')).toMatchObject({ productStatus:'PLANNED' })
    expect(guardianLanguageCanon.terminologyVersion).toBe('1.1.0')
  })

  test('keeps context exceptions complete, deterministic, and review-auditable', () => {
    const exception = (conceptId: string, context: string, locale: string) =>
      guardianContextExceptions.find((item) => item.conceptId === conceptId && item.context === context && item.locale === locale)
    expect(exception('guardian.today','navigation','zh-CN')?.approvedVariant).toBe('今天')
    expect(exception('guardian.today','page_title','fr-FR')?.approvedVariant).toBe('Guardian Today')
    expect(exception('guardian.privacy','legal_document_title','de-DE')).toMatchObject({ approvedVariant:'Datenschutzerklärung', nativeReviewStatus:'pending' })
    expect(exception('guardian.life_journal','navigation_compact','ko-KR')).toMatchObject({ approvedVariant:'기록', nativeReviewStatus:'pending' })
    for (const context of ['navigation','page_title']) {
      expect(guardianContextExceptions.filter((item) => item.conceptId === 'guardian.today' && item.context === context)).toHaveLength(7)
    }
  })

  test('aligns APP, Website, Messages, and Auth snapshots to Batch A terminology', () => {
    const exception = (conceptId: string, context: string, locale: string) =>
      guardianContextExceptions.find((item) => item.conceptId === conceptId && item.context === context && item.locale === locale)?.approvedVariant
    for (const locale of guardianCanonicalLocales) {
      const app = translationDictionaries[locale]
      expect(app.navHealth).toBe(approvedCanonicalTerminologyMappings['guardian.health'][locale])
      expect(app.navReminders).toBe(approvedCanonicalTerminologyMappings['guardian.reminder'][locale])
      expect(app.navJournal).toBe(exception('guardian.life_journal','navigation_compact',locale))
      expect(app.homeActionMessages).toBe(approvedCanonicalTerminologyMappings['guardian.messages'][locale])
      expect(app.iaPrivacy).toBe(approvedCanonicalTerminologyMappings['guardian.privacy'][locale])
      expect(app.iaTerms).toBe(approvedCanonicalTerminologyMappings['guardian.terms'][locale])
      expect(app.navToday).toBe(approvedCanonicalTerminologyMappings['guardian.today'][locale])
      expect(app.guardianScannerTitle).toBe(approvedCanonicalTerminologyMappings['guardian.scanner'][locale])
      expect(app.guardianLostAlertTitle).toBe(approvedCanonicalTerminologyMappings['guardian.lost_alert'][locale])
      expect(app.homeActionScan).toBe(exception('guardian.scanner','home_action_compact',locale))
      expect(app.platformBrand).toBe(approvedCanonicalTerminologyMappings['guardian.brand.platform'][locale])
      expect(app.brandTitle).toBe(approvedCanonicalTerminologyMappings['guardian.brand.consumer_app'][locale])

      const website = publicSiteContent[locale]
      expect(website.brand).toBe(approvedCanonicalTerminologyMappings['guardian.brand.consumer_app'][locale])
      expect(website.todayTitle).toBe(exception('guardian.today','page_title',locale))
      expect(website.privacyLink).toBe(exception('guardian.privacy','legal_document_title',locale))
      expect(website.termsLink).toBe(approvedCanonicalTerminologyMappings['guardian.terms'][locale])
      expect(website.globalCards[0]?.[0]).toBe(approvedCanonicalTerminologyMappings['guardian.life_journal'][locale])
      expect(website.featureCards[0]?.[0]).toBe(exception('guardian.reminder','website_feature_title',locale))

      expect(messagesCopy(locale)).toMatchObject({
        platformBrand: approvedCanonicalTerminologyMappings['guardian.brand.platform'][locale],
        title: approvedCanonicalTerminologyMappings['guardian.messages'][locale],
      })
      expect(guardianAuthSnapshot[locale].platformBrand).toBe(approvedCanonicalTerminologyMappings['guardian.brand.platform'][locale])
    }
  })

  test('permanently rejects Korean newspaper as Life Journal terminology', () => {
    expect(guardianProhibitedTerminology).toContainEqual(expect.objectContaining({ conceptId:'guardian.life_journal', locale:'ko-KR', term:'신문' }))
    expect(approvedCanonicalTerminologyMappings['guardian.life_journal']['ko-KR']).toBe('생활 기록')
    const runtimeSnapshots = JSON.stringify({ translationDictionaries, publicSiteContent, messages: guardianCanonicalLocales.map(messagesCopy), guardianAuthSnapshot })
    expect(runtimeSnapshots).not.toContain('신문')
  })
})
