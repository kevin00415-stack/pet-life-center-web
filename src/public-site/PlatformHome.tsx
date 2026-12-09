import { useRef } from 'react'
import { GuardianLogo } from './GuardianLogo'
import type { LiveLocale, RouteKey } from './routes'
import { internalHref } from './routes'
import { SearchCenter } from './SearchCenter'
import { SearchUnavailable } from './SearchUnavailable'
import { HeroAds, HomepageProducts } from './HomepageAds'
import type { AdAudience, HomepageAd } from './homepage-ads'
import { AdRegionFields } from './AdRegionFields'
import { copy } from './copy'
import { publicAds } from './homepage-ads'
import petPortrait from './assets/home-pet-portrait.jpg'
import noriPreview from './assets/guardian-nori-preview.jpg'
import './home-presentation.css'

const appTestHref = 'https://kevin00415-stack.github.io/home'

function GuardianHomePreview({ locale }: { locale: LiveLocale }) {
 const en = locale === 'en-US'
 const dialog = useRef<HTMLDialogElement>(null)
 const previewLabel = en ? 'View App screenshot' : '放大 App 畫面'
 const screenshotAlt = en
  ? 'Guardian OS home screen in Traditional Chinese, showing Nori, today’s reminders, and care shortcuts'
  : 'Guardian OS 的 Nori 首頁示意，顯示毛孩合照、今日提醒、快速記錄與照護入口'
 const features = en ? [
  ['Daily care', 'Add a quick entry or set a reminder from the home screen.'],
  ['Health and vet visits', 'Keep health changes and visits together for your next appointment.'],
  ['Photo memories', 'Put a favorite photo on the home screen to see them whenever you open the App.'],
 ] : [
  ['日常記錄', '從首頁記下今天的近況，或為照護事項新增提醒。'],
  ['健康與就診', '整理健康變化和就診紀錄，回診前可彙整醫師摘要。'],
  ['照片回憶', '把最喜歡的照片放在首頁，一打開就看見牠。'],
 ]

 return (
  <section className="w2-section platform-product platform-product--preview" data-section="guardian" aria-labelledby="guardian-home-title">
   <div className="platform-product-copy">
    <div className="platform-product-brand"><span aria-hidden="true"><GuardianLogo sizes="52px"/></span><span>Guardian／守望天使</span></div>
    <h2 id="guardian-home-title">{en ? 'Here for them, every day.' : '今天也陪著牠。'}</h2>
    <p>{en ? 'Keep everyday care, health records, and favorite photos together on your device.' : '把毛孩的日常、健康和回憶，收在同一個地方。'}</p>
    <dl className="platform-product-features">
     {features.map(([title, description]) => <div key={title}><dt>{title}</dt><dd>{description}</dd></div>)}
    </dl>
    <div className="w2-actions">
     <a className="w2-button w2-button--secondary" href={internalHref('guardian', locale)}>{en ? 'Explore the product' : '了解產品'}</a>
     <a className="platform-release" href={internalHref('download', locale)}>{en ? 'App release status' : '查看 App 上架進度'}</a>
    </div>
    <p className="platform-product-note">{en ? 'Official store links are not available yet.' : '正式商店下載尚未開放。'}</p>
   </div>
   <figure className="platform-product-visual">
    <button className="platform-app-shot" type="button" aria-label={previewLabel} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
     <img src={noriPreview} alt="" width={707} height={1536} loading="lazy" decoding="async"/>
    </button>
    <figcaption>{en ? 'App home screen preview · Traditional Chinese' : 'App 首頁示意 · 點擊放大'}</figcaption>
   </figure>
   <dialog className="platform-app-dialog" ref={dialog} aria-label={en ? 'App home screen preview' : 'App 首頁示意'}>
    <form method="dialog"><button type="submit">{en ? 'Close' : '關閉'}</button></form>
    <img src={noriPreview} alt={screenshotAlt} width={707} height={1536} loading="lazy" decoding="async"/>
   </dialog>
  </section>
 )
}

