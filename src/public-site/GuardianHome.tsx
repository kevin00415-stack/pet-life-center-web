import { GuardianLogo } from './GuardianLogo'
import { HeroAds, HomepageProducts, useHomepageAds } from './HomepageAds'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { HeartIcon } from '@phosphor-icons/react/dist/csr/Heart'
import { UsersIcon } from '@phosphor-icons/react/dist/csr/Users'
import { LeafIcon } from '@phosphor-icons/react/dist/csr/Leaf'
import { HandHeartIcon } from '@phosphor-icons/react/dist/csr/HandHeart'
import { copy } from './copy'
import { homeCtas, internalHref } from './routes'
import type { LiveLocale } from './routes'
import { w2Copy } from './w2-copy'
import { integrationCopy } from './integration-copy'
import { IntegrationFeatures } from './IntegrationFeatures'
import { DownloadButtons, ReferenceImage, SectionHeading, SiteButton } from './W2Components'
import { SearchUnavailable } from './SearchUnavailable'
import { SearchCenter } from './SearchCenter'
import guardianPoster from './assets/guardian-os-poster.webp'
export function GuardianHome({locale}:{locale:LiveLocale}) {
 const ads=useHomepageAds(locale), c=copy[locale], w=w2Copy[locale], p0=integrationCopy[locale]
 const publicSearchEnabled=import.meta.env.VITE_PUBLIC_SEARCH_ENABLED==='true'
 return <><h1 className="w2-section guardian-page-title">{c.pages.guardian.title}</h1>
        <HeroAds ads={ads} english={locale === 'en-US'} brand={<section className="w2-hero" data-section="hero" aria-labelledby="hero-title">
          <div className="w2-hero-copy"><p className="w2-eyebrow">{p0.eyebrow}</p><h2 id="hero-title">{w.title}</h2><p className="w2-subtitle">{w.subtitle}</p><p className="w2-lead">{w.intro}</p>
            <div className="w2-actions"><SiteButton route="download" locale={locale}>{w.download}<ArrowRightIcon size={19} aria-hidden="true"/></SiteButton><SiteButton route="services" locale={locale} secondary>{w.explore}</SiteButton></div>
            <nav className="w2-hero-links" aria-label={c.pages.features.title}>{homeCtas.map((route, index) => <a key={route} href={internalHref(route, locale)}><ReferenceImage name={(['heart', 'people', 'love'] as const)[index]}/><span>{c.pages[route].title}</span></a>)}</nav>
          </div>
          <div className="w2-hero-visual">
            <figure className="w2-guardian-poster">
              <a href={guardianPoster} target="_blank" rel="noopener noreferrer" aria-label={locale === 'zh-TW' ? '開啟原尺寸 Guardian OS 宣傳圖（另開分頁）' : 'Open the full-size Guardian OS poster (opens in a new tab)'}>
                <img src={guardianPoster} width={1086} height={1448} fetchPriority="high" decoding="async"
                  alt={locale === 'zh-TW' ? 'Guardian OS 功能宣傳圖，中央是 Nori 的 App 首頁，兩側是健康、提醒和就診等照護功能' : 'Guardian OS poster in Traditional Chinese showing Nori’s home screen and pet care features'}/>
              </a>
              <figcaption>{locale === 'zh-TW' ? 'App 功能示意。多毛孩資料目前儲存在裝置上。' : 'App illustration. Multiple pet profiles are currently stored on your device.'}</figcaption>
            </figure>
          </div>
        </section>}/>
        {publicSearchEnabled ? <SearchCenter locale={locale}/> : <SearchUnavailable locale={locale}/>}
        <HomepageProducts ads={ads} english={locale === 'en-US'}/>
        <section className="w2-section" data-section="services">
          <SectionHeading eyebrow={p0.servicesEyebrow} title={w.services} body={w.servicesIntro}/>
          <div className="w2-service-grid">{(['local', 'care', 'online'] as const).map((route, index) => <article className={`w2-service-card w2-service-card--${route}`} key={route} data-status="available">
            <header><ReferenceImage name={(['localIcon', 'careIcon', 'onlineIcon'] as const)[index]}/><h3>{route === 'online' ? (locale === 'zh-TW' ? 'AI 健康整理助手' : 'AI health organizer') : w.serviceNames[index]}{(locale === 'zh-TW' || route === 'online') && <small>{(['Guardian Local', 'Guardian Care', 'Smart Pet Platform'] as const)[index]}</small>}</h3></header>
            <p>{route === 'care' ? p0.careScope : route === 'online' ? (locale === 'zh-TW' ? '整理健康觀察、照護與用藥紀錄，準備要問獸醫的問題。不提供診斷或處方。' : 'Organize observations, care and medication records for your veterinarian. No diagnosis or prescriptions.') : w.serviceDescriptions[index]}</p><span className="w2-status">{route === 'online' ? (locale === 'zh-TW' ? 'V1 · 服務設定狀態以頁面回覆為準' : 'V1 · Availability confirmed on submission') : p0[route]}</span>
            {route !== 'online' ? <ReferenceImage name={route} alt={route === 'local' ? w.localAlt : w.careAlt}/>
              : <div className="w2-future"><ReferenceImage name="onlineIcon"/><strong>{locale === 'zh-TW' ? '輸入 → 結構化整理' : 'Input → structured summary'}</strong><span>{locale === 'zh-TW' ? '摘要、時間線與獸醫問題清單' : 'Summary, timeline and questions for your vet'}</span></div>}
            <SiteButton route={route === 'online' ? 'ai' : route} locale={locale} secondary={route === 'online'}>{route === 'online' ? (locale === 'zh-TW' ? '開始整理' : 'Start organizing') : c.pages[route].title}<ArrowRightIcon size={18} aria-hidden="true"/></SiteButton>
          </article>)}</div>
        </section>
        <div data-section="features"><div className="w2-section"><IntegrationFeatures locale={locale} compact/></div>
        <section className="w2-section w2-why" data-section="why">
          <SectionHeading eyebrow={p0.whyEyebrow} title={w.why} body={w.whyIntro}/>
          <div className="w2-values">{w.values.map((value, index) => <article className="w2-value-card" key={value.title}><span className="w2-soft-icon" aria-hidden="true">{[HeartIcon, UsersIcon, LeafIcon, HandHeartIcon].map((Icon, i) => i === index ? <Icon key={i} size={36} weight="duotone"/> : null)}</span><h3>{value.title}</h3><p>{value.body}</p></article>)}</div>
        </section>
        </div>
        <section className="w2-section" data-section="community"><SectionHeading eyebrow={p0.servicesEyebrow} title={p0.communityTitle} body={p0.communityIntro}/><div className="w2-community-grid">{(['lostPet','knowledge','business'] as const).map(route=><article key={route} data-status={route==='business'?'planned':'available'}><span className="w2-status">{route==='business'?p0.planned:locale==='zh-TW'?'網站入口・依頁面服務狀態':'Website entry · see service status'}</span><h3>{c.pages[route].title}</h3><p>{c.pages[route].body}</p><SiteButton route={route} locale={locale} secondary>{c.pages[route].title}<ArrowRightIcon size={18} aria-hidden="true"/></SiteButton></article>)}</div></section>
        <section className="w2-download w2-section" data-section="download" aria-labelledby="download-title"><div><p className="w2-eyebrow">{p0.downloadEyebrow}</p><h2 id="download-title">{w.downloadTitle}</h2><p className="w2-lead">{w.downloadBody}</p><DownloadButtons locale={locale}/><p className="w2-download-note">{p0.storeNote}</p></div><div className="w2-download-art"><GuardianLogo/><p>{w.closing}</p></div></section>
      </>
}
