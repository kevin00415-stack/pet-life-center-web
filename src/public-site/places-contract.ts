import type { SearchRecord } from './search-contract'
import type { LiveLocale } from './routes'

export interface Verification24h {
  is24hVerified: boolean
  verifiedAt: string | null
  verificationSource: string | null
  verificationExpiresAt: string | null
}
export const unverified24h: Verification24h = {
  is24hVerified: false, verifiedAt: null, verificationSource: null, verificationExpiresAt: null,
}
export function isCurrent24hVerification(value: Verification24h | undefined, now = Date.now()) {
  return !!value?.is24hVerified && !!value.verificationSource?.trim() &&
    Number.isFinite(Date.parse(value.verifiedAt ?? '')) && Date.parse(value.verifiedAt!) <= now &&
    Number.isFinite(Date.parse(value.verificationExpiresAt ?? '')) && Date.parse(value.verificationExpiresAt!) > now
}
export const validPlaceId = (id: string) => /^[A-Za-z0-9_-]{10,255}$/.test(id)
export function placeHref(id: string, locale: LiveLocale) {
  return (locale === 'en-US' ? '/en-US' : '') + '/places/' + encodeURIComponent(id)
}
export function parsePlaceRoute(pathname: string): { id: string; locale: LiveLocale } | null {
  const match = pathname.split(/[?#]/)[0].match(/^\/(?:(zh-TW|en-US)\/)?places\/([A-Za-z0-9_-]{10,255})\/?$/)
  return match ? { id: match[2], locale: match[1] === 'en-US' ? 'en-US' : 'zh-TW' } : null
}
export interface PaymentOptions {
  acceptsCreditCards?: boolean
  acceptsDebitCards?: boolean
  acceptsCashOnly?: boolean
  acceptsNfc?: boolean
}
export interface PlaceRecord extends SearchRecord {
  ownedMedical?: {is24h:boolean|null;emergencyAvailable:boolean|null;temporaryClosed:boolean;verified:boolean}
  paymentOptions?: PaymentOptions
  placeId: string
  is24hCandidate: boolean
  verification24h: Verification24h
  website?: string
  attribution: { provider: string; uri?: string }[]
}
export const placesCopy = {
  'zh-TW': {
    payment: '付款方式', credit: '信用卡', debit: '簽帳金融卡', cashOnly: '僅收現金', nfc: 'NFC 感應付款',
    details: '查看詳情', title: '店家詳情', website: '官方網站', unavailable: '找不到此地點，或資料暫時無法取得。',
    choose: '請選擇搜尋範圍與服務分類後提交搜尋。',
    source: '資料來源：政府開放資料與官方公示。來源範圍及版本見結果卡，不代表全部營運行為合法、專業資格或即時可用。',
    candidate: '官方夜間／24H名冊，未逐家驗證24小時；出發前請電話確認', verified: '毛孩生活中心已驗證 24H',
    phoneNotProvided: '店家未提供電話', hoursNotProvided: '店家未提供營業時間', websiteNotProvided: '店家未提供官方網站', websiteUnavailable: '官方網站網址無法安全顯示',
    acquired: '取得時間', legal: '政府資料依政府資料開放授權條款第1版提供，登記紀錄不代表全部營運行為均合法。',
  },
  'en-US': {
    payment: 'Payment methods', credit: 'Credit cards', debit: 'Debit cards', cashOnly: 'Cash only', nfc: 'NFC payments',
    details: 'View details', title: 'Place details', website: 'Official website', unavailable: 'This place was not found or is temporarily unavailable.',
    choose: 'Select a search area and service category, then submit your search.',
    source: 'Sources: government open data and official public notices. See result cards for source coverage and edition; records do not certify all legal compliance, qualifications or current availability.',
    candidate: 'Official night / 24-hour notice; 24-hour availability is not independently verified. Call before travelling.', verified: '24-hour service verified by Pet Life Center',
    phoneNotProvided: 'Business has not provided a phone number', hoursNotProvided: 'Business has not provided opening hours', websiteNotProvided: 'Business has not provided an official website', websiteUnavailable: 'The website address cannot be displayed safely',
    acquired: 'Retrieved at', legal: 'Government data is provided under Open Government Data License 1.0. Registration does not guarantee all legal compliance.',
  },
} as const
