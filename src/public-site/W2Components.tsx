import type { CSSProperties, ReactNode } from 'react'
import reference from './assets/guardian-w2-reference.png'
import { copy } from './copy'
import { downloads, internalHref, storeLink } from './routes'
import type { LiveLocale, RouteKey } from './routes'

// CSS windows onto the unchanged owner-supplied reference. No outside/generated images.
// UI text stays outside these windows; the physical shop sign belongs to its photograph.
const crops = {
  logo: [62, 11, 61, 53], pets: [405, 84, 424, 341],
  local: [44, 716, 258, 188], care: [345, 716, 255, 188],
  localIcon: [58, 591, 58, 57], careIcon: [356, 591, 58, 57], onlineIcon: [655, 591, 58, 57],
  heart: [128, 1095, 42, 34], people: [342, 1095, 44, 34],
  leaf: [558, 1095, 42, 34], love: [774, 1095, 42, 37],
} as const

export function ReferenceImage({ name, alt = '', className = '', eager = false }: {
  name: keyof typeof crops; alt?: string; className?: string; eager?: boolean
}) {
  const [x, y, width, height] = crops[name]
  return <span className={`w2-image w2-image--${name} ${className}`} style={{ aspectRatio: `${width} / ${height}` } as CSSProperties}>
    <img src={reference} alt={alt} width={941} height={1672} loading={eager ? 'eager' : 'lazy'} decoding="async"
      style={{ width: `${941 / width * 100}%`, left: `${-x / width * 100}%`, top: `${-y / height * 100}%` }} />
  </span>
}
export function SiteButton({ route, locale, children, secondary = false }: {
  route: RouteKey; locale: LiveLocale; children: ReactNode; secondary?: boolean
}) {
  return <a className={`w2-button${secondary ? ' w2-button--secondary' : ''}`} href={internalHref(route, locale)}>{children}</a>
}
export function DownloadButtons({ locale }: { locale: LiveLocale }) {
  const c = copy[locale]
  return <div className="w2-download-buttons">{(Object.keys(downloads) as (keyof typeof downloads)[]).map(platform => {
    const props = storeLink(platform)
    return props ? <a className="w2-button" key={platform} {...props}>{c[platform]}</a>
      : <button className="w2-button" key={platform} disabled>{c[platform]} · {c.coming}</button>
  })}</div>
}
export function SectionHeading({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  return <header className="w2-section-heading"><p className="w2-eyebrow">{eyebrow}</p><h2>{title}</h2><p>{body}</p></header>
}
