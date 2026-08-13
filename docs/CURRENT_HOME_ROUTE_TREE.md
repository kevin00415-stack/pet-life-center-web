# Current Home Route Tree

Audit basis: `583ecf0b0422433366d71863f4bca54246c48857`
Source owners: `CareHomeView.tsx`, `home-entry-contract.ts`, `app-routes.ts`, `App.tsx`, `BottomNav.tsx`.

## Actual runtime tree

```text
HOME #/ → CareHomeView
├─ Empty state
│  └─ Create first Pet → PetEditor(new), local modal
├─ Hero (current active Pet only)
│  ├─ Hero media click → fullscreen media preview, no route
│  ├─ Hero left/right/swipe → previous/next media of the same Pet
│  ├─ Pet dots → setActivePet(petId)
│  ├─ Weather pill → #/weather → WeatherContextPage
│  ├─ Current location → Weather controller action, stays #/
│  ├─ Edit → PetEditor(current Pet), local modal
│  ├─ + → Home Quick Add sheet
│  │  ├─ Photo → file picker → Pet album media
│  │  ├─ Video → file picker → Pet album media
│  │  ├─ Health → #/health-timeline?mode=new
│  │  └─ Journal → #/records/new
│  └─ Photo → #/album → AlbumManagerView(current Pet)
├─ Today's Health Summary
│  ├─ Latest Weight → #/health-timeline
│  ├─ Reminders → #/reminders
│  ├─ Medication → #/reminders?kind=medication
│  ├─ Water → #/records/new?context=water
│  └─ Health → #/health
├─ Today's Care
│  ├─ View all → #/reminders
│  ├─ Medication → ReminderEditor(medication), local modal
│  ├─ Feeding → ReminderEditor(feeding), local modal
│  ├─ Water → #/records/new?context=water
│  └─ Sleep → #/records/new?context=sleep
├─ Quick Care
│  ├─ 24H SOS → #/event/record
│  ├─ Medical → #/medical (unavailable/planned page)
│  ├─ Scan → #/guardian/scanner (Guardian research gate only)
│  ├─ Add Record → #/records/new
│  ├─ Reminders → #/reminders
│  ├─ Messages → #/messages
│  ├─ Memory → #/journal
│  └─ 7 Languages → #/settings/language
└─ Bottom navigation
   ├─ Today → #/
   ├─ Life → #/life
   ├─ Health → #/health
   ├─ Guardian → #/guardian
   └─ More → #/more
```

## Every Home clickable entry

| Surface | Visible label | Intent | Actual route/state | Actual view/action | Feature owner |
|---|---|---|---|---|---|
| Empty Home | Create first Pet | Create profile | Local modal | `PetEditor(new)` | Pets |
| Hero media | Pet media / accessible media label | Preview current item | No route | `HeroAlbumCarousel` fullscreen dialog | Album |
| Hero arrow/swipe | Previous/next media | Browse media | No route | Changes media index for current Pet | Album |
| Hero pet dots | Pet name via aria-label | Switch Pet | No route | `setActivePet(pet.id)` | Home/Pets |
| Hero | Weather capsule | Weather details | `#/weather` | `WeatherContextPage` | Weather |
| Hero | Current location label | Use device location | stays `#/` | `WeatherContextController.useCurrentLocation` | Weather |
| Hero | Edit | Edit current Pet | Local modal | `PetEditor(profile)` | Pets |
| Hero | `+` | Open quick add | Local sheet | `HomeQuickAddMenu` | Home |
| Quick add | Photo | Add album photo | File picker | `addPetAlbumFiles` | Album |
| Quick add | Video | Add album video | File picker | `addPetAlbumFiles` | Album |
| Quick add | Health Record | Add growth/health record | `#/health-timeline?mode=new` | `HealthTimeline` with growth editor | Health |
| Quick add | Journal Entry | Add Journal record | `#/records/new` | `MemoriesPage(new)` | Journal |
| Hero | Photo | Manage current Pet album | `#/album` | `AlbumManagerView` | Album |
| Health Summary | Latest Weight | Review weight history | `#/health-timeline` | `HealthTimeline` | Health |
| Health Summary | Reminders | Review reminders | `#/reminders` | `ReminderCenterView` | Reminders |
| Health Summary | Medication | Filter medication reminders | `#/reminders?kind=medication` | `ReminderCenterView(medication)` | Reminders |
| Health Summary | Water | Record water | `#/records/new?context=water` | `MemoriesPage(new:water)` | Journal |
| Health Summary | Health | Health overview | `#/health` | `HealthOverviewView` | Health |
| Today's Care header | View all | Review reminders | `#/reminders` | `ReminderCenterView` | Reminders |
| Today's Care | Medication | Create/edit medication reminder | Local modal | `ReminderEditor(medication)` | Reminders |
| Today's Care | Feeding | Create/edit feeding reminder | Local modal | `ReminderEditor(feeding)` | Reminders |
| Today's Care | Water | Record water | `#/records/new?context=water` | `MemoriesPage(new:water)` | Journal |
| Today's Care | Sleep | Record sleep | `#/records/new?context=sleep` | `MemoriesPage(new:sleep)` | Journal |
| Quick Care | 24H SOS | Emergency recording | `#/event/record` | `EventCenterView(record)` | Events |
| Quick Care | Medical | Medical provider/search intent | `#/medical` | `MedicalUnavailableView` | Medical planned gate |
| Quick Care | Scan | Motion Scanner intent | `#/guardian/scanner` | `GuardianOverviewView(scanner gate)` | Guardian/Scanner research |
| Quick Care | Add Record | Create Journal record | `#/records/new` | `MemoriesPage(new)` | Journal |
| Quick Care | Reminders | Reminder overview | `#/reminders` | `ReminderCenterView` | Reminders |
| Quick Care | Messages | Conversations | `#/messages` | Auth gate or `MessagesView` | Messages |
| Quick Care | Memory | Journal/memories list | `#/journal` | `MemoriesPage(list)` | Journal |
| Quick Care | 7 Languages | Language settings | `#/settings/language` | `SettingsPage(language)` | Settings/i18n |
| Bottom nav | Today | Home | `#/` | `CareHomeView` | Home |
| Bottom nav | Life | Life hub | `#/life` | `LifeOverviewView` | Life |
| Bottom nav | Health | Health hub | `#/health` | `HealthOverviewView` | Health |
| Bottom nav | Guardian | Guardian hub | `#/guardian` | `GuardianOverviewView` | Guardian |
| Bottom nav | More | More hub | `#/more` | `MoreOverviewView` | More |

