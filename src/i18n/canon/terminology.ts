import { guardianCanonicalLocales, type GuardianCanonicalLocale } from './locales'

export type GuardianTerminologyConceptStatus = 'APPROVED' | 'NEEDS_HQ_TERMINOLOGY_DECISION'
export type GuardianNativeReviewStatus = 'not_required' | 'pending' | 'verified'

type LocaleTerms = Readonly<Record<GuardianCanonicalLocale, string>>
type NativeReviewByLocale = Readonly<Record<GuardianCanonicalLocale, GuardianNativeReviewStatus>>

const noNativeReviewRequired = {
  'zh-TW': 'not_required', 'zh-CN': 'not_required', 'en-US': 'not_required',
  'ja-JP': 'not_required', 'ko-KR': 'not_required', 'de-DE': 'not_required', 'fr-FR': 'not_required',
} as const satisfies NativeReviewByLocale

const pendingJaKoDeFr = {
  ...noNativeReviewRequired,
  'ja-JP': 'pending', 'ko-KR': 'pending', 'de-DE': 'pending', 'fr-FR': 'pending',
} as const satisfies NativeReviewByLocale

const pendingKo = {
  ...noNativeReviewRequired,
  'ko-KR': 'pending',
} as const satisfies NativeReviewByLocale

export const approvedCanonicalTerminologyMappings = {
  'guardian.health': { 'zh-TW':'健康','zh-CN':'健康','en-US':'Health','ja-JP':'健康','ko-KR':'건강','de-DE':'Gesundheit','fr-FR':'Santé' },
  'guardian.reminder': { 'zh-TW':'提醒','zh-CN':'提醒','en-US':'Reminders','ja-JP':'リマインダー','ko-KR':'리마인더','de-DE':'Erinnerungen','fr-FR':'Rappels' },
  'guardian.life_journal': { 'zh-TW':'生活日誌','zh-CN':'生活日志','en-US':'Life Journal','ja-JP':'暮らしの記録','ko-KR':'생활 기록','de-DE':'Alltagstagebuch','fr-FR':'Journal du quotidien' },
  'guardian.messages': { 'zh-TW':'訊息','zh-CN':'消息','en-US':'Messages','ja-JP':'メッセージ','ko-KR':'메시지','de-DE':'Nachrichten','fr-FR':'Messages' },
  'guardian.privacy': { 'zh-TW':'隱私權','zh-CN':'隐私','en-US':'Privacy','ja-JP':'プライバシー','ko-KR':'개인정보 보호','de-DE':'Datenschutz','fr-FR':'Confidentialité' },
  'guardian.terms': { 'zh-TW':'使用條款','zh-CN':'使用条款','en-US':'Terms of Use','ja-JP':'利用規約','ko-KR':'이용약관','de-DE':'Nutzungsbedingungen','fr-FR':'Conditions d’utilisation' },
  'guardian.today': { 'zh-TW':'今日','zh-CN':'今天','en-US':'Today','ja-JP':'今日','ko-KR':'오늘','de-DE':'Heute','fr-FR':'Aujourd’hui' },
  'guardian.scanner': { 'zh-TW':'Guardian 動作掃描','zh-CN':'Guardian 动作扫描','en-US':'Guardian Motion Scan','ja-JP':'Guardian モーションスキャン','ko-KR':'Guardian 동작 스캔','de-DE':'Guardian Bewegungsanalyse','fr-FR':'Analyse des mouvements Guardian' },
  'guardian.lost_alert': { 'zh-TW':'走失警示','zh-CN':'走失警报','en-US':'Lost Pet Alert','ja-JP':'迷子ペットアラート','ko-KR':'반려동물 실종 알림','de-DE':'Vermisstenalarm für Tiere','fr-FR':'Alerte de disparition d’un animal' },
  'guardian.brand.platform': { 'zh-TW':'Guardian OS','zh-CN':'Guardian OS','en-US':'Guardian OS','ja-JP':'Guardian OS','ko-KR':'Guardian OS','de-DE':'Guardian OS','fr-FR':'Guardian OS' },
  'guardian.brand.consumer_app': { 'zh-TW':'毛孩一生','zh-CN':'毛孩一生','en-US':'毛孩一生','ja-JP':'毛孩一生','ko-KR':'毛孩一生','de-DE':'毛孩一生','fr-FR':'毛孩一生' },
  'guardian.auth.password.show': { 'zh-TW':'顯示密碼','zh-CN':'显示密码','en-US':'Show password','ja-JP':'パスワードを表示','ko-KR':'비밀번호 표시','de-DE':'Passwort anzeigen','fr-FR':'Afficher le mot de passe' },
  'guardian.auth.password.hide': { 'zh-TW':'隱藏密碼','zh-CN':'隐藏密码','en-US':'Hide password','ja-JP':'パスワードを隠す','ko-KR':'비밀번호 숨기기','de-DE':'Passwort ausblenden','fr-FR':'Masquer le mot de passe' },
} as const satisfies Record<string, LocaleTerms>

export type GuardianTerminologyConcept = Readonly<{
  conceptId: `guardian.${string}`
  status: GuardianTerminologyConceptStatus
  approvedTerms: LocaleTerms
  nativeReviewStatus: NativeReviewByLocale
  productStatus?: 'ACTIVE' | 'RESEARCH_ONLY' | 'PLANNED'
  semanticBoundary?: string
}>

