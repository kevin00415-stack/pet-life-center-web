# Target Canonical Route Tree

Status: proposal for Guardian HQ approval. This document does not authorize route changes or feature activation.

## Canonical ownership rules

1. One core function has one route owner and one data owner.
2. Contextual shortcuts may target an owner with a section/mode parameter; they must not fork a second page implementation.
3. A planned/research route must render a truthful unavailable gate, never an active-looking fake function.
4. Legacy aliases may redirect to canonical routes during a bounded deprecation window.
5. Unknown routes must not silently render Home; the future router should expose an explicit not-found/redirect decision.
6. Active Pet context must be explicit and consistent. A route may consume the current `activePetId`, but it must never show another Pet's data silently.

## Proposed tree

```text
HOME #/
├─ Pet Album Navigator
│  ├─ Swipe/arrows: Pet cover A → B → C; updates activePetId
│  ├─ Current Pet → #/album (current active Pet album)
│  └─ Edit current Pet → Pet Profile owner
├─ Today Status
│  ├─ Health → #/health
│  ├─ Weight → #/health-timeline?section=weight
│  ├─ Reminder → #/reminders
│  └─ Weather → #/weather
└─ Quick Care
   ├─ Emergency → #/event/record
   ├─ Health / Medical providers → #/health?section=medical-access
   ├─ Messages → #/messages
   ├─ Motion Scan → #/guardian/scanner (RESEARCH ONLY until approved)
   ├─ Add Record → #/records/new
   └─ Reminders → #/reminders

LIFE #/life
├─ Journal → #/journal
├─ Album → #/album
├─ Memories → #/journal?section=memories
├─ Daily Records → #/records/new
└─ Documents → #/documents (future; unavailable until implemented)

HEALTH #/health
├─ Overview → #/health
├─ Timeline → #/health-timeline
├─ Weight → #/health-timeline?section=weight
├─ Medication → #/reminders?kind=medication
├─ Vet / Medical Visit → #/reminders?kind=vet
├─ Vaccine → #/reminders?kind=vaccine
├─ Diagnostics/Documents → #/documents?section=diagnostics (future)
└─ Vet Summary → action owned by Health/Vet report service

REMINDERS #/reminders
├─ All → #/reminders
├─ Medication → #/reminders?kind=medication
├─ Appointment → #/reminders?kind=vet
├─ Vaccine → #/reminders?kind=vaccine
├─ Feeding → #/reminders?kind=feeding
├─ Walk → #/reminders?kind=care&subtype=walk (requires approved subtype contract)
└─ Custom → #/reminders?kind=other

GUARDIAN #/guardian
├─ Motion Scanner → #/guardian/scanner (RESEARCH ONLY)
├─ Tracking → #/guardian/tracking (PLANNED; no active control yet)
├─ Lost Alert → #/guardian/lost-alert (PLANNED; no active control yet)
└─ Emergency → #/event
   ├─ Record → #/event/record
   └─ Media evidence → #/event/media

MESSAGES #/messages
├─ Conversations → #/messages
└─ Chat → internal conversation state under the Messages owner

MORE #/more
├─ Language → #/settings/language
├─ Backup/Restore → #/settings?section=backup
├─ Account → #/settings?section=account
├─ Privacy → /website#privacy
├─ Terms → /website#terms
├─ Website → /website
└─ Settings → #/settings
```

## Current-to-target comparison

| Area | Current | Target | Gap |
|---|---|---|---|
| Home Hero | Swipe browses current Pet media | Swipe switches Pet covers and `activePetId` | Architecture correction required |
| Album | Dedicated current-Pet manager at `#/album` | Same route owner, entered by clicking current Pet | Keep owner; change Home semantics only after approval |
| Life Photos/Videos | Both open Journal list | Album owns per-Pet browsing; Journal owns narrative records | Entries need section/owner correction |
| Memories | Same `MemoriesPage` as Journal | Journal remains owner; Memories is a controlled section/label | Keep one implementation |
| Health Growth/Timeline | Two labels, same route/view without focus | Same owner with explicit section context | Add semantic focus, not a new page |
| Medication/Vet/Vaccine | Reminder-backed flows | Reminder remains scheduling/data owner; Health provides contextual shortcuts | Preserve one data owner |
| Medical | Separate unavailable `#/medical` | Medical access belongs under Health; emergency stays Guardian | Decide redirect only after UX approval |
| Reminders Calendar | Calendar is state toggle inside Reminder route; `#/calendar` alias exists | Reminder owner remains canonical | Keep internal view; deprecate alias eventually |
| Scanner | Scanner-looking route renders Guardian research gate | Same route may remain gate until scanner implementation | Do not label production-ready |
| Tracking/Lost | No routes/active controls | Reserved future routes only | No activation in consolidation |
| Messages Chat | Internal state, no chat deep link | Messages remains one route owner | Acceptable unless shareable deep links are later required |
| More shortcuts | Language/Theme/Backup mostly open generic Settings | Each shortcut targets a registered Settings section | Current mapping needs context, not duplicate pages |
| Unknown routes | Silent fallback to Home | Explicit not-found/controlled redirect | Router safety gap |

## Proposed route authority registry

| Canonical owner | Canonical route | Allowed contextual forms | Legacy/deferred forms |
|---|---|---|---|
| Home | `#/` | none | Unknown hashes must not be treated as Home |
| Life | `#/life` | none | none |
| Journal | `#/journal` | `?section=memories` | `#/memories` redirect/deprecate |
| Record creation | `#/records/new` | `?context=water|sleep` | none |
| Album | `#/album` | consumes active Pet | Life Photos/Videos should stop targeting Journal |
| Health | `#/health` | approved section parameters | `#/medical` candidate redirect after approval |
| Health Timeline | `#/health-timeline` | `?mode=new`, proposed `?section=weight` | `#/life-timeline` requires an explicit product decision |
| Reminders | `#/reminders` | `?kind=...`; internal calendar mode | `#/calendar` redirect/deprecate |
| Weather | `#/weather` | Health may embed same feature component | none |
| Guardian | `#/guardian` | future truthful gates | none |
| Events | `#/event` | `/record`, `/media` modes | none |
| Scanner | `#/guardian/scanner` | research gate until implementation | no alternate scanner page |
| Messages | `#/messages` | internal conversation state | no placeholder owner |
| More | `#/more` | none | none |
| Settings | `#/settings` | `/language`, `?section=backup|account|theme` after contract approval | generic shortcuts without focus should be corrected |
| Public Website | `/website` | `#privacy`, `#terms` | independent from App hash router |

## Non-activation guarantees

- Scanner remains `RESEARCH_ONLY`.
- Tracking and Lost Alert remain `PLANNED`.
- Medical search remains unavailable until a real provider/search contract exists.
- Realtime Translation remains `NOT CONFIGURED`.
- Documents/Diagnostics routes are reserved proposals only; no resource table or UI is authorized.
