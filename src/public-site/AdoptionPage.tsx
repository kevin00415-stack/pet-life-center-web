import { copy } from './copy'
import { SiteButton } from './W2Components'
import { safeSourceUrl } from './search-contract'
import { searchCopy } from './search-copy'
import { localeSchema, internalHref } from './routes'
import type { LiveLocale } from './routes'
import './product-pages.css'

// Enable an external entry only after its real destination and reuse terms are reviewed.
export const adoptionSources: readonly {id:'shelters'|'organizations'; url:string|null}[] = [
 {id:'shelters',url:'https://animal.moa.gov.tw/Frontend/PublicShelter'}, {id:'organizations',url:null},
]
const zh={
 title:'公益認養', status:'官方來源導覽',
 intro:'這裡提供官方收容所聯絡入口，目前沒有即時可認養動物名單，也不受理認養申請。',
 shelters:'官方收容所入口', organizations:'公益認養團體入口', pending:'入口網址確認中，目前尚未提供外部連結。',
 sources:'資料來源與更新規劃', sourceBody:'未來規劃整合官方收容所與公益團體的認養資訊，先確認資料授權、更新頻率與來源連結，再開放查詢。Google 地點搜尋不作為可認養動物的主要資料來源。',
 next:'認養前的準備', nextBody:'請評估長期照護時間、生活空間與支出。認養條件、動物狀況及是否仍可認養，需向原收容所或公益團體確認；本站尚未提供即時狀態。',
 open:'前往原始來源', services:'查看全部服務',
}
const en:typeof zh={
 title:'Pet adoption',status:'Official source directory',
 intro:'This directory links to official shelter contacts. No live list of adoptable animals is available, and adoption applications are not accepted here.',
 shelters:'Official shelter resources',organizations:'Animal welfare organizations',pending:'Resource URLs are awaiting verification. No external link is available yet.',
 sources:'Sources and update plans',sourceBody:'We plan to integrate adoption information from official shelters and animal welfare organizations after reviewing permissions, update frequency and source links. Google Places will not be the primary source of adoptable animal listings.',
 next:'Preparing to adopt',nextBody:'Consider your long-term care time, living space and expenses. Confirm adoption requirements, animal condition and availability with the original shelter or organization. This website does not provide live availability.',
 open:'Visit original source',services:'View all services',
}
export const adoptionCopy={'zh-TW':zh,'en-US':en,'ja-JP':en,'ko-KR':en,'de-DE':en,'fr-FR':en,'es-ES':en} satisfies Record<keyof typeof localeSchema,typeof zh>
export function AdoptionPage({locale}:{locale:LiveLocale}) {
 const c=adoptionCopy[locale]
 return <article className="product-page w2-section" data-page="adoption" data-status="directory">
  <header className="product-intro"><p className="w2-eyebrow">GUARDIAN</p><h1>{c.title}</h1><p className="w2-status">{c.status}</p><p className="product-lead">{c.intro}</p></header>
  <div className="product-grid">{adoptionSources.filter(source=>source.url).map(source=>{const href=safeSourceUrl(source.url??undefined);return <section className="product-card" key={source.id}><h2>{c[source.id]}</h2>{href?<a href={href} target="_blank" rel="noopener noreferrer">{c.open}</a>:<p>{c.pending}</p>}</section>})}</div>
  <section className="product-panel"><h2>{c.sources}</h2><p>{c.sourceBody}</p></section>
  <section className="product-panel"><h2>{c.next}</h2><p>{c.nextBody}</p></section>
  <div className="w2-actions"><a className="w2-button" href={internalHref('search',locale)+'?category=rescue-shelter&scope=country&countryCode=TW'}>{searchCopy[locale]['rescue-shelter']}</a><SiteButton route="services" locale={locale}>{c.services}</SiteButton><SiteButton route="support" locale={locale} secondary>{copy[locale].pages.support.title}</SiteButton></div>
 </article>
}
