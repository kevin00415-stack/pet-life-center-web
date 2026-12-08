import type { LiveLocale } from './routes'
import { internalHref } from './routes'
import { AccommodationBreadcrumb } from './SearchCenter'
import { searchCopy } from './search-copy'
import { categoryIds, canonicalCategory, safeSourceUrl, parseSearchQuery, searchParams } from './search-contract'
import { placesCopy } from './places-contract'
import { getDetailGuidance } from './detail-guidance'
import type { PlaceRecord } from './places-contract'
export function PlaceWebsite({ value, locale }: { value?: string; locale: LiveLocale }) {
  const c = placesCopy[locale]
  if (!value?.trim()) return <p>{c.websiteNotProvided}</p>
  const secure = safeSourceUrl(value)
  if (secure) return <a href={secure} target="_blank" rel="noopener noreferrer">{c.website}</a>
  try {
    const url = new URL(value)
    if (url.protocol === 'http:' && !url.username && !url.password) return <p>{c.website}: {url.href}</p>
  } catch { /* A supplied invalid URL is not missing data. */ }
  return <p>{c.websiteUnavailable}</p>
}
export function PlacePayments({ value, locale }: { value?: PlaceRecord['paymentOptions']; locale: LiveLocale }) {
  const c = placesCopy[locale]
  const methods = [value?.acceptsCreditCards === true && c.credit, value?.acceptsDebitCards === true && c.debit, value?.acceptsCashOnly === true && c.cashOnly, value?.acceptsNfc === true && c.nfc].filter(Boolean)
  return methods.length ? <dl><dt>{c.payment}</dt><dd>{methods.join(' · ')}</dd></dl> : null
}
export function PlaceDetails({ locale, search = '' }: { id: string; locale: LiveLocale; search?: string }) {
  const query = parseSearchQuery(search)
  const category = canonicalCategory(new URLSearchParams(search).get('category') ?? 'hospital')
  const categoryLabel = categoryIds.includes(category as typeof categoryIds[number]) ? searchCopy[locale][category as typeof categoryIds[number]] : ''
  const returnHref = internalHref('search',locale) + (!query.invalid && query.category ? '?' + searchParams(query) : '')
  const guidance = getDetailGuidance(category, locale)
  if (new URLSearchParams(search).get('category') === 'dog-park') return <section className="w2-section sc-page"><a href={internalHref('search',locale)+'?category=rescue-shelter&scope=country&countryCode=TW'}>{locale==='zh-TW'?'此分類已更新，前往政府資源':'Category updated. View government resources'}</a></section>
  return <section className="w2-section sc-page" data-google-search-retired><AccommodationBreadcrumb category={category} locale={locale} detail/><h1>{locale==='zh-TW'?'舊版地點連結已停用':'Legacy place link retired'}{categoryLabel && <> · {categoryLabel}</>}</h1>
    <p>{locale==='zh-TW'?'本站已停止 Google 商家搜尋與詳情載入，請改用政府登記資料搜尋。':'Google business search and details have been disconnected. Search government registration data instead.'}</p>
    <a className="w2-button w2-button--secondary" href={returnHref}>{locale==='zh-TW'?'返回政府資料搜尋':'Back to government data search'}{categoryLabel && <> · {categoryLabel}</>}</a>
    {guidance && <p className="sc-notice" data-detail-guidance>{guidance}</p>}
  </section>
}
