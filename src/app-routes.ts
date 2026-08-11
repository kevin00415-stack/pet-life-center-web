import type { View } from './components/BottomNav'
import type { ReminderKind } from './domain'

export type JournalContext = 'water' | 'sleep'
export type AppRouteContext = {
  reminderKind?: ReminderKind
  journalContext?: JournalContext
  settingsSection?: 'language'
  guardianGate?: 'scanner'
  eventMode?: 'record' | 'media'
  healthMode?: 'new'
}

export type ResolvedAppRoute = {
  view: View
  context: AppRouteContext
  requestedHash: string
  canonicalHash: string
  isAlias: boolean
}

const canonicalRoutes: Record<string, View> = {
  '#/': 'care',
  '#/life': 'life',
  '#/journal': 'memories',
  '#/album': 'album',
  '#/reminders': 'calendar',
  '#/records/new': 'records-new',
  '#/weather': 'weather',
  '#/life-timeline': 'life-timeline',
  '#/health': 'health',
  '#/health-timeline': 'health-timeline',
  '#/guardian': 'guardian',
  '#/guardian/scanner': 'guardian',
  '#/event/record': 'event',
  '#/event/media': 'event',
  '#/medical': 'medical',
  '#/messages': 'messages',
  '#/more': 'more',
  '#/settings': 'settings',
  '#/settings/language': 'settings',
}

export const APP_ROUTE_ALIASES: Record<string, string> = {
  '#/calendar': '#/reminders',
  '#/memories': '#/journal',
  '#/event': '#/event/record',
}

const canonicalForView: Record<View, string> = {
  care: '#/',
  life: '#/life',
  memories: '#/journal',
  album: '#/album',
  calendar: '#/reminders',
  'records-new': '#/records/new',
  weather: '#/weather',
  'life-timeline': '#/life-timeline',
  health: '#/health',
  'health-timeline': '#/health-timeline',
  guardian: '#/guardian',
  event: '#/event/record',
  medical: '#/medical',
  messages: '#/messages',
  more: '#/more',
  settings: '#/settings',
}

function normalizeHash(hash: string) {
  if (!hash || hash === '#') return '#/'
  return hash.startsWith('#/') ? hash : '#/'
}

export function resolveAppHash(hash: string): ResolvedAppRoute {
  const requestedHash = normalizeHash(hash)
  const queryIndex = requestedHash.indexOf('?')
  const requestedPath = queryIndex >= 0 ? requestedHash.slice(0, queryIndex) : requestedHash
  const query = queryIndex >= 0 ? requestedHash.slice(queryIndex + 1) : ''
  const canonicalPath = APP_ROUTE_ALIASES[requestedPath] ?? requestedPath
  const view = canonicalRoutes[canonicalPath] ?? 'care'
  const params = new URLSearchParams(query)
  const context: AppRouteContext = {}

  if (canonicalPath === '#/reminders' && params.get('kind') === 'medication') context.reminderKind = 'medication'
  if (canonicalPath === '#/records/new' && (params.get('context') === 'water' || params.get('context') === 'sleep')) {
    context.journalContext = params.get('context') as JournalContext
  }
  if (canonicalPath === '#/settings/language') context.settingsSection = 'language'
  if (canonicalPath === '#/guardian/scanner') context.guardianGate = 'scanner'
  if (canonicalPath === '#/event/record') context.eventMode = 'record'
  if (canonicalPath === '#/event/media') context.eventMode = 'media'
  if (canonicalPath === '#/health-timeline' && params.get('mode') === 'new') context.healthMode = 'new'

  const canonicalHash = query ? `${canonicalPath}?${query}` : canonicalPath
  return { view, context, requestedHash, canonicalHash, isAlias: canonicalPath !== requestedPath }
}

export function hashForView(view: View) {
  return canonicalForView[view]
}