export const guardianTerminologyConcepts: readonly GuardianTerminologyConcept[] = [
  { conceptId:'guardian.health', status:'APPROVED', approvedTerms:approvedCanonicalTerminologyMappings['guardian.health'], nativeReviewStatus:noNativeReviewRequired, productStatus:'ACTIVE' },
  { conceptId:'guardian.reminder', status:'APPROVED', approvedTerms:approvedCanonicalTerminologyMappings['guardian.reminder'], nativeReviewStatus:pendingKo, productStatus:'ACTIVE' },
  { conceptId:'guardian.life_journal', status:'APPROVED', approvedTerms:approvedCanonicalTerminologyMappings['guardian.life_journal'], nativeReviewStatus:pendingJaKoDeFr, productStatus:'ACTIVE' },
  { conceptId:'guardian.messages', status:'APPROVED', approvedTerms:approvedCanonicalTerminologyMappings['guardian.messages'], nativeReviewStatus:noNativeReviewRequired, productStatus:'ACTIVE' },
  { conceptId:'guardian.privacy', status:'APPROVED', approvedTerms:approvedCanonicalTerminologyMappings['guardian.privacy'], nativeReviewStatus:noNativeReviewRequired, productStatus:'ACTIVE' },
  { conceptId:'guardian.terms', status:'APPROVED', approvedTerms:approvedCanonicalTerminologyMappings['guardian.terms'], nativeReviewStatus:pendingJaKoDeFr, productStatus:'ACTIVE' },
  { conceptId:'guardian.today', status:'APPROVED', approvedTerms:approvedCanonicalTerminologyMappings['guardian.today'], nativeReviewStatus:noNativeReviewRequired, productStatus:'ACTIVE' },
  { conceptId:'guardian.scanner', status:'APPROVED', approvedTerms:approvedCanonicalTerminologyMappings['guardian.scanner'], nativeReviewStatus:pendingJaKoDeFr, productStatus:'RESEARCH_ONLY', semanticBoundary:'Pet motion observation only; no diagnosis, disease conclusion, or medical decision.' },
  { conceptId:'guardian.lost_alert', status:'APPROVED', approvedTerms:approvedCanonicalTerminologyMappings['guardian.lost_alert'], nativeReviewStatus:pendingJaKoDeFr, productStatus:'PLANNED', semanticBoundary:'No active tracking, rescue guarantee, connected-hardware claim, or government notification.' },
  { conceptId:'guardian.brand.platform', status:'APPROVED', approvedTerms:approvedCanonicalTerminologyMappings['guardian.brand.platform'], nativeReviewStatus:noNativeReviewRequired, productStatus:'ACTIVE' },
  { conceptId:'guardian.brand.consumer_app', status:'APPROVED', approvedTerms:approvedCanonicalTerminologyMappings['guardian.brand.consumer_app'], nativeReviewStatus:noNativeReviewRequired, productStatus:'ACTIVE' },
] as const

export type GuardianContextException = Readonly<{
  conceptId: `guardian.${string}`
  context: string
  locale: GuardianCanonicalLocale
  approvedVariant: string
  reason: string
  nativeReviewStatus: GuardianNativeReviewStatus
}>

function contextExceptions(
  conceptId: GuardianContextException['conceptId'],
  context: string,
  variants: LocaleTerms,
  reason: string,
  nativeReviews: NativeReviewByLocale = noNativeReviewRequired,
): GuardianContextException[] {
  return guardianCanonicalLocales.map((locale) => ({
    conceptId, context, locale, approvedVariant: variants[locale], reason,
    nativeReviewStatus: nativeReviews[locale],
  }))
}

export const guardianContextExceptions: readonly GuardianContextException[] = [
  ...contextExceptions('guardian.today','navigation',approvedCanonicalTerminologyMappings['guardian.today'],'Compact localized primary-navigation label.'),
  ...contextExceptions('guardian.today','page_title',{
    'zh-TW':'Guardian Today','zh-CN':'Guardian Today','en-US':'Guardian Today','ja-JP':'Guardian Today','ko-KR':'Guardian Today','de-DE':'Guardian Today','fr-FR':'Guardian Today',
  },'Invariant product heading approved separately from the localized navigation label.'),
  ...contextExceptions('guardian.life_journal','navigation_compact',{
    'zh-TW':'日誌','zh-CN':'日志','en-US':'Journal','ja-JP':'記録','ko-KR':'기록','de-DE':'Tagebuch','fr-FR':'Journal',
  },'Compact navigation variant; the full page title retains the canonical term.',pendingJaKoDeFr),
  ...contextExceptions('guardian.reminder','website_feature_title',{
    'zh-TW':'照護提醒','zh-CN':'照护提醒','en-US':'Care reminders','ja-JP':'ケアリマインダー','ko-KR':'돌봄 리마인더','de-DE':'Pflegeerinnerungen','fr-FR':'Rappels de soins',
  },'Website feature context adds the care modifier without redefining Reminder.',pendingKo),
  ...contextExceptions('guardian.privacy','legal_document_title',{
    'zh-TW':'隱私權政策','zh-CN':'隐私政策','en-US':'Privacy Policy','ja-JP':'プライバシーポリシー','ko-KR':'개인정보 처리방침','de-DE':'Datenschutzerklärung','fr-FR':'Politique de confidentialité',
  },'Legal-document title is intentionally fuller than the navigation label.',pendingJaKoDeFr),
  ...contextExceptions('guardian.scanner','home_action_compact',{
    'zh-TW':'掃描','zh-CN':'扫描','en-US':'Scan','ja-JP':'スキャン','ko-KR':'스캔','de-DE':'Scan','fr-FR':'Scanner',
  },'Compact action label; full title remains motion-observation terminology.',pendingJaKoDeFr),
] as const

export const guardianProhibitedTerminology = [
  { conceptId:'guardian.life_journal', locale:'ko-KR', term:'신문', reason:'Means newspaper; permanently prohibited as a Guardian canonical Life Journal term.' },
] as const
