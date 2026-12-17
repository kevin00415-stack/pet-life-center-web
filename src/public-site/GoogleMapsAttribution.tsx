// shortcut: legacy filename, rename when directory permits new filenames.
import { governmentSources, governmentLicense, governmentCategory } from './search-contract'
import type { LiveLocale } from './routes'

export function GovernmentAttribution({ locale, category }: { locale: LiveLocale; category?: string }) {
 const en = locale === 'en-US'
 return <aside className="sc-notice sc-source-note" data-government-source>
  {/* Always-visible required credit; the full notice below is collapsible but complete. */}
  <p className="sc-source-line">{en ? 'Source: Taiwan government open data and official public notices · License: Open Government Data License 1.0 (full notice, source links and license link below)' : '資料來源：政府開放資料與官方公示（台灣）· 授權：政府資料開放授權條款第1版（完整說明、來源與授權連結請展開）'}</p>
  <details className="sc-source-details"><summary>{en ? 'Data sources and license details' : '資料來源與授權說明（展開）'}</summary>
  <p>{en ? 'Public notices compiled: 2026-11-30; coverage varies by source and may be incomplete or delayed. Clinic and boarding registrations are retrieved when queried.' : '公示名冊整理日：2026-11-30；各來源涵蓋不同，資料可能不完整或延遲。動物醫院及寄養登記於查詢時向來源取得。'}</p>
  <p>{en ? 'Sources: government open data and official public notices (Taiwan)' : '資料來源：政府開放資料與官方公示（台灣）'} · {(category && governmentCategory(category) ? [governmentSources[category]] : [...new Map(Object.values(governmentSources).map(source=>[source.url,source])).values()]).map(source => <a key={source.url} className="sc-back" style={{color:'var(--w2-primary-dark)',textDecoration:'underline',marginRight:12}} href={source.url} target="_blank" rel="noopener noreferrer">{en ? source.english : source.name} · {en ? 'see source for edition' : '版本詳見來源'}</a>)}</p>
  <p>{en ? 'This open data is publicly released under the Open Government Data License, version 1.0, and may be used subject to its terms.' : '此開放資料依政府資料開放授權條款第1版進行公眾釋出，使用者於遵守條款各項規定之前提下，得利用之。'} <a className="sc-back" style={{color:'var(--w2-primary-dark)',textDecoration:'underline',marginRight:12}} href={governmentLicense} target="_blank" rel="noopener noreferrer">{en ? 'Open Government Data License 1.0' : '政府資料開放授權條款第1版'}</a></p>
  <p>{en ? 'Public records do not certify all legal compliance, professional qualifications, service quality or government endorsement. Some notices cover selected cities only; confirm addresses and availability with the provider. Official names and addresses remain in the source language.' : '公示紀錄只反映來源資料，不代表全部營運行為合法、專業資格、服務品質或政府推薦。部分名冊僅涵蓋特定縣市；完整地址、接案及開放現況請向原單位確認。'}</p>
 </details>
 </aside>
}
