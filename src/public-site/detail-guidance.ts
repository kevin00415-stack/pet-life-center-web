import { canonicalCategory } from './search-contract'
import type { SearchCategory } from './search-contract'
import type { LiveLocale } from './routes'
import { localeSchema } from './routes'

const zh = {
  rescue: '請先聯絡單位確認收容、救援或認養相關資訊。',
  medical: '出發前請電話確認接診／急診狀態。政府開業登記不代表即時接診、24H 或急診受理。',
  sos: '出發前請電話確認接診／急診狀態。政府名冊無法核對 24H 或急診受理，本站未提供 24H 搜尋。此搜尋不受理 SOS 通報。',
  boarding: '毛孩自己入住，主人不住。請先向業者確認寄宿資格、照護時段、入住條件，以及是否提供餵藥或接送服務。',
  stay: '主人帶毛孩一起住宿。請先確認寵物入住政策、體型與數量限制、清潔費及公共區域規則。',
  booking: '請先聯絡店家確認服務時間與預約狀態。',
  park: '請先確認開放時間與現場規定。',
  memorial: '請先聯絡業者確認服務方式與時間。',
  general: '請先聯絡店家確認營業與服務資訊。',
}
const en: typeof zh = {
  rescue: 'Contact the organization first to confirm shelter, rescue or adoption information.',
  medical: 'Call before travelling to confirm whether the clinic is accepting patients or providing emergency care. Government registration does not establish current availability, 24-hour opening or emergency admission.',
  sos: 'Call before travelling to confirm whether the clinic is accepting patients or providing emergency care. Government records do not verify 24-hour or emergency admission; 24-hour search is unavailable. This search does not accept SOS reports.',
  boarding: 'Your pet stays; you do not stay on site. Confirm boarding qualifications, care hours, admission requirements, and whether medication assistance or transport is available.',
  stay: 'You and your pet stay together. Confirm pet policies, size and number limits, cleaning fees and rules for shared areas.',
  booking: 'Contact the business first to confirm service hours and booking availability.',
  park: 'Check opening hours and on-site rules before visiting.',
  memorial: 'Contact the provider first to confirm service arrangements and hours.',
  general: 'Contact the business first to confirm opening hours and service information.',
}

// Reserved locales use the same explicit English fallback as other website copy.
export const detailGuidanceCopy = {
  'zh-TW': zh, 'en-US': en, 'ja-JP': en, 'ko-KR': en, 'de-DE': en, 'fr-FR': en, 'es-ES': en,
} satisfies Record<keyof typeof localeSchema, typeof zh>

export const categoryGuidance = {
  hospital: 'medical', sos: 'sos',
  'pet-boarding': 'boarding', 'pet-friendly-stay': 'stay', 'home-care': 'booking', grooming: 'booking', transport: 'booking',
  'rescue-shelter': 'rescue', park: 'park', 'pet-memorial': 'memorial', 'pet-friendly-shop': 'general',
  restaurant: 'general', supplies: 'general', training: 'general', photography: 'general',
} as const satisfies Record<SearchCategory, keyof typeof zh>

export function getDetailGuidance(category: string, locale: LiveLocale): string | null {
  if (category === 'stay') category = canonicalCategory(category)
  if (category === 'adoption') return null
  const key = Object.hasOwn(categoryGuidance, category)
    ? categoryGuidance[category as SearchCategory] : 'general'
  return detailGuidanceCopy[locale][key]
}
