import { PawPrintIcon } from '@phosphor-icons/react/dist/csr/PawPrint'
import { visibleCategoryIds } from './search-contract'
import { searchCopy } from './search-copy'
import { governmentCategory } from './search-contract'
import { internalHref } from './routes'
import type { LiveLocale } from './routes'
import './search.css'

export function ServiceDirectory({locale}:{locale:LiveLocale}) {
 const c=searchCopy[locale], enabled=import.meta.env.VITE_PUBLIC_SEARCH_ENABLED==='true'
 return <section className="service-directory" aria-label={c.allServices}>
  <h2>{c.allServices}</h2>
  <p>{locale==='zh-TW'?'各分類可搜尋政府登記或官方公示資料；來源與地區涵蓋不同，詳見結果卡。登記、公示不等於專業資格、全部營運行為合法或政府推薦。':'Search government registrations and official public notices by category. Sources and geographic coverage vary. Records do not certify professional qualifications, all legal compliance or government endorsement.'}</p>
  <nav className="sc-popular" aria-label={c.category}>
   {visibleCategoryIds.map(id=><a key={id} href={internalHref('search',locale)+'?category='+id+'&countryCode=TW&scope='+(id==='sos'?'admin1':'country')}><span><PawPrintIcon size={28} weight="duotone" aria-hidden="true"/></span><div className="sc-category-text">{c[id]}{id==='pet-boarding' && <small>{c.boardingHint}</small>}{id==='pet-friendly-stay' && <small>{c.stayHint}</small>}</div>{(!enabled || !governmentCategory(id)) && <> · {locale==='zh-TW'?'尚未開放':'Not available'}</>}</a>)}
   <a href={internalHref('adoption',locale)}><span><PawPrintIcon size={28} weight="duotone" aria-hidden="true"/></span>{c.adoption} · {locale==='zh-TW'?'資訊規劃中':'In planning'}</a>
   <a href={internalHref('lostPet',locale)}><span><PawPrintIcon size={28} weight="duotone" aria-hidden="true"/></span>{c.lostPet} · {locale==='zh-TW'?'尚未開放':'Not available'}</a>
  </nav>
 </section>
}
