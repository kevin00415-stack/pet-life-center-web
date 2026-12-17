import type { Database } from './database'
import { publicProviders } from './public-read'
import { categories, categoryIds, filterRecords, parseSearchQuery } from '../../src/public-site/search-contract'
import type { SearchCategory, SearchRecord } from '../../src/public-site/search-contract'

export async function searchProviders(db: Database, url: URL): Promise<SearchRecord[]> {
  const query = parseSearchQuery(url.search)
  if (query.invalid || !query.category || query.q.length > 100 || [...url.searchParams.keys()].some(key => !['scope', 'category', 'countryCode', 'admin1', 'city', 'district', 'q'].includes(key))) throw Error('input')
  const rows = await publicProviders(db, query.countryCode)
  if (!rows.length) return []
  const links = (await db.prepare(`SELECT provider_id,gov_source_id FROM provider_gov_links WHERE link_status='confirmed' AND provider_id IN (${rows.map(() => '?').join(',')})`).bind(...rows.map(row => String(row.id))).all<{ provider_id: string; gov_source_id: string }>()).results
  const records: SearchRecord[] = []
  for (const row of rows) {
    let category = row.category === 'pet-supplies' ? 'supplies' : String(row.category)
    if (query.category === 'sos' && category === 'hospital' && row.is_24h === 1 && row.emergency_available === 1 && row.temporary_closed !== 1) category = 'sos'
    if (!categoryIds.includes(category as SearchCategory)) continue
    const name = String(row.name_owned), address = String(row.address_owned)
    records.push({ id: 'provider:' + row.id, name: { 'zh-TW': name, 'en-US': name }, address: { 'zh-TW': address, 'en-US': address }, ...categories[category as SearchCategory], searchCategory: category as SearchCategory,
      location: { countryCode: String(row.country_code), admin1: String(row.admin_level_1 || row.city || '') }, phone: String(row.phone_owned || ''), services: [],
      ...(category === 'sos' ? { is24h: true } : {}),
      ...(typeof row.latitude === 'number' && typeof row.longitude === 'number' && row.coordinate_source ? { gps: { lat: row.latitude, lng: row.longitude }, gpsSource: row.coordinate_source as SearchRecord['gpsSource'] } : {}),
      publication: { 'zh-TW': '商家自行登錄・已審核', 'en-US': 'Business-submitted · reviewed' },
      source: { name: { 'zh-TW': '毛孩生活中心・商家自有資料', 'en-US': 'Pet Life Center · business-submitted information' }, url: new URL('/api/providers/' + row.id, url).href },
      serviceUrl: String(row.website_owned || ''), updatedAt: String(row.updated_at), governmentRefs: links.filter(link => link.provider_id === row.id).map(link => link.gov_source_id),
    })
  }
  return filterRecords(records, query)
}