## Current secondary route tree

| Hub | Entry | Route/state | Destination |
|---|---|---|---|
| Life | Journal | `#/journal` | `MemoriesPage` |
| Life | Photos | `#/journal` | `MemoriesPage` |
| Life | Videos | `#/journal` | `MemoriesPage` |
| Life | Calendar | `#/reminders` | `ReminderCenterView` |
| Life | Timeline | `#/life-timeline` | `HealthTimeline` |
| Health | Growth | `#/health-timeline` | `HealthTimeline` |
| Health | Health Timeline | `#/health-timeline` | `HealthTimeline` |
| Health | Vet Visit | Local `ReminderEditor(vet)` | Reminder-backed Vet flow |
| Health | Vet PDF | Action | Print-window Vet summary |
| Health | Weather | No route; scroll | Embedded `WeatherContextCard` |
| Guardian | Event Center | `#/event/record` | `EventCenterView(record)` |
| Guardian | Emergency Recording | `#/event/media` | `EventCenterView(media)` |
| Guardian | Scanner | Disabled research article | No scanner view |
| Guardian | Lost Alert | Disabled planned article | No lost-alert view |
| More | Settings | `#/settings` | `SettingsPage` |
| More | Language | `#/settings` | `SettingsPage` without language focus |
| More | Theme | `#/settings` | `SettingsPage` without theme focus |
| More | Backup/Restore | `#/settings` | `SettingsPage` without backup focus |
| More | Website | `/website` | `PublicWebsite` |
| More | Privacy | `/website#privacy` | Public Website section |
| More | Terms | `/website#terms` | Public Website section |

## Router behavior relevant to the audit

- Registered aliases: `#/calendar → #/reminders`, `#/memories → #/journal`.
- Query parameters select context inside an existing owner; they do not create separate page ownership.
- `#/event`, `#/event/record`, and `#/event/media` render one `EventCenterView` with mode/focus differences.
- `#/life-timeline` and `#/health-timeline` render one `HealthTimeline` with different back destinations.
- Any unrecognized hash resolves silently to Home (`care`) while leaving the requested hash visible. This is a broken-destination risk.

## Home Pet Album verdict

`ARCHITECTURE CORRECTION REQUIRED`

The current Hero is a same-Pet media carousel. HQ requires a Pet-cover navigator whose swipe changes `activePetId`. The existing pet dots do switch active Pet and downstream computed Home status follows that state, but swipe/arrows do not. Clicking the media opens fullscreen rather than opening the current Pet's Album. No correction is performed in this audit.
