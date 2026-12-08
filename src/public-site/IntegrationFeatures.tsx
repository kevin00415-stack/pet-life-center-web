import contract from './integration.json'
import { integrationCopy } from './integration-copy'
import { internalHref } from './routes'
import type { LiveLocale } from './routes'
export function IntegrationFeatures({locale, compact=false}:{locale:LiveLocale;compact?:boolean}) {
 const c=integrationCopy[locale]
 return <section className="w2-integration" aria-labelledby={compact?'home-features-title':'all-features-title'}>
  <header className="w2-section-heading"><p className="w2-eyebrow">{c.eyebrow}</p><h2 id={compact?'home-features-title':'all-features-title'}>{c.featureTitle}</h2><p>{c.featureIntro}</p></header>
  {!compact && <p className="w2-feature-note">{c.detailNote}</p>}
  <div className="w2-feature-grid">{contract.features.filter(f=>!compact||f.home).map(f=><article key={f.id} id={compact?undefined:'feature-'+f.id} data-feature={f.id}>
   <span className="w2-status">{c.featureState}</span><h3>{c.features[f.id as keyof typeof c.features]}</h3>
   <p>{c.descriptions[f.id as keyof typeof c.descriptions]}</p>
   {compact?<a href={internalHref('features',locale)+'#feature-'+f.id}>{c.featureAction} →</a>:null}
  </article>)}</div>
 </section>
}
