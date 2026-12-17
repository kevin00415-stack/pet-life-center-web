import { ProviderPanel } from './ProviderData'
import { GovernmentAttribution } from './GoogleMapsAttribution'
import { businessInfo, businessInfoBlockers, businessInfoStatus } from './business-info'
import { ServiceDirectory } from './ServiceDirectory'
import { copy } from './copy'
import { extendedCopy } from './extended-copy'
import type { ExtendedPageKey } from './extended-copy'
import { relatedLinks } from './routes'
import type { LiveLocale } from './routes'
import { SiteButton } from './W2Components'
import './product-pages.css'
export function ExtendedPage({page,locale}:{page:ExtendedPageKey;locale:LiveLocale}) {
 const c=copy[locale],t=extendedCopy[locale][page],en=locale==='en-US',legal=page==='privacy'||page==='terms'
 const heading=page==='services'?(en?'Explore everyday care, places and community resources':'探索日常照護、生活地點與公益資源'):t.heading
 const status=page==='services'?(en?'Service category directory':'服務分類目錄'):c.pages[page].status
 return <article className="product-page extended-page w2-section" data-extended-page={page} data-status={legal?'draft':page==='services'?'directory':'planned'}>
  <header className="product-intro"><p className="w2-eyebrow">PET LIFE CENTER</p><h1>{c.pages[page].title}</h1><p className="product-lead">{heading}</p><p className="w2-status">{status}</p><p className="extended-description">{c.pages[page].body}</p></header>
  {(page==='support'||legal)&&<section className="product-panel" data-business-status={businessInfoStatus}><h2>{en?'Operator and contact information':'營運與聯絡資訊'}</h2>{businessInfo.supportEmail?<a className="product-contact-email" href={'mailto:'+businessInfo.supportEmail}>{businessInfo.supportEmail}</a>:<p>{en?'An official contact channel has not been provided. This website cannot accept support requests yet.':'正式聯絡窗口尚未提供，本網站目前無法受理支援請求。'}</p>}<dl>{Object.entries(businessInfo).map(([key,value])=><div key={key}><dt>{{operatorName:en?'Operator':'營運主體',address:en?'Address':'地址',supportEmail:en?'Support email':'支援信箱',privacyEmail:en?'Privacy email':'隱私聯絡信箱',effectiveDate:en?'Effective date':'生效日期',supportHours:en?'Support hours':'服務時間'}[key]}</dt><dd>{value??(en?'Pending operator confirmation':'待營運方確認')}</dd></div>)}</dl>{businessInfoBlockers.length>0&&<p>{en?'Publication is pending business information and policy review.':'正式公開營運尚待補齊上述資料與政策審核。'}</p>}</section>}
  {legal&&<section className="product-panel"><h2>{en?'Website submissions and data handling':'網站提交與資料處理'}</h2><p>{en?'Clinic claims contain private contact information and proposed public business details. Reports and sightings stay in a review queue. Lost-pet contact details and photos become public only after consent and review; resolved cases hide public contact details.':'院所認領包含私密聯絡資訊與擬公開的店家資料。錯誤回報與目擊資訊先進入待審區；協尋聯絡方式與照片須經同意及審核才公開，結案後隱藏公開聯絡方式。'}</p><p>{en?'Submitted records are stored in Cloudflare D1. Management tokens are held only in browser memory, and their hashes are stored on the server. Abuse limits use a keyed, time-window digest of the request IP. Retention, deletion requests and privacy contact details require operator approval before production.':'提交紀錄儲存在 Cloudflare D1。管理金鑰只保留於瀏覽器記憶體，伺服器儲存其雜湊；防濫用計數使用帶密鑰且依時間區間變換的 IP 摘要。保存期限、刪除申請流程及隱私聯絡窗口仍需營運方核定後才能正式上線。'}</p></section>}
  {legal && <section className="product-panel"><h2>{en?'Government open data':'政府開放資料'}</h2><GovernmentAttribution locale={locale}/></section>}
  {page==='services' && <ServiceDirectory locale={locale}/>}
  {page!=='services' && <nav className="product-jumps" aria-label={en?'On this page':'本頁導覽'}>{t.sections.map(([title],i)=><a key={title} href={'#section-'+i}>{title}</a>)}{t.faq.length>0&&<a href="#faq">{en?'Frequently asked questions':'常見問題'}</a>}</nav>}
  {page!=='services' && t.sections.map(([title,cards],i)=><section id={'section-'+i} aria-labelledby={'heading-'+i} key={title}><h2 id={'heading-'+i}>{title}</h2><div className={legal?'extended-legal':'product-grid'}>{cards.map(([heading,body])=><section className="product-card" key={heading}><h3>{heading}</h3><p>{body}</p></section>)}</div></section>)}
  {page!=='services' && t.faq.length>0&&<section id="faq"><h2>{en?'Frequently asked questions':'常見問題'}</h2>{t.faq.map(([q,a])=><details className="product-faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>}
  {page==='business'&&<section className="product-panel"><h2>{en?'Partnership contact':'合作聯絡'}</h2><p>{en?'The support page provides the official email. This link does not send an enquiry.':'支援頁提供正式聯絡信箱。此連結不會送出洽詢。'}</p><div className="w2-actions"><SiteButton route="support" locale={locale}>{en?'View contact status':'查看聯絡管道狀態'}</SiteButton></div></section>}
  {page==='business'&&<ProviderPanel locale={locale}/>}
  {page==='support'&&<section className="product-panel"><h2>{en?'Download availability':'下載開放狀態'}</h2><p>{en?'Check the download page for confirmed release information.':'前往下載頁確認正式發布資訊。'}</p><div className="w2-actions"><SiteButton route="download" locale={locale}>{c.pages.download.title}</SiteButton></div></section>}
  <section className="product-related"><h2>{en?'Explore next':'接著了解'}</h2><div className="w2-actions">{relatedLinks[page].map(route=><SiteButton key={route} route={route} locale={locale} secondary>{c.pages[route].label??c.pages[route].title}</SiteButton>)}</div></section>
 </article>
}
