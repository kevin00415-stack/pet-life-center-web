import integration from './integration.json'
export const routes = {
  ai: '/guardian/ai', home: '/', guardian: '/guardian', local: '/guardian-local', care: '/guardian-care', guide: '/guide',
  features: '/features', download: '/download', online: '/online', services: '/services',
  business: '/business', lostPet: '/lost-pet', knowledge: '/knowledge', support: '/support',
  privacy: '/privacy', terms: '/terms', search: '/search', adoption: '/adoption',
} as const
export type RouteKey = keyof typeof routes
export type LiveLocale = 'zh-TW' | 'en-US'
// Reserved languages are schema only: do not advertise untranslated pages as localized.
export const localeSchema = {
  'zh-TW': { enabled: true }, 'en-US': { enabled: true }, 'ja-JP': { enabled: false },
  'ko-KR': { enabled: false }, 'de-DE': { enabled: false }, 'fr-FR': { enabled: false },
  'es-ES': { enabled: false },
} as const
export const liveLocales: readonly LiveLocale[] = ['zh-TW', 'en-US']
// Guardian Life reuses the category-neutral Search Center route.
export const lifeSearchPath = routes.search
export function searchEntryLocale(pathname: string, search: string, fallback: LiveLocale): LiveLocale {
  if (liveLocales.some(locale => pathname.split(/[?#]/)[0].startsWith('/'+locale+'/'))) return fallback
  const params = new URLSearchParams(search)
  const locale = params.get('locale')
  return params.getAll('locale').length === 1 && liveLocales.includes(locale as LiveLocale) ? locale as LiveLocale : fallback
}
export const navigation: readonly RouteKey[] = ['home', 'search', 'services', 'guardian', 'support']
export const footer: readonly RouteKey[] = Object.keys(routes).filter(key => key !== 'search') as RouteKey[]
export const homeCtas: readonly RouteKey[] = ['local', 'care', 'guide']
export const relatedLinks: Record<RouteKey, readonly RouteKey[]> = {
  ai: ['guardian', 'privacy', 'terms'],
  guardian: ['local', 'care', 'features', 'download'],
  adoption: ['services', 'support'],
  search: ['services', 'lostPet', 'home'], home: homeCtas, local: ['download', 'guide', 'features', 'care'], care: ['local', 'guide', 'online'],
  guide: ['local', 'download', 'support'], features: ['local', 'care', 'online'],
  download: ['local', 'guide', 'support'], online: ['local', 'care', 'support'],
  services: ['business', 'support'], business: ['services', 'support'],
  lostPet: ['support'], knowledge: ['guide', 'support'], support: ['guide', 'privacy', 'terms'],
  privacy: ['terms', 'support'], terms: ['privacy', 'support'],
}
export const downloads: Readonly<Record<'ios' | 'android', string | null>> = integration.stores
export const internalHref = (key: RouteKey, locale: LiveLocale) =>
  locale === 'zh-TW' ? routes[key] : `/${locale}${routes[key] === '/' ? '' : routes[key]}`
export function resolveRoute(pathname: string): { key: RouteKey | null; locale: LiveLocale } {
  let path = pathname.split(/[?#]/)[0].replace(/\/+$/, '') || '/'
  let locale: LiveLocale = 'zh-TW'
  for (const candidate of liveLocales) {
    if (path === `/${candidate}` || path.startsWith(`/${candidate}/`)) {
      locale = candidate
      path = path.slice(candidate.length + 1) || '/'
      break
    }
  }
  if (path === '/website') path = routes.home
  const key = (Object.keys(routes) as RouteKey[]).find(key => routes[key] === path) ?? null
  return { key, locale }
}
export function storeLink(platform: keyof typeof downloads, value: string | null = downloads[platform]) {
  if (!value) return null
  try {
    const url = new URL(value)
    const host = platform === 'ios' ? 'apps.apple.com' : 'play.google.com'
    if (url.protocol !== 'https:' || url.hostname !== host || url.username || url.password || url.port) return null
    if (platform === 'ios' ? !/\/id\d+$/.test(url.pathname) : url.pathname !== '/store/apps/details' || !url.searchParams.get('id')) return null
    return { href: url.href, target: '_blank', rel: 'noopener noreferrer' } as const
  } catch { return null }
}
