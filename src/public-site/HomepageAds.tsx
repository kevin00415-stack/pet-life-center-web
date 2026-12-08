import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { adImageUrl, defaultAds, httpUrl, parseAd, publicAds, youtubeId } from './homepage-ads'
import type { AdAudience, HomepageAd } from './homepage-ads'
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft'
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight'
import './homepage-ads.css'

// Respect the OS/browser reduced-motion setting instead of a fixed smooth/auto choice.
function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export function useHomepageAds(locale: string, audience: AdAudience = { country: 'TW', city: '' }) {
  const [ads, setAds] = useState<HomepageAd[]>([])
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const controller = new AbortController()
    let generation = 0
    setAds([])
    const refresh = () => {
      const current = ++generation
      const params = new URLSearchParams({ locale, country: audience.country, city: audience.city })
      return fetch(`/api/homepage-ads?${params}`, { signal: controller.signal, cache: 'no-store' })
        .then(r => { if (!r.ok) throw Error(); return r.json() }).then(data => { if (!controller.signal.aborted && current === generation) setAds(data.ads.map(parseAd)) })
        .catch(() => { if (!controller.signal.aborted && current === generation) setAds([]) })
    }
    void refresh()
    const interval = setInterval(() => { setNow(Date.now()); void refresh() }, 30000)
    return () => { controller.abort(); clearInterval(interval) }
  }, [locale, audience.country, audience.city])
  return publicAds(ads, locale, now, audience)
}
export function AdCard({ ad, english = false, previewMode, previewImages }: { ad: HomepageAd; english?: boolean; previewMode?: 'desktop' | 'mobile'; previewImages?: { desktop?: string; mobile?: string } }) {
  const [playing, setPlaying] = useState(false)
  const id = youtubeId(ad.youtubeUrl)
  useEffect(() => setPlaying(false), [id])
  const desktopImage = previewMode ? previewImages?.desktop || ad.imageUrl : ad.imageUrl
  const mobileImage = previewMode ? previewImages?.mobile || ad.mobileImageUrl || desktopImage : ad.mobileImageUrl
  const image = previewMode === 'mobile' ? mobileImage : desktopImage
  const hasImage = previewMode ? !!previewImages?.[previewMode] || adImageUrl(image) || (previewMode === 'mobile' && !!previewImages?.desktop) : adImageUrl(ad.imageUrl)
  return <article className={`ad-card ad-card--${ad.adType}${previewMode ? ` ad-card--preview-${previewMode}` : ''}`}>
    {hasImage ? <picture>{!previewMode && adImageUrl(ad.mobileImageUrl) && <source media="(max-width: 600px)" srcSet={ad.mobileImageUrl}/>}<img src={image} alt={ad.title} loading="lazy" referrerPolicy="no-referrer"/></picture> : <div className="ad-image-placeholder">{english ? 'Banner coming soon' : 'Banner 素材待提供'}</div>}
    <div className="ad-copy"><span className="ad-disclosure">{ad.sponsoredLabel}</span><h2>{ad.title || (english ? 'Featured selection' : '精選好物')}</h2>{ad.subtitle && <p>{ad.subtitle}</p>}
      {httpUrl(ad.targetUrl) && ad.ctaLabel && <a className="ad-button" href={ad.targetUrl} target="_blank" rel="noopener noreferrer sponsored">{ad.ctaLabel}</a>}
      {id && <div className="ad-video">{playing ? <iframe title={`${ad.title} YouTube`} src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=0`} loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/> : <button onClick={() => setPlaying(true)}>{english ? 'Load YouTube video' : '載入 YouTube 影片'}<small>{english ? 'Connects to YouTube after clicking' : '點擊後連線至 YouTube，不自動播放'}</small></button>}</div>}
    </div>
  </article>
}
export function HeroAds({ brand, ads, english = false }: { brand: ReactNode; ads: HomepageAd[]; english?: boolean }) {
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const banners = ads.filter(ad => ad.adType === 'banner')
  const slideCount = banners.length
  const slotOrder = banners.map(ad => ad.id).join(',')
  const goTo = (i: number) => track.current?.scrollTo({ left: Math.max(0, Math.min(slideCount - 1, i)) * track.current.clientWidth, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  useEffect(() => { setIndex(0); track.current?.scrollTo({ left: 0, behavior: 'instant' }) }, [slotOrder])
  useEffect(() => {
    const element = track.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => { element.scrollTo({ left: 0, behavior: 'instant' }); setIndex(0) })
    observer.observe(element)
    return () => observer.disconnect()
  }, [slideCount])
  return <div className="homepage-hero-ads" aria-label={english ? 'Home banners' : '首頁橫幅'}>
    <div data-slot="brand">{brand}</div>
    {banners.length > 0 && <section className="homepage-banner-ads w2-section" data-section="homepage-ads" aria-labelledby="homepage-banner-title">
      <header className="homepage-banner-heading"><h2 id="homepage-banner-title">{english ? 'Homepage advertisements' : '首頁廣告'}</h2><p>{english ? 'Partner offers and product promotions' : '合作推薦・商家活動與商品推廣'}</p></header>
      <div className="ads-viewport">
        <div ref={track} id="homepage-hero-ads-track" className="ads-track" role="region" aria-roledescription={english ? 'carousel' : '輪播'} tabIndex={slideCount > 1 ? 0 : undefined} aria-label={english ? 'Homepage advertisement carousel' : '首頁廣告輪播'} onKeyDown={event => { if (event.target === event.currentTarget && ['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) { event.preventDefault(); goTo(event.key === 'Home' ? 0 : event.key === 'End' ? slideCount - 1 : index + (event.key === 'ArrowRight' ? 1 : -1)) } }} onScroll={e => setIndex(Math.min(slideCount - 1, Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth))))}>
          {banners.map(ad => <div className="ads-slide" data-slot={ad.id} key={ad.id}><AdCard ad={ad} english={english}/></div>)}
        </div>
      </div>
      {slideCount > 1 && <div className="homepage-banner-controls">
        <button type="button" className="ads-nav ads-nav--prev" aria-label={english ? 'Previous advertisement' : '上一則廣告'} aria-controls="homepage-hero-ads-track" disabled={index === 0} onClick={() => goTo(index - 1)}><CaretLeftIcon size={22} weight="bold" aria-hidden="true"/></button>
        <nav className="ads-dots" aria-label={english ? 'Choose an advertisement' : '切換首頁廣告'}>{banners.map((ad, i) => <button key={ad.id} type="button" aria-label={ad.label || ad.title} aria-current={i === index ? 'true' : undefined} aria-controls="homepage-hero-ads-track" onClick={() => goTo(i)}><span/></button>)}</nav>
        <button type="button" className="ads-nav ads-nav--next" aria-label={english ? 'Next advertisement' : '下一則廣告'} aria-controls="homepage-hero-ads-track" disabled={index === slideCount - 1} onClick={() => goTo(index + 1)}><CaretRightIcon size={22} weight="bold" aria-hidden="true"/></button>
      </div>}
    </section>}
  </div>
}
export function HomepageProducts({ ads, english = false }: { ads: HomepageAd[]; english?: boolean }) {
  const products = ads.filter(ad => ad.adType === 'product')
  if (!products.length) return null
  const withVideo = products.some(ad => !!youtubeId(ad.youtubeUrl))
  return <section className="homepage-products w2-section" data-section="homepage-products"><header><p className="w2-eyebrow">PET LIFE CENTER PICKS</p><h2>{withVideo ? (english ? 'Pet picks + YouTube' : '毛孩好物＋YouTube') : (english ? 'Pet picks' : '毛孩好物')}</h2><p>{withVideo ? (english ? 'Product information and videos, in one place.' : '商品資訊與影片，一起慢慢了解。') : (english ? 'Explore product information.' : '了解商品資訊。')}</p></header>
    {products.map(ad => <AdCard key={ad.id} ad={ad} english={english}/>)}
  </section>
}
export const ownerDefaults = () => defaultAds.map(ad => ({ ...ad }))
