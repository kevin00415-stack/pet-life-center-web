import { GuardianLogo } from './GuardianLogo'
import { useState } from 'react'
import { copy } from './copy'
import { integrationCopy } from './integration-copy'
import contract from './integration.json'
import { internalHref, relatedLinks } from './routes'
import type { LiveLocale } from './routes'
import { DownloadButtons, SiteButton } from './W2Components'
import './product-pages.css'
export type ProductPageKey = 'local' | 'care' | 'features' | 'download'
const text = {
 'zh-TW': {
  intro: ['把日常留在身邊，把照護整理清楚。','從個人照護開始，清楚了解工作台的現況。','找到適合你與毛孩的紀錄方式。','正式下載開放前，先了解準備進度。'],
  status: ['App 本機功能・公開下載準備中','個人照護・多人協作尚未開放','App 功能介紹・網站不讀取個人紀錄','商店下載尚未開放'],
  overview:'本頁導覽', sections:['使用情境','使用前須知','常見問題'],
  localCards:[['留住日常','以毛孩為中心整理每日紀錄、照片與影片，讓片段有跡可循。'],['整理照護','記錄觀察、體重、疫苗、就診與用藥，準備與獸醫討論的資料。'],['自己掌握備份','使用本機備份與還原功能保存紀錄；本機備份不等於雲端同步。']],
  localSteps:['先整理毛孩資料，再選擇需要的紀錄功能。','記錄實際觀察與時間，搭配照片或影片補充。','定期備份；更換裝置前確認備份內容與還原方式。'],
  localFaq:[['官網可以查看我的紀錄嗎？','不可以。本網站只提供產品資訊，不讀取 App 內的毛孩或照護紀錄。'],['可以直接從網站開啟 App 功能嗎？','目前不提供指定功能的 App 直達連結，請在 App 內使用功能導覽。'],['資料會自動同步到雲端嗎？','本頁介紹本機功能，不提供雲端同步承諾。請自行保管匯出的備份。']],
  careCards:[['目前可以了解的範圍','App「更多」的照護工作台沿用既有毛孩與提醒資料，提供今日任務、完成狀態與個人交接摘要。'],['尚未開放','任務指派、多人協作及組織照護仍在準備中，本頁不受理邀請或建立照護團隊。'],['現在的個人紀錄','個人日常與健康紀錄請查看 Guardian Local 與功能介紹，不需透過協作工作台。']],
  careSteps:['先查看 Guardian Local，了解個人紀錄用途。','依功能介紹選擇需要的 App 紀錄方式。','工作台未開放的能力，待正式公告後再使用。'],
  careFaq:[['可以邀請家人一起照護嗎？','目前不提供多人共同照護或邀請功能。'],['工作台會自動整合照護資料嗎？','工作台沿用 App 既有毛孩與提醒資料，顯示今日任務及完成狀態。官網不能讀取這些個人紀錄。']],
  search:'搜尋功能', searchHint:'輸入功能名稱或用途', all:'全部功能', groups:['生活與媒體','健康與照護','提醒與資料'], results:'項功能', empty:'找不到符合的功能，請換個關鍵字或清除篩選。', reset:'清除搜尋與篩選', detail:'此功能的直達連結', catalog:'功能目錄',
  note:'功能介紹依目前產品資料整理；實際可用範圍以取得的 App 版本為準。',
  downloadTitle:'下載與版本狀態', platforms:[['iOS','App Store 連結尚未開放；支援的 iOS 版本與裝置清單將隨正式版本公布。'],['Android','Google Play 連結尚未開放；支援的 Android 版本與裝置清單將隨正式版本公布。']],
  release:'公開版本資訊', releaseBody:'目前尚無可供公開下載的商店版本資訊。版本號、系統需求、安裝步驟與更新紀錄，將在正式發布後列於本頁。',
  downloadFaq:[['現在可以下載嗎？','目前商店按鈕維持停用，沒有公開安裝檔。正式連結確認後才會啟用。'],['為什麼沒有系統需求或版本號？','尚未確認公開發行版本，這些資訊會與正式發布一起公布。']],
  related:'接著了解', steps:'使用順序', faq:'常見問題', availability:'使用範圍'
 },
 'en-US': {
  intro:['Keep everyday moments close and care records organized.','Understand the current scope of the personal care workspace.','Find a way to record what matters to you and your pets.','Check release readiness before public downloads open.'],
  status:['Local App features · public download pending','Personal care · shared care not yet available','App feature information · no access to personal records','Store downloads are not available'],
  overview:'On this page',sections:['Everyday uses','Before you start','Frequently asked questions'],
  localCards:[['Keep everyday moments','Organize daily notes, photos and videos around each pet.'],['Organize care records','Record observations, weight, vaccinations, visits and medication for discussions with your veterinarian.'],['Manage your backups','Use local backup and restore to keep records. A local backup is not cloud synchronization.']],
  localSteps:['Start with a pet profile, then choose the records you need.','Record what you observed and when, with photos or videos for context.','Back up regularly and review backup and restore steps before changing devices.'],
  localFaq:[['Can this website display my records?','No. This website provides product information and does not access pet or care records in the App.'],['Can I open an App feature from this website?','Direct links to App screens are not available. Use the feature catalogue within the App.'],['Are records automatically synced to the cloud?','This page describes local features and does not promise cloud sync. Keep your exported backups safe.']],
  careCards:[['Current scope','Care under More uses existing local pets and reminders, with today’s tasks, completion status and a personal handoff summary.'],['Not yet available','Task assignment, shared care and organization workflows are in preparation. This page does not accept invitations or create teams.'],['Personal records today','Explore Guardian Local and the feature catalogue for personal daily and health records. These do not require a collaboration workspace.']],
  careSteps:['Explore Guardian Local to understand personal records.','Find the App recording features you need in the catalogue.','Wait for an official announcement before relying on planned workspace capabilities.'],
  careFaq:[['Can I invite my family to share care?','Shared care and invitations are not currently available.'],['Does the workspace combine care records automatically?','The workspace reads existing local pets and reminders. This website cannot access those personal records.']],
  search:'Search features',searchHint:'Search by name or purpose',all:'All features',groups:['Life and media','Health and care','Reminders and data'],results:'features',empty:'No matching features. Try another keyword or clear the filters.',reset:'Clear search and filters',detail:'Link to this feature',catalog:'Feature catalogue',
  note:'Descriptions reflect the current product information. Availability depends on the App version you obtain.',
  downloadTitle:'Downloads and release status',platforms:[['iOS','An App Store link is not available. Supported iOS versions and devices will be announced with the public release.'],['Android','A Google Play link is not available. Supported Android versions and devices will be announced with the public release.']],
  release:'Public release information',releaseBody:'There is no public store release information to list yet. The version number, system requirements, installation steps and release notes will appear here after an official release.',
  downloadFaq:[['Can I download the App now?','Store buttons remain disabled and no public installer is provided. Buttons will be enabled once official links are confirmed.'],['Why are system requirements and a version number missing?','A public release has not been confirmed. These details will be published with the release.']],
  related:'Explore next',steps:'Getting started',faq:'Frequently asked questions',availability:'Availability'
 }
} as const
const groups = [['daily','photos','videos','compare'],['passport','observations','weight','vaccine','visits','medication','supplements','summary'],['pets','reminders','backup']]
export function ProductPage({page,locale}:{page:ProductPageKey;locale:LiveLocale}) {
 const t=text[locale], c=copy[locale], info=integrationCopy[locale]
 const [query,setQuery]=useState(''),[group,setGroup]=useState(-1)
 const index=({local:0,care:1,features:2,download:3} as const)[page]
 const isLocal=page==='local', isCare=page==='care'
 const cards=isLocal?t.localCards:t.careCards
 const faqs=isLocal?t.localFaq:isCare?t.careFaq:t.downloadFaq
 const matched=contract.features.filter(f=>(group<0||groups[group].includes(f.id))&&(info.features[f.id as keyof typeof info.features]+' '+info.descriptions[f.id as keyof typeof info.descriptions]).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
 return <article className="product-page w2-section" data-product-page={page}>
  <header className="product-intro">{page==='download'&&<GuardianLogo eager sizes="112px"/>}<p className="w2-eyebrow">{page==='local'?'GUARDIAN LOCAL':page==='care'?'GUARDIAN CARE':'GUARDIAN'}</p><h1>{c.pages[page].title}</h1><p className="product-lead">{t.intro[index]}</p><p className="w2-status">{t.status[index]}</p></header>
  <nav className="product-jumps" aria-label={t.overview}>{(page==='features'?[[t.catalog,'catalog']]:page==='download'?[[t.downloadTitle,'availability'],[t.release,'release'],[t.faq,'faq']]:[[t.sections[0],'uses'],[t.steps,'steps'],[t.faq,'faq']]).map(([label,id])=><a key={id} href={'#'+id}>{label}</a>)}</nav>
  {(isLocal||isCare)&&<><section id="uses" aria-labelledby="uses-title"><h2 id="uses-title">{isLocal?t.sections[0]:t.availability}</h2><div className="product-grid">{cards.map(([title,body])=><section className="product-card" key={title}><h3>{title}</h3><p>{body}</p></section>)}</div></section><section id="steps" className="product-panel"><h2>{t.steps}</h2><ol>{(isLocal?t.localSteps:t.careSteps).map(step=><li key={step}>{step}</li>)}</ol></section></>}
  {page==='features'&&<section id="catalog" aria-labelledby="catalog-title"><h2 id="catalog-title">{t.catalog}</h2><p>{t.note}</p><div className="product-search"><label htmlFor="feature-search">{t.search}</label><input id="feature-search" type="search" placeholder={t.searchHint} value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="product-filters" role="group" aria-label={t.catalog}>{[t.all,...t.groups].map((label,i)=><button type="button" key={label} aria-pressed={group===i-1} onClick={()=>setGroup(i-1)}>{label}</button>)}</div><p role="status" aria-live="polite">{matched.length} {t.results}</p>{matched.length===0&&<div className="product-panel"><p>{t.empty}</p><button className="w2-button" onClick={()=>{setQuery('');setGroup(-1)}}>{t.reset}</button></div>}<div className="product-grid">{contract.features.map(f=><section hidden={!matched.includes(f)} className="product-card" id={'feature-'+f.id} key={f.id} data-feature={f.id}><span className="w2-status">{info.featureState}</span><h3>{info.features[f.id as keyof typeof info.features]}</h3><p>{info.descriptions[f.id as keyof typeof info.descriptions]}</p><a href={'#feature-'+f.id} onClick={()=>{setQuery('');setGroup(-1)}}>{t.detail} →</a></section>)}</div></section>}
  {page==='download'&&<><section id="availability"><h2>{t.downloadTitle}</h2><div className="product-grid product-grid--two">{t.platforms.map(([title,body])=><section className="product-card" key={title}><h3>{title}</h3><p>{body}</p></section>)}</div><DownloadButtons locale={locale}/><p>{info.storeNote}</p></section><section className="product-panel" id="release"><h2>{t.release}</h2><p>{t.releaseBody}</p></section></>}
  {page!=='features'&&<section id="faq"><h2>{t.faq}</h2>{faqs.map(([q,a])=><details className="product-faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>}
  <section className="product-related"><h2>{t.related}</h2><div className="w2-actions">{relatedLinks[page].map(route=><SiteButton key={route} route={route} locale={locale} secondary>{c.pages[route].label??c.pages[route].title}</SiteButton>)}</div>{page==='features'&&<a href={internalHref('download',locale)}>{c.pages.download.title} →</a>}</section>
 </article>
}
