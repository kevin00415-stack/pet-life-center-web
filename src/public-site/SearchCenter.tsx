import { BusinessHours } from './BusinessHours'
import { getDetailGuidance } from './detail-guidance'
import { GovernmentAttribution } from './GoogleMapsAttribution'
import { governmentCategory, governmentLicense } from './search-contract'
import { useEffect, useRef, useState, useId } from 'react'
import { SearchMap, plottable, mapCopy } from './SearchMap'
import { taiwanDistricts, districtAfterCityChange } from './taiwan-districts'
import { readSearchState, writeSearchState, searchStateKey, clearLegacySearchState } from './search-state'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { FirstAidKitIcon } from '@phosphor-icons/react/dist/csr/FirstAidKit'
import { HospitalIcon } from '@phosphor-icons/react/dist/csr/Hospital'
import { HouseIcon } from '@phosphor-icons/react/dist/csr/House'
import { TreeIcon } from '@phosphor-icons/react/dist/csr/Tree'
import { ScissorsIcon } from '@phosphor-icons/react/dist/csr/Scissors'
import { HandHeartIcon } from '@phosphor-icons/react/dist/csr/HandHeart'
import { locateOnce } from './nearest-region'
import { internalHref } from './routes'
import type { LiveLocale } from './routes'
import { DISTRICT_PATTERN, normalizeDistrict, validQuery, searchParams, canonicalCategory, categories, categoryIds, visibleCategoryIds, emptyQuery, regions, parseSearchQuery, productionProvider, runSearch, safeSourceUrl, phoneUrl, navigationLinks } from './search-contract'
import type { SearchQuery, SearchProvider, SearchRecord, SearchCategory } from './search-contract'
import { searchCopy } from './search-copy'
import './search.css'
import { placesCopy, placeHref, isCurrent24hVerification } from './places-contract'
import type { PlaceRecord } from './places-contract'
const icons = [FirstAidKitIcon, HospitalIcon, HouseIcon, HandHeartIcon, HandHeartIcon, ScissorsIcon, HouseIcon, TreeIcon]
export const popularCategoryIds = ['sos','hospital','pet-boarding','home-care','rescue-shelter','grooming','pet-friendly-stay','park'] as const
export function AccommodationBreadcrumb({ category, locale, detail = false }: { category: string; locale: LiveLocale; detail?: boolean }) {
 const id = canonicalCategory(category)
 if (id !== 'pet-boarding' && id !== 'pet-friendly-stay') return null
 const label = searchCopy[locale][id]
 return <nav className="sc-breadcrumb" aria-label={locale==='zh-TW'?'麵包屑導覽':'Breadcrumb'}><a href={internalHref('home',locale)}>{locale==='zh-TW'?'首頁':'Home'}</a><span aria-hidden="true"> / </span><a href={internalHref('services',locale)}>{searchCopy[locale].allServices}</a><span aria-hidden="true"> / </span>{detail?<a href={internalHref('search',locale)+'?category='+id+'&scope=country&countryCode=TW'}>{label}</a>:<span aria-current="page">{label}</span>}</nav>
}
export function SearchForm({ locale, initial = emptyQuery, onArea, compact = false, slim = false }: { locale: LiveLocale; initial?: SearchQuery; onArea?: (area: {city:string; district:string})=>void; compact?: boolean; slim?: boolean }) {
 const c = searchCopy[locale]
 const [admin1, setAdmin1] = useState(initial.admin1)
 const [district, setDistrict] = useState(initial.district ?? '')
 useEffect(()=>{ onArea?.({city:admin1,district}) },[admin1,district,onArea])
 const [category, setCategory] = useState(canonicalCategory(initial.category))
 const validationId = useId()
 const [locState,setLocState]=useState<'idle'|'locating'|'suggest'|'unreliable'|'denied'|'unavailable'|'timeout'|'outside'>('idle')
 const [candidates,setCandidates]=useState<string[]>([])
 const locate=async()=>{ setLocState('locating'); const r=await locateOnce(typeof navigator!=='undefined'?navigator.geolocation:undefined); setCandidates(r.status==='suggest'?r.candidates:[]); setLocState(r.status) }
 const cityMissing = category === 'sos' && !admin1.trim()
 const scope = admin1 || category === 'sos' ? 'admin1' : 'country'
 const districtBad = !!district.trim() && (!DISTRICT_PATTERN.test(normalizeDistrict(district)) || !(taiwanDistricts[admin1] ?? []).includes(normalizeDistrict(district)))
 const canSubmit = governmentCategory(category) && !districtBad && validQuery({...emptyQuery, countryCode: initial.countryCode, scope, category, admin1})
 const keywordField = <label className="sc-keyword">{c.keyword} {locale==='zh-TW'?'（選填）':'(optional)'}<input type="search" name="q" maxLength={100} defaultValue={initial.q} placeholder={c.placeholder}/></label>
 const coverage = <><p className="sc-hint">{c.locationHint}</p>{scope==='country' && <p className="sc-hint">{c.countryHint}</p>}</>
 return <form className={'sc-form'+(slim?' sc-form--slim':'')} method="get" action={internalHref('search',locale)} role="search" aria-label={c.title} onSubmit={event=>{
   event.preventDefault()
   const fields = new FormData(event.currentTarget)
   const query = parseSearchQuery(new URLSearchParams(Array.from(fields, ([key,value])=>[key,String(value)])).toString())
   if (!validQuery(query) || !governmentCategory(query.category)) return
   window.location.assign(internalHref('search',locale)+'?'+searchParams(query))
  }}>
  <label>{c.category} {locale==='zh-TW'?'（必填）':'(required)'}<select name="category" required value={category} onChange={event=>setCategory(event.target.value)}><option value="" disabled>{c.allCategories}</option>{initial.category && !categoryIds.includes(initial.category as SearchCategory) && <option value={initial.category}>{c.invalid}</option>}{visibleCategoryIds.map(id=><option key={id} value={id} disabled={!governmentCategory(id)}>{id==='pet-boarding'?c.boardingShort:id==='pet-friendly-stay'?c.stayShort:c[id]}{!governmentCategory(id) && (locale==='zh-TW'?'（政府資料未接入）':' (government data unavailable)')}</option>)}</select></label>
  <input type="hidden" name="countryCode" value={initial.countryCode}/>
  {!slim && <p className="sc-hint sc-country">{locale==='zh-TW'?'搜尋範圍：台灣':'Search coverage: Taiwan'}</p>}
  <input type="hidden" name="scope" value={scope}/>
  {admin1 && <input type="hidden" name="admin1" value={admin1}/>}
  <label>{c.city} {locale==='zh-TW'?(category==='sos'?'（必填）':'（可選全台）'):(category==='sos'?'(required)':'(all Taiwan available)')}<select required={category==='sos'} aria-invalid={cityMissing} aria-describedby={cityMissing ? validationId : undefined} value={admin1} onChange={event=>{setDistrict(d=>districtAfterCityChange(admin1,event.target.value,d));setAdmin1(event.target.value)}}><option value="" disabled={category==='sos'}>{category==='sos'?c.allCities:c.countrySearch}</option>{admin1 && !regions.some(r=>r.id===admin1) && <option value={admin1}>{admin1}</option>}{regions.map(region=><option key={region.id} value={region.id}>{region.name[locale]}</option>)}</select></label>
  {admin1 && taiwanDistricts[admin1] && <label className="sc-district">{locale==='zh-TW'?'行政區（選填）':'District (optional)'}<select name="district" value={district} aria-invalid={districtBad} onChange={event=>setDistrict(event.target.value)}><option value="">{locale==='zh-TW'?'全部行政區':'All districts'}</option>{taiwanDistricts[admin1].map(name=><option key={name} value={name}>{name}</option>)}</select><small className="sc-hint sc-district-note">{locale==='zh-TW'?'依地址文字比對；地址未寫明行政區的紀錄不會出現在結果中。':'Matched against address text; records whose address does not name the district will not appear.'}</small></label>}
  <div className="sc-locate"><button type="button" className={slim ? "w2-button sc-locate-button w2-button--secondary" : "w2-button sc-locate-button"} onClick={locate} disabled={locState==='locating'}>{locState==='locating'?c.locating:slim?(locale==='zh-TW'?'定位選縣市':'Find my city'):c.useMyLocation}</button>{!slim && <p className="sc-hint">{c.locationNote}</p>}{locState!=='idle'&&locState!=='locating'&&<p className="sc-hint" role="status">{locState==='suggest'?c.locationSuggest:locState==='unreliable'?c.locationUnreliable:locState==='denied'?c.locationDenied:locState==='outside'?c.locationOutside:c.locationUnavailable}</p>}{locState==='suggest'&&<span className="sc-locate-choices">{candidates.map(id=><button type="button" className="w2-button sc-locate-choice" key={id} aria-pressed={admin1===id} onClick={()=>{ setDistrict(d=>districtAfterCityChange(admin1,id,d)); setAdmin1(id) }}>{regions.find(r=>r.id===id)?.name[locale]??id}</button>)}</span>}</div>
  {!slim && keywordField}
  <button className="w2-button sc-submit" type="submit" disabled={!canSubmit} aria-describedby={!canSubmit ? validationId : undefined}><MagnifyingGlassIcon size={20} aria-hidden="true"/>{c.submit}</button>
  {!category && <p id={validationId} className="sc-hint" role="status">{c.allCategories}</p>}
  {cityMissing && <p id={validationId} className="sc-hint" role="alert">{c.cityRequired}</p>}
  {category==='park'&&<p className="sc-hint">{locale==='zh-TW'?'公園候選依場所類型篩選；請確認現場是否允許攜帶毛孩及牽繩規定。':'Park candidates are filtered by place type. Confirm pet access and leash rules locally.'}</p>}
  {category==='pet-boarding' && <p className="sc-hint">{c.boardingHint}</p>}{category==='pet-friendly-stay' && <p className="sc-hint">{c.stayHint}</p>}{category==='home-care' && <p className="sc-hint">{c.homeCareHint}</p>}
  {slim ? <details className="sc-coverage sc-advanced" open={!!initial.q}><summary>{locale==='zh-TW'?'進階條件與資料說明':'Advanced and sources'}</summary>{keywordField}<p className="sc-hint">{c.locationNote}</p>{coverage}</details> : compact ? <details className="sc-coverage"><summary>{locale==='zh-TW'?'搜尋範圍與資料說明':'Search coverage and sources'}</summary>{coverage}</details> : coverage}
 </form>
}
export function PopularCategories({ locale }: { locale: LiveLocale }) {
 const c=searchCopy[locale]
 return (
   <section className="sc-shortcuts" aria-labelledby="sc-popular-title">
    <div className="sc-shortcuts-heading">
     <h3 id="sc-popular-title">{c.popular}</h3>
     <a href={internalHref('services',locale)}>{c.allServices}</a>
    </div>
    <nav className="sc-popular" aria-label={c.popular}>
     {popularCategoryIds.map((id,index)=>{
      const Icon=icons[index]
      const label=id==='rescue-shelter'?c.rescuePopular:id==='pet-boarding'?c.boardingShort:c[id]
      return <a key={id} href={internalHref('search',locale)+'?category='+id+'&countryCode=TW&scope='+(id==='sos'?'admin1':'country')}>
       <span><Icon size={25} weight="duotone" aria-hidden="true"/></span>
       <div className="sc-category-text">{label}{!governmentCategory(id) && <small>{locale==='zh-TW'?'政府資料未接入':'Government data unavailable'}</small>}</div>
      </a>
     })}
    </nav>
   </section>
 )
}
/** Home-page entry: V1.3 positions the home as brand + advertising; search itself lives on /search/. */
export function SearchEntry({ locale }: {locale: LiveLocale}) {
 const c=searchCopy[locale], en=locale==='en-US'
 return <section id="search-center" className="w2-section sc-entry" data-section="search" aria-labelledby="sc-title"><div className="sc-entry-card">
  <div className="sc-entry-copy">
   <p className="w2-eyebrow">PET LIFE CENTER</p>
   <h2 id="sc-title">{c.title}</h2>
   <p>{c.intro}</p>
   <a className="w2-button sc-entry-cta" href={internalHref('search',locale)}><MagnifyingGlassIcon size={22} aria-hidden="true"/>{en?'Open the Pet Search Center':'進入毛孩搜尋中心'}</a>
  </div>
  <PopularCategories locale={locale}/>
 </div></section>
}
export function SearchCenter({ locale }: {locale: LiveLocale}) {
 const c=searchCopy[locale]
 return <section id="search-center" className="w2-section sc-home" data-section="search" aria-labelledby="sc-title"><div className="sc-panel sc-directory">
  <header className="sc-directory-heading">
   <h2 id="sc-title">{c.title}</h2>
   <p>{c.intro}</p>
  </header>
  <div className="sc-directory-grid">
   <div className="sc-workbench"><SearchForm locale={locale} compact/></div>
   <PopularCategories locale={locale}/>
  </div>
  <div className="sc-directory-attribution"><GovernmentAttribution locale={locale}/></div>
 </div></section>
}
export type SearchState = { status: 'loading' | 'error' | 'ready'; records: readonly SearchRecord[] }
export function NavigationLinks({ links, locale, label }: { links: ReturnType<typeof navigationLinks>; locale: LiveLocale; label: string }) {
 const c=searchCopy[locale]
 if (!links) return null
 return <span className="sc-nav-links"><a href={links.google} target="_blank" rel="noopener noreferrer" aria-label={(links.kind==='precise'?c.navigate:c.mapSearch)+' · '+c.googleMaps+' · '+label}>{links.kind==='precise'?c.navigate:c.mapSearch} · {c.googleMaps}</a> <a href={links.apple} target="_blank" rel="noopener noreferrer" aria-label={(links.kind==='precise'?c.navigate:c.mapSearch)+' · '+c.appleMaps+' · '+label}>{links.kind==='precise'?c.navigate:c.mapSearch} · {c.appleMaps}</a></span>
}
// V1.3.5 R2: open-data attribution (agency + dataset, retrieval date, licence) that the government licence requires next to each shop.
function FriendlySource({ row, locale }: { row: SearchRecord; locale: LiveLocale }) {
 const url = safeSourceUrl(row.source.url); if (!url) return null
 return <p className="sc-source" data-friendly-source>{locale==='zh-TW'?'資料來源：':'Source: '}<a href={url} target="_blank" rel="noopener noreferrer">{row.source.name[locale]}</a>{' · '}{locale==='zh-TW'?'擷取日期 ':'retrieved '}{row.fetchedAt}{' · '}<a href={governmentLicense} target="_blank" rel="noopener noreferrer">{locale==='zh-TW'?'政府資料開放授權條款第1版':'Government Open Data License v1'}</a></p>
}
export function ResultCard({ row, locale, detail=false, query }: {row: SearchRecord; locale: LiveLocale; detail?: boolean; query?: SearchQuery}) {
 const c=searchCopy[locale], tel=phoneUrl(row.phone), links=navigationLinks(row,locale)
 if (!detail && (row.registration || row.publication)) {
  const source = safeSourceUrl(row.source.url)
  return <article className="sc-result"><h3>{row.name[locale]}</h3><dl>
   <dt>{c.phone}</dt><dd>{tel ? <a href={tel}>{row.phone}</a> : row.phone?.trim() || c.unknown}</dd>
   <dt>{c.address}</dt><dd>{row.address[locale] || c.unknown}</dd>
  </dl>{row.searchCategory==='pet-friendly-shop' && <FriendlySource row={row} locale={locale}/>}{source && <a className="sc-back" href={source} target="_blank" rel="noopener noreferrer" aria-label={c.source+' · '+row.name[locale]}>{c.source}</a>} <NavigationLinks links={links} locale={locale} label={row.name[locale]}/></article>
 }
 const showPhone = !!row.publication || !!row.registration || detail || (row.mainCategory === categories.sos.mainCategory && row.subCategory === categories.sos.subCategory)
 const notLoaded = !detail
 const pc=placesCopy[locale]
 const category=row.searchCategory ?? (row.mainCategory===categories.park.mainCategory && row.subCategory===categories.park.subCategory ? 'park' : categoryIds.find(id=>categories[id].mainCategory===row.mainCategory && categories[id].subCategory===canonicalCategory(row.subCategory)))
 return <article className="sc-result"><h3>{row.name[locale]}</h3><p>{category?c[category]:c.unknown}</p><dl>
  <dt>{c.address}</dt><dd>{row.address[locale] || c.unknown}</dd>{row.registration && <><dt>{locale==='zh-TW'?'登記／許可字號':'Registration / permit number'}</dt><dd>{row.registration.licenseNumber}</dd><dt>{locale==='zh-TW'?'登記狀態':'Registration status'}</dt><dd>{row.registration.status[locale]}</dd>{row.registration.expiresOn && <><dt>{locale==='zh-TW'?'許可有效期限':'Permit valid through'}</dt><dd>{row.registration.expiresOn}</dd></>}</>}{showPhone && <><dt>{c.phone}</dt><dd>{tel ? <a href={tel}>{row.phone}</a> : row.phone?.trim() || (row.registration ? (locale==='zh-TW'?'政府資料未提供電話':'Phone not supplied in government data') : row.placeId ? pc.phoneNotProvided : c.unknown)}</dd></>}
  {!notLoaded && <><dt className="business-hours-label">{c.hours}</dt><dd className="business-hours-value">{!row.hours?.[locale]?.trim() && <p>{row.placeId ? pc.hoursNotProvided : c.unknown}</p>}<BusinessHours value={row.hours?.[locale]} locale={locale}/></dd></>}{detail && (!row.placeId || row.services.length > 0) && <><dt>{c.services}</dt><dd>{row.services.map(s=>s[locale]).join(' · ') || c.unknown}</dd></>}
  {detail && Number.isFinite(row.distanceKm) && row.distanceKm!>=0 && <><dt>{c.distance}</dt><dd>{row.distanceKm} km</dd></>}
 </dl>{row.publication && <p>{row.publication[locale]}</p>}{category==='pet-friendly-shop' && <FriendlySource row={row} locale={locale}/>}{row.serviceUrl && safeSourceUrl(row.serviceUrl) && <p><a href={safeSourceUrl(row.serviceUrl)!} target="_blank" rel="noopener noreferrer">{locale==='zh-TW'?'業者服務公示（非政府認證）':'Provider service notice (not government certification)'}</a></p>}{(row.is24hCandidate || row.is24h) && <p>{isCurrent24hVerification((row as PlaceRecord).verification24h) ? placesCopy[locale].verified : placesCopy[locale].candidate}</p>}<div className="w2-actions">{showPhone && (tel?<a href={tel}>{c.contact}</a>:!row.placeId && <span>{c.contact} · {c.unknown}</span>)}{row.placeId && !detail && <a href={placeHref(row.placeId,locale)+'?'+(query && validQuery(query) ? searchParams(query) : 'category='+(category??'hospital'))}>{placesCopy[locale].details}</a>}{links?<NavigationLinks links={links} locale={locale} label={row.name[locale]}/>:!row.registration && <span>{c.navigate} · {c.unknown}</span>}</div>{(row.registration || row.publication) && <p>{safeSourceUrl(row.source.url) && <a href={safeSourceUrl(row.source.url)!} target="_blank" rel="noopener noreferrer">{row.source.name[locale]}</a>}{row.fetchedAt && <> · {locale==='zh-TW'?'取得時間（非來源更新時間）':'Retrieved (not source update time)'}: {row.fetchedAt}</>}{row.updatedAt && <> · {locale==='zh-TW'?'來源版本日期':'Source edition date'}: {row.updatedAt}</>}</p>}{'attribution' in row && (row as PlaceRecord).attribution.map((a,i)=><p key={i}>{safeSourceUrl(a.uri)?<a href={safeSourceUrl(a.uri)!} target="_blank" rel="noopener noreferrer">{a.provider}</a>:a.provider}</p>)}</article>
}
export function SearchResults({ state, locale, retry, query, selectedId = null, onSelect }: { state: SearchState; locale: LiveLocale; retry: ()=>void; query?: SearchQuery; selectedId?: string | null; onSelect?: (id: string, source: 'list')=>void }) {
 const c=searchCopy[locale]
 const [visibleCount,setVisibleCount]=useState(50)
 return <div className="sc-results" aria-live="polite" aria-busy={state.status==='loading'}>
  {state.status==='loading'?<p role="status">{c.loading}</p>:state.status==='error'?<div role="alert"><p>{c.error}</p><button className="w2-button" onClick={retry}>{c.retry}</button></div>:state.records.length===0?<div className="sc-empty"><MagnifyingGlassIcon size={36} aria-hidden="true"/><h2>{c.empty}</h2><p>{c.emptyBody}</p></div>:<><h2 id="sc-results" tabIndex={-1}>{state.records.length} {c.count}</h2>{state.records.slice(0,Math.max(visibleCount,selectedId?state.records.findIndex(r=>r.id===selectedId)+1:0)).map(row=><div key={row.id} id={'result-'+row.id} data-result-id={row.id} className={'sc-result-wrap'+(row.id===selectedId?' is-selected':'')} aria-current={row.id===selectedId?'true':undefined}><ResultCard row={row} locale={locale} query={query}/>{onSelect && plottable(row) && <button type="button" className="sc-show-on-map" onClick={()=>onSelect(row.id,'list')} aria-label={mapCopy[locale].showOnMap+' · '+row.name[locale]}>{mapCopy[locale].showOnMap}</button>}</div>)}{state.records.length>visibleCount && <button className="w2-button" onClick={()=>setVisibleCount(n=>n+50)}>{locale==='zh-TW'?'顯示更多':'Show more'} ({state.records.length-visibleCount})</button>}</>}
 </div>
}
export function SearchPage({ locale, search, provider = productionProvider }: {locale: LiveLocale; search: string; provider?: SearchProvider}) {
 const c=searchCopy[locale], query=parseSearchQuery(search)
 const [area,setArea]=useState({city:query.admin1,district:query.district??''})
 const changed=area.city!==query.admin1 || area.district!==(query.district??'')
 const unsupported=provider===productionProvider && !!query.category && !governmentCategory(query.category)
 const [state,setState]=useState<SearchState>({status:'loading',records:[]})
 const [attempt,setAttempt]=useState(0)
 useEffect(()=>{ clearLegacySearchState() },[])
 const stateKey=searchStateKey(search)
 const saved=stateKey?readSearchState(stateKey):null
 const [selectedId,setSelectedId]=useState<string|null>(saved?.selectedId??null)
 const [mapExpanded,setMapExpanded]=useState(false)
 const mapRef=useRef<HTMLDivElement>(null)
 const persist=(patch:{selectedId?:string|null;scrollY?:number})=>stateKey&&writeSearchState(stateKey,{selectedId:patch.selectedId!==undefined?patch.selectedId:selectedId,scrollY:patch.scrollY??window.scrollY})
 // Returning from a detail page (or full screen) keeps the search state: same URL query, selected result and scroll position.
 useEffect(()=>{ if(saved?.scrollY && state.status==='ready') window.scrollTo(0,saved.scrollY) },[state.status])
 useEffect(()=>{ let t:number; const onScroll=()=>{ window.clearTimeout(t); t=window.setTimeout(()=>persist({}),150) }; window.addEventListener('scroll',onScroll,{passive:true}); return ()=>{ window.clearTimeout(t); window.removeEventListener('scroll',onScroll) } },[selectedId,search])
 const reduce=()=>typeof window!=='undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
 const select=(id:string|null,source:'map'|'list'|'clear'='clear')=>{
  setSelectedId(id); persist({selectedId:id})
  if(!id) return
  if(source==='map' && !mapExpanded) setTimeout(()=>document.getElementById('result-'+id)?.scrollIntoView({block:'nearest',behavior:reduce()?'auto':'smooth'}),0)
  if(source==='list') mapRef.current?.scrollIntoView({block:'nearest',behavior:reduce()?'auto':'smooth'})
 }
 useEffect(()=>{
  let active=true
  if(parseSearchQuery(search).invalid || unsupported) return
  runSearch(parseSearchQuery(search),provider).then(records=>{if(active)setState({status:'ready',records})},()=>{if(active)setState({status:'error',records:[]})})
  return ()=>{active=false}
 },[search,provider,attempt,unsupported])
 const resultCount = state.status==='ready' ? state.records.length : 0
 const showListLink = resultCount > 0 && (query.category!=='sos' || !!query.admin1.trim())
 const mapSummary = !query.category
   ? <span>{locale==='zh-TW'?'選好分類後按「搜尋」，搜尋結果會列在地圖下方。':'Choose a category and tap Search. Search results appear below the map.'}</span>
   : showListLink && <a href="#sc-results">{locale==='zh-TW'?`查看 ${resultCount} 筆結果`:`View ${resultCount} ${resultCount===1?'result':'results'}`} <span aria-hidden="true">↓</span></a>
 return <section className="w2-section sc-page">{!query.invalid && <AccommodationBreadcrumb category={query.category} locale={locale}/>}
  <header className="sc-search-heading">
   <h1>{!query.invalid && query.category ? <>{c.results} · {c[query.category as SearchCategory]}</> : c.title}</h1>
   <a className="sc-back" href={internalHref('home',locale)+'#search-center'}>{locale==='zh-TW'?'回首頁熱門服務':'Home · Popular services'}</a>
  </header>
  {query.category==='sos' && !query.invalid ? <details className="sc-panel sc-refine"><summary>{locale==='zh-TW'?'調整搜尋條件':'Refine search'} · {query.admin1}</summary><SearchForm key={search} locale={locale} initial={query} onArea={setArea} slim/></details> : <div className="sc-panel sc-panel--slim"><SearchForm key={search} locale={locale} initial={query} onArea={setArea} slim/></div>}
  {!unsupported && !query.invalid && <div ref={mapRef}><SearchMap
   city={area.city} district={area.district}
   toolbarExtra={mapExpanded ? null : changed ? <span>{locale==='zh-TW'?'範圍已變更，請按搜尋更新清單。':'Search again to update the list.'}</span> : mapSummary}
   countryCode={query.countryCode} records={!changed && state.status==='ready'?state.records:[]} selectedId={selectedId} onSelect={id=>select(id,'map')} locale={locale} expanded={mapExpanded} onExpandedChange={setMapExpanded} renderSelected={row=><><h3>{row.name[locale]}</h3><p>{row.address[locale]}</p><NavigationLinks links={navigationLinks(row,locale)} locale={locale} label={row.name[locale]}/></>}/></div>}
  {provider===productionProvider && <GovernmentAttribution locale={locale} category={query.category}/>}{(query.category==='hospital'||query.category==='sos') && <p className="sc-notice">{c.emergency}</p>}
  {unsupported && <p role="status" data-government-coverage>{locale==='zh-TW'?'此分類尚無已接入且可核對有效登記的政府資料，本站不提供搜尋結果；請改選動物醫院或寵物寄宿。':'No connected government dataset verifies registration for this category. No search results are provided; choose animal hospitals or pet boarding.'}</p>}
  {query.category==='rescue-shelter' && <aside className="sc-notice"><p>{c.rescueHint}</p><p>{getDetailGuidance('rescue-shelter',locale)}</p><a href={internalHref('adoption',locale)}>{c.adoption}</a></aside>}

  {unsupported?null:query.category==='sos' && !query.admin1.trim()?null:query.invalid?<p role="alert">{c.invalid}</p>:!query.category?null:<><SearchResults state={state} locale={locale} query={query} selectedId={selectedId} onSelect={(id,source)=>select(id,source)} retry={()=>{setState({status:'loading',records:[]});setAttempt(n=>n+1)}}/></>}
  {!query.category && !query.invalid && <PopularCategories locale={locale}/>}
 </section>
}