export function PlatformHome({locale,searchEnabled,ads,adAudience = {country:'TW',city:''},onAdAudienceChange}:{locale:LiveLocale;searchEnabled:boolean;ads:HomepageAd[];adAudience?:AdAudience;onAdAudienceChange?:(value:AdAudience)=>void}) {
 const en=locale==='en-US'
 const activeAds=publicAds(ads,locale,Date.now(),adAudience)
 return <>
  <div className="platform-hero-carousel">
   <HeroAds ads={activeAds} english={en} brand={
    <section className="platform-hero platform-hero--portrait w2-section" data-section="hero">
     <div className="platform-hero-copy">
      <p className="w2-eyebrow">PET LIFE CENTER</p>
      <h1>{en ? 'Find everyday care for your pet' : '找醫療、住宿與毛孩生活服務'}</h1>
      <p>{en ? 'Public service search across Taiwan. No sign-in needed.' : '毛孩生活中心 · 台灣生活服務搜尋，免登入。'}</p>
      <div className="w2-actions">
       <a className="w2-button" href={searchEnabled ? '#search-center' : internalHref('search', locale)}>{en ? 'Find pet services' : '找毛孩服務'}</a>
       <a className="w2-button w2-button--secondary" href={internalHref('guardian', locale)}>{en ? 'Explore Guardian' : '了解 Guardian'}</a>
       <a className="w2-button w2-button--secondary" href={appTestHref}>{en ? 'Open App (test version)' : '開啟 App（測試版）'}</a>
      </div>
     </div>
     <div className="platform-hero-visual">
      <img src={petPortrait} alt={en ? 'A golden retriever and silver tabby snuggled together' : '金毛犬和銀灰虎斑貓靠在一起'} width={1200} height={857} fetchPriority="high" decoding="async"/>
     </div>
    </section>
   }/>
  </div>
  {onAdAudienceChange && <details className="ad-audience-picker"><summary>{en?'Ad display region':'廣告顯示地區'}{adAudience.city ? ` · ${adAudience.city}` : ''}</summary><AdRegionFields value={adAudience} onChange={onAdAudienceChange} english={en}/><p>{en?'Only changes advertising. Service search keeps its own region settings.':'僅調整廣告顯示；服務搜尋使用自己的地區條件。'}</p></details>}
  {searchEnabled?<SearchCenter locale={locale}/>:<SearchUnavailable locale={locale}/>}
  <GuardianHomePreview locale={locale}/>
  <HomepageProducts ads={activeAds} english={en}/>
  <section className="w2-section platform-planned" data-status="planned"><details><summary>{en?'In preparation · services not open':'建置中／即將推出 · 尚未開放'}</summary><p>{en?'Knowledge and broader partnership services are not open.':'知識專區與完整商家合作服務尚未開放。'}</p><nav>{(['online','knowledge','business'] as const).map(key=><a key={key} href={internalHref(key,locale)}>{copy[locale].pages[key].title} · {en?'Not open':'準備中'}</a>)}</nav></details></section>
 </>
}
export function PlatformFooter({locale}:{locale:LiveLocale}) {
 const en=locale==='en-US'
 const groups:[string,RouteKey[]][]=[[en?'Find services':'找服務',['search','services','adoption','lostPet']],[ 'Guardian',['guardian','local','care','features','guide','download']],[en?'Partnerships / support':'合作／支援',['business','support']],[en?'Legal information':'法律資訊',['privacy','terms']]]
 return <nav className="platform-footer-groups" aria-label={copy[locale].footer}>{groups.map(([title,keys])=><section key={title}><h2>{title}</h2>{keys.map(key=><a key={key} href={internalHref(key,locale)}>{key==='download'?(en?'App release status':'App 上架進度'):copy[locale].pages[key].label??copy[locale].pages[key].title}</a>)}</section>)}</nav>
}

