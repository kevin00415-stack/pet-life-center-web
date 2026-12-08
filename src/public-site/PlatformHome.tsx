import { GuardianLogo } from './GuardianLogo'
import type { LiveLocale, RouteKey } from './routes'
import { internalHref } from './routes'
import { SearchCenter } from './SearchCenter'
import { SearchUnavailable } from './SearchUnavailable'
import { HeroAds, HomepageProducts } from './HomepageAds'
import type { AdAudience, HomepageAd } from './homepage-ads'
import { AdRegionFields } from './AdRegionFields'
import { copy } from './copy'
import { ReferenceImage } from './W2Components'
import { publicAds } from './homepage-ads'
export function PlatformHome({locale,searchEnabled,ads,adAudience = {country:'TW',city:''},onAdAudienceChange}:{locale:LiveLocale;searchEnabled:boolean;ads:HomepageAd[];adAudience?:AdAudience;onAdAudienceChange?:(value:AdAudience)=>void}) {
 const en=locale==='en-US'
 const activeAds=publicAds(ads,locale,Date.now(),adAudience)
 return <>
  <div className="platform-hero-carousel"><HeroAds ads={activeAds} english={en} brand={<section className="platform-hero w2-section" data-section="hero"><div className="platform-hero-copy"><p className="w2-eyebrow">PET LIFE CENTER</p><h1>{en?'Find everyday care for your pet':'找醫療、住宿與毛孩生活服務'}</h1><p>{en?'Public service search across Taiwan. No sign-in needed.':'毛孩生活中心 · 台灣生活服務搜尋，免登入。'}</p><div className="w2-actions"><a className="w2-button" href={searchEnabled?'#search-center':internalHref('search',locale)}>{en?'Find pet services':'找毛孩服務'}</a><a className="w2-button w2-button--secondary" href={internalHref('guardian',locale)}>{en?'Explore Guardian':'了解 Guardian'}</a><a className="w2-button w2-button--secondary" href="https://kevin00415-stack.github.io/home">{en?'Open App (test version)':'開啟 App（測試版）'}</a></div></div><div className="platform-hero-visual"><ReferenceImage name="pets" alt={en?'Pets together · Pet Life Center':'毛孩相伴 · 毛孩生活中心'} eager/></div></section>}/></div>
  {onAdAudienceChange && <details className="ad-audience-picker"><summary>{en?'Ad display region':'廣告顯示地區'}{adAudience.city ? ` · ${adAudience.city}` : ''}</summary><AdRegionFields value={adAudience} onChange={onAdAudienceChange} english={en}/><p>{en?'Only changes advertising. Service search keeps its own region settings.':'僅調整廣告顯示；服務搜尋使用自己的地區條件。'}</p></details>}
  {searchEnabled?<SearchCenter locale={locale}/>:<SearchUnavailable locale={locale}/>}
  <section className="w2-section platform-product" data-section="guardian"><GuardianLogo sizes="128px"/><p className="w2-eyebrow">{en?'A PET LIFE CENTER PRODUCT':'毛孩生活中心旗下產品'}</p><h2>Guardian／守望天使</h2><p>{en?'Explore device-based pet records and the personal care workspace. Official store links are not available yet.':'了解毛孩本機生活紀錄與個人照護工作台。正式商店下載尚未開放。'}</p><div className="w2-actions"><a className="w2-button w2-button--secondary" href={internalHref('guardian',locale)}>{en?'Explore the product':'了解產品'}</a><a className="platform-release" href={internalHref('download',locale)}>{en?'App release status':'查看 App 上架進度'}</a></div></section>
  <HomepageProducts ads={activeAds} english={en}/>
  <section className="w2-section platform-planned" data-status="planned"><details><summary>{en?'In preparation · services not open':'建置中／即將推出 · 尚未開放'}</summary><p>{en?'Knowledge and broader partnership services are not open.':'知識專區與完整商家合作服務尚未開放。'}</p><nav>{(['online','knowledge','business'] as const).map(key=><a key={key} href={internalHref(key,locale)}>{copy[locale].pages[key].title} · {en?'Not open':'準備中'}</a>)}</nav></details></section>
 </>
}
export function PlatformFooter({locale}:{locale:LiveLocale}) {
 const en=locale==='en-US'
 const groups:[string,RouteKey[]][]=[[en?'Find services':'找服務',['search','services','adoption','lostPet']],[ 'Guardian',['guardian','local','care','features','guide','download']],[en?'Partnerships / support':'合作／支援',['business','support']],[en?'Legal information':'法律資訊',['privacy','terms']]]
 return <nav className="platform-footer-groups" aria-label={copy[locale].footer}>{groups.map(([title,keys])=><section key={title}><h2>{title}</h2>{keys.map(key=><a key={key} href={internalHref(key,locale)}>{key==='download'?(en?'App release status':'App 上架進度'):copy[locale].pages[key].label??copy[locale].pages[key].title}</a>)}</section>)}</nav>
}

