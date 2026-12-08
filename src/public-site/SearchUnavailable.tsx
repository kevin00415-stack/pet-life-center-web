import type { LiveLocale } from './routes'

// The public UI gate is independent of the server-side Places gate.
export function SearchUnavailable({ locale, title }: { locale: LiveLocale; title?: string }) {
  return <section className="w2-section sc-home" data-section="search" data-public-search-enabled="false">
    <div className="sc-panel"><h2>{title ?? (locale === 'zh-TW' ? '搜尋服務' : 'Search services')}</h2>
      <p role="status">{locale === 'zh-TW' ? '搜尋服務尚未開放。' : 'Search is not available yet.'}</p>
    </div>
  </section>
}
