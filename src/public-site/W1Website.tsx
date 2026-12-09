import { WebsiteGuide } from './WebsiteGuide'
import { LostPetPage } from './LostPetPage'
import { GuardianAI } from './GuardianAI'
import { useEffect, useState } from 'react'
import { useHomepageAds } from './HomepageAds'
import type { AdAudience } from './homepage-ads'
import { accommodationMetadata, updateUrlMetadata } from './site-url'
import { GlobeIcon } from '@phosphor-icons/react/dist/csr/Globe'
import { ListIcon } from '@phosphor-icons/react/dist/csr/List'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { copy } from './copy'
import { internalHref, navigation, resolveRoute, searchEntryLocale } from './routes'
import type { LiveLocale, RouteKey } from './routes'
import { w2Copy } from './w2-copy'
import { SiteButton } from './W2Components'
import { GuardianLogo } from './GuardianLogo'
import { AdoptionPage } from './AdoptionPage'
import { ExtendedPage } from './ExtendedPages'
import { ProductPage } from './ProductPages'
import './w2-tokens.css'
import './w2.css'
import './mobile-program.css'
import { GuardianHome } from './GuardianHome'
import { PlatformHome, PlatformFooter } from './PlatformHome'
import { SearchUnavailable } from './SearchUnavailable'
import { SearchPage } from './SearchCenter'
import { PlaceDetails } from './PlaceDetails'
import { parsePlaceRoute, placeHref, placesCopy } from './places-contract'

// Keep the W1 entry and route contract; W2 changes only website presentation.
export default function W1Website({ pathname = typeof window === 'undefined' ? '/' : window.location.pathname }: { pathname?: string }) {
  const publicSearchEnabled = import.meta.env.VITE_PUBLIC_SEARCH_ENABLED === 'true'
  const place = parsePlaceRoute(pathname)
  const resolved = resolveRoute(pathname)
  const { key } = resolved
  const search = pathname.includes('?') ? '?' + pathname.split('?')[1].split('#')[0] : typeof window === 'undefined' ? '' : window.location.search
  const locale = place?.locale ?? (key === 'search' ? searchEntryLocale(pathname, search, resolved.locale) : resolved.locale)
  const languageHref = (target: LiveLocale) => place ? placeHref(place.id,target)+search : internalHref(key ?? 'home', target) + (key === 'search' || key === 'lostPet' ? search : '')
  const [adAudience, setAdAudience] = useState<AdAudience>({ country: 'TW', city: '' })
  const ads = useHomepageAds(locale, adAudience)
  const c = copy[locale]
  const w = w2Copy[locale]
  const [menuOpen, setMenuOpen] = useState(false)
  const page = place ? { title: placesCopy[locale].title, body: '' } : key ? c.pages[key] : { title: c.notFound, body: c.missing }
  const accommodation = place || key === 'search' ? accommodationMetadata(search, locale, !!place) : null
  useEffect(() => {
    document.documentElement.lang = locale
    document.title = `${key === 'home' ? (locale === 'zh-TW' ? '找毛孩服務' : 'Find pet services') : accommodation?.title ?? page.title} | ${w.brand}`
  }, [locale, key, page.title, w.title, w.brand, accommodation?.title])
  useEffect(() => {
    updateUrlMetadata(document, pathname.split(/[?#]/)[0] + search)
    if (!accommodation) return
    const description = document.head.querySelector<HTMLMetaElement>('meta[name="description"]')
    const previous = description?.content
    const meta = description ?? document.createElement('meta')
    meta.name = 'description'; meta.content = accommodation.description
    if (!description) document.head.append(meta)
    return () => { if (description) description.content = previous ?? ''; else meta.remove() }
  }, [pathname, search, accommodation?.description])
  const alternate: LiveLocale = locale === 'zh-TW' ? 'en-US' : 'zh-TW'
  const link = (route: RouteKey) => <a key={route} href={internalHref(route, locale)} aria-current={key === route ? 'page' : undefined}>{c.pages[route].label ?? c.pages[route].title}</a>
  const brand = <><GuardianLogo brand/><span>{w.brand}{locale === 'zh-TW' && <small>Pet Life Center</small>}<em>{w.tagline}</em></span></>
  return <div className="w2-site">
    <a className="w2-skip" href="#main">{c.skip}</a>
    <header className="w2-header">
      <a className="w2-brand" href={internalHref('home', locale)}>{brand}</a>
      <nav id="website-navigation" className={`w2-nav${menuOpen ? ' is-open' : ''}`} aria-label={c.nav} onKeyDown={event => { if (event.key === 'Escape') { setMenuOpen(false); document.getElementById('website-menu-toggle')?.focus() } }}>{navigation.map(link)}<a className="w2-language w2-language--mobile" href={languageHref(alternate)} lang={alternate}><GlobeIcon size={18} aria-hidden="true"/><span>{c.language}</span></a></nav>
      <a className="w2-language" href={languageHref(alternate)} lang={alternate}><GlobeIcon size={18} aria-hidden="true"/><span>{c.language}</span></a>
      <SiteButton route="search" locale={locale}>{locale === 'zh-TW' ? '找毛孩服務' : 'Find pet services'}</SiteButton>
      <button id="website-menu-toggle" className="w2-menu-toggle" aria-label={`${c.nav} / English / 繁體中文`} aria-expanded={menuOpen} aria-controls="website-navigation" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <XIcon size={22}/> : <ListIcon size={22}/>}<span>{w.menu}</span></button>
    </header>
    <main id="main" tabIndex={-1}>
      {!publicSearchEnabled && (place || key === 'search') ? <SearchUnavailable locale={locale} title={place ? placesCopy[locale].title : (locale === 'zh-TW' ? '搜尋結果' : 'Search results')}/> : place ? <PlaceDetails key={locale+place.id+search} id={place.id} locale={locale} search={search}/> : key === 'home' ? <PlatformHome locale={locale} searchEnabled={publicSearchEnabled} ads={ads} adAudience={adAudience} onAdAudienceChange={setAdAudience}/> : key === 'guide' ? <WebsiteGuide locale={locale}/> : key === 'lostPet' ? <LostPetPage locale={locale}/> : key === 'ai' ? <GuardianAI key={locale} locale={locale}/> : key === 'guardian' ? <GuardianHome locale={locale}/> : key === 'adoption' ? <AdoptionPage locale={locale}/> : key === 'search' ? <SearchPage key={locale + search} locale={locale} search={search}/> : (key === 'local' || key === 'care' || key === 'features' || key === 'download') ? <ProductPage key={key + locale} page={key} locale={locale}/> : (key === 'online' || key === 'services' || key === 'knowledge' || key === 'business' || key === 'support' || key === 'privacy' || key === 'terms') ? <ExtendedPage page={key} locale={locale}/> : <section className="w2-page w2-section"><p className="w2-eyebrow">GUARDIAN CARE</p><h1>{page.title}</h1>{'status' in page && page.status && <p className="w2-status">{page.status}</p>}<p className="w2-lead">{page.body}</p><div className="w2-actions"><SiteButton route="home" locale={locale}>{c.home}</SiteButton></div></section>}
    </main>
    <footer className="w2-footer"><div className="w2-footer-top"><a className="w2-brand" href={internalHref('home', locale)}>{brand}</a><PlatformFooter locale={locale}/><p className="w2-footer-message">{w.closing}</p></div><div className="w2-footer-bottom"><p>{w.brand} · {w.footerNote}</p><a href={languageHref(alternate)} lang={alternate}><GlobeIcon size={17} aria-hidden="true"/>{c.language}</a></div></footer>
  </div>
}

