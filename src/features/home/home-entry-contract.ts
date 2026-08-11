import type { View } from '../../components/BottomNav'

export type HomeEntryIntent =
  | 'weather-detail'
  | 'weather-current-location'
  | 'pet-profile-edit'
  | 'pet-album-add'
  | 'quick-add-photo'
  | 'quick-add-video'
  | 'quick-add-health-record'
  | 'quick-add-journal-entry'
  | 'pet-album-manage'
  | 'health-weight-timeline'
  | 'reminders-overview'
  | 'reminders-medication'
  | 'journal-water'
  | 'health-overview'
  | 'reminder-medication-create'
  | 'reminder-feeding-create'
  | 'journal-sleep'
  | 'sos-emergency-recording'
  | 'medical-provider-search'
  | 'guardian-scanner-research'
  | 'journal-create'
  | 'messages'
  | 'journal-overview'
  | 'settings-language'

export type HomeEntryContract = {
  label: string
  intent: HomeEntryIntent
  canonicalRoute: string | null
  targetView: string
  view?: View
}

export const HOME_ENTRY_CONTRACT: Record<HomeEntryIntent, HomeEntryContract> = {
  'weather-detail': { label: 'Weather', intent: 'weather-detail', canonicalRoute: '#/weather', targetView: 'WeatherContextPage', view: 'weather' },
  'weather-current-location': { label: 'Location', intent: 'weather-current-location', canonicalRoute: null, targetView: 'WeatherContextController.useCurrentLocation' },
  'pet-profile-edit': { label: 'Edit', intent: 'pet-profile-edit', canonicalRoute: null, targetView: 'PetEditor(profile)' },
  'pet-album-add': { label: '+', intent: 'pet-album-add', canonicalRoute: null, targetView: 'HomeQuickAddMenu' },
  'quick-add-photo': { label: 'Photo', intent: 'quick-add-photo', canonicalRoute: null, targetView: 'Existing album photo picker' },
  'quick-add-video': { label: 'Video', intent: 'quick-add-video', canonicalRoute: null, targetView: 'Existing album video picker' },
  'quick-add-health-record': { label: 'Health Record', intent: 'quick-add-health-record', canonicalRoute: '#/health-timeline?mode=new', targetView: 'HealthTimeline(new growth record)', view: 'health-timeline' },
  'quick-add-journal-entry': { label: 'Journal Entry', intent: 'quick-add-journal-entry', canonicalRoute: '#/records/new', targetView: 'MemoriesPage(new)', view: 'records-new' },
  'pet-album-manage': { label: 'Photo', intent: 'pet-album-manage', canonicalRoute: '#/album', targetView: 'AlbumManagerView', view: 'album' },
  'health-weight-timeline': { label: 'Latest weight', intent: 'health-weight-timeline', canonicalRoute: '#/health-timeline', targetView: 'HealthTimeline', view: 'health-timeline' },
  'reminders-overview': { label: 'Reminders', intent: 'reminders-overview', canonicalRoute: '#/reminders', targetView: 'ReminderCenterView', view: 'calendar' },
  'reminders-medication': { label: 'Medication', intent: 'reminders-medication', canonicalRoute: '#/reminders?kind=medication', targetView: 'ReminderCenterView(medication)', view: 'calendar' },
  'journal-water': { label: 'Water', intent: 'journal-water', canonicalRoute: '#/records/new?context=water', targetView: 'MemoriesPage(new:water)', view: 'records-new' },
  'health-overview': { label: 'Health', intent: 'health-overview', canonicalRoute: '#/health', targetView: 'HealthOverviewView', view: 'health' },
  'reminder-medication-create': { label: 'Medication care', intent: 'reminder-medication-create', canonicalRoute: null, targetView: 'ReminderEditor(medication)' },
  'reminder-feeding-create': { label: 'Feeding care', intent: 'reminder-feeding-create', canonicalRoute: null, targetView: 'ReminderEditor(feeding)' },
  'journal-sleep': { label: 'Sleep', intent: 'journal-sleep', canonicalRoute: '#/records/new?context=sleep', targetView: 'MemoriesPage(new:sleep)', view: 'records-new' },
  'sos-emergency-recording': { label: 'SOS', intent: 'sos-emergency-recording', canonicalRoute: '#/event/record', targetView: 'EventCenterView(record)', view: 'event' },
  'medical-provider-search': { label: 'Medical', intent: 'medical-provider-search', canonicalRoute: '#/medical', targetView: 'MedicalUnavailableView', view: 'medical' },
  'guardian-scanner-research': { label: 'Scan', intent: 'guardian-scanner-research', canonicalRoute: '#/guardian/scanner', targetView: 'GuardianOverviewView(scanner research gate)', view: 'guardian' },
  'journal-create': { label: 'Add Record', intent: 'journal-create', canonicalRoute: '#/records/new', targetView: 'MemoriesPage(new)', view: 'records-new' },
  messages: { label: 'Messages', intent: 'messages', canonicalRoute: '#/messages', targetView: 'Messages route owner', view: 'messages' },
  'journal-overview': { label: 'Memory', intent: 'journal-overview', canonicalRoute: '#/journal', targetView: 'MemoriesPage', view: 'memories' },
  'settings-language': { label: 'Languages', intent: 'settings-language', canonicalRoute: '#/settings/language', targetView: 'SettingsPage(language)', view: 'settings' },
}

export function routeForHomeIntent(intent: HomeEntryIntent) {
  return HOME_ENTRY_CONTRACT[intent].canonicalRoute
}
