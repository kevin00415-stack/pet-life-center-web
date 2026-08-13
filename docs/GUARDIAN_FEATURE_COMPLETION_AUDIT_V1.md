# Guardian Feature Completion Audit v1

Audit date: 2026-08-13
Branch: `codex/guardian-messages-realtime-translation-v1`
Audited HEAD: `583ecf0b0422433366d71863f4bca54246c48857`
Mode: static repository audit only; no production code, route, UI, data, dependency, commit, push, or merge change.

## Audit limits and scoring

The repository requested by this audit does not contain `docs/PROJECT_BRIEF.md`, `docs/PRD.md`, `docs/MVP_SCOPE.md`, or `docs/task-breakdown.md`. Findings therefore use the executable route contract, current source, tests, and preserved Guardian reports in this worktree. Historical test reports are evidence, not a fresh rerun.

Status meanings are intentionally strict:

- `PRODUCTION_READY`: current code, complete user flow, release evidence, and remaining external gates support production use.
- `FUNCTIONAL`: user-operable core flow exists, but polish, device, provider, security, legal, or release gates remain.
- `PARTIAL`: a bounded portion works; the complete product intent does not.
- `ENGINE_ONLY`: service/model exists without a complete current route and user flow.
- `RESEARCH_ONLY`: research gate or experimental source only.
- `PLANNED`: approved concept or visible truthful gate, without implementation.
- `LEGACY`: retained source intentionally excluded from current runtime navigation.
- `DUPLICATE`: second entry/page ownership competes with a canonical owner.
- `BROKEN`: entry/route cannot reach the intended current capability.

`Completion %` is an audit estimate of the full stated capability, not code volume. It combines implementation, functional reachability, polish, and production readiness. A component or route alone does not earn completion.

## Complete feature inventory

| Feature | Folder | Entry | Route | View | Storage | Backend | Test | Status | Completion % |
|---|---|---|---|---|---|---|---|---|---:|
| Today / Home dashboard | `src/features/home` | Bottom nav Today | `#/` | `CareHomeView` | Reads pet/reminder/memory/growth/media IndexedDB | None required | Home unit + Today/route Playwright | FUNCTIONAL | 85% |
| Pet profiles | `src/features/pets` | Hero Edit; first-pet onboarding | Modal, no canonical route | `PetEditor` | IndexedDB `pets` | Pet Core exists remotely but App profile is local | PetEditor unit | FUNCTIONAL | 78% |
| Active Pet selection | `src/hooks`, Home | Hero pet dots | No route | `CareHomeView` state | In-memory only; resets to first stored Pet on reload | None | Home tests cover rendering; no dedicated persistence contract | PARTIAL | 58% |
| Hero Pet Album Navigator | `src/features/home`, `album` | Hero image/arrows/swipe | `#/` | `HeroAlbumCarousel` | IndexedDB `pets`, `media`, `memories` | None | Album unit + Playwright | BROKEN | 45% |
| Per-Pet Album manager | `src/features/album` | Hero Photo; Life photos/videos indirectly | `#/album` | `AlbumManagerView` | IndexedDB `media`, `pets`, `memories` | None | Album unit + Playwright | FUNCTIONAL | 82% |
| Photo/video add | `src/features/album`, Home | Hero `+`; Album Add | Local sheet / `#/album` | File pickers + manager | IndexedDB `media`; memory blobs | None | Album Playwright | FUNCTIONAL | 78% |
| Life hub | `src/components` | Bottom nav Life | `#/life` | `LifeOverviewView` | None | None | IA unit + global visual gates | FUNCTIONAL | 78% |
| Life Journal / Daily records | `src/features/journal` | Life Journal; Home Add Record | `#/journal`, `#/records/new` | `MemoriesPage` list/new modes | IndexedDB `memories` | None | Journal unit + route/data-trust Playwright | FUNCTIONAL | 84% |
| Water / Sleep record contexts | `src/features/journal` | Today status/care cards | `#/records/new?context=water|sleep` | `MemoriesPage(new)` | IndexedDB `memories` | None | Route contract Playwright | FUNCTIONAL | 80% |
| Memories | `src/features/journal` | Home Memory; Life Journal | `#/journal` | `MemoriesPage` | IndexedDB `memories` | None | Journal unit + visual gates | FUNCTIONAL | 80% |
| Unified / Life Timeline | `src/services`, `features/health` | Life Timeline | `#/life-timeline` | `HealthTimeline` | Aggregates IndexedDB + abnormal/visual localStorage | None | Timeline/data-trust tests | FUNCTIONAL | 76% |
| Documents / Passport | No dedicated feature owner | Reminder `care` kind only | None | No document/passport page | No dedicated store | Pet permission catalog only; resource table deferred | No user-flow test | PLANNED | 12% |
| Health hub | `src/components` | Bottom nav Health; Home Health | `#/health` | `HealthOverviewView` | Reads current local datasets | None | IA + visual tests | FUNCTIONAL | 78% |
| Health Timeline | `src/features/health` | Health Timeline; Life Timeline | `#/health-timeline`, `#/life-timeline` | Same `HealthTimeline` | IndexedDB + localStorage aggregation | None | HealthTimeline unit + Playwright | FUNCTIONAL | 82% |
| Growth / Weight | `src/features/health` | Latest Weight; Growth card | `#/health-timeline`; new mode query | `HealthTimeline` + `GrowthTracker` | IndexedDB `growth` | None | Growth + HealthTimeline tests | FUNCTIONAL | 82% |
| Medication | `src/features/reminders`, domain | Today cards; Reminder filter/editor | `#/reminders?kind=medication` or local editor | `ReminderCenterView`, `ReminderEditor` | IndexedDB `reminders`, `voices` | Native/local notification adapter | Reminder/domain/notification tests | FUNCTIONAL | 86% |
| Feeding / care reminders | `src/features/reminders` | Today Care; Reminder filters | `#/reminders` or local editor | Reminder Center/Editor | IndexedDB `reminders`, `voices` | Native/local notification adapter | Reminder/domain/notification tests | FUNCTIONAL | 84% |
| Vet / Medical Visit record | `src/features/vet`, reminders | Health Vet; Reminder kind Vet | Local editor/panel under Health/Reminders | `ReminderEditor`, `VetVisitPanel` | IndexedDB `reminders` | None | Reminder + vet-report tests | FUNCTIONAL | 76% |
| Vaccine reminder | `src/features/reminders` | Reminder kind filter/editor | `#/reminders` | Reminder Center/Editor | IndexedDB `reminders` | Notification adapter | Reminder tests | FUNCTIONAL | 76% |
| Vet Summary PDF | `src/features/vet` | Health / Settings export | No route; action | Print-window report | Derived only; no dedicated store | Browser print/share surface | vet-report unit | FUNCTIONAL | 72% |
| Diagnostics / medical documents | No implemented feature | Target IA only | None | None | None | Resource migration explicitly deferred | Deferred RLS cases | PLANNED | 5% |
| Reminders hub | `src/features/reminders` | Home, Life Calendar, bottom secondary | `#/reminders`; alias `#/calendar` | `ReminderCenterView` | IndexedDB `reminders`, `voices` | Local/native notifications | Unit + create/reload Playwright | FUNCTIONAL | 88% |
| Calendar presentation | `src/features/calendar` | Toggle inside Reminder Center | Same `#/reminders`, state only | `CareCalendar` | Reads reminders | None | Route/visual coverage, no dedicated unit file | FUNCTIONAL | 70% |
| Emergency / Abnormal Event | `src/features/events` | Home SOS; Guardian Event | `#/event`, `#/event/record` | `EventCenterView(record)` | Per-Pet localStorage + media IndexedDB | None | Event unit + route Playwright | FUNCTIONAL | 79% |
| Emergency media evidence | `src/features/events` | Guardian Emergency Recording | `#/event/media` | `EventCenterView(media)` | localStorage references + media IndexedDB | None | Event unit + route Playwright | FUNCTIONAL | 76% |
| Medical provider / 24H search | `src/features/medical` | Home Medical | `#/medical` | `MedicalUnavailableView` | None | No provider/search adapter | Route gate test | PLANNED | 15% |
| Weather / Environment | `src/features/weather` | Home weather/location; Health embedded card | `#/weather` plus embedded Health card | `WeatherContextPage`, `WeatherContextCard` | Immutable journal snapshot only | Production provider deliberately unavailable | Weather unit + route/visual tests | PARTIAL | 62% |
| Guardian hub | `src/components` | Bottom nav Guardian | `#/guardian` | `GuardianOverviewView` | None | None | IA + visual tests | FUNCTIONAL | 68% |
| Motion Scanner | No `src/features/scanner` implementation | Home Scan; Guardian disabled gate | `#/guardian/scanner` | Guardian gate, not scanner page | None | No estimator/adapter/runtime in this worktree | Gate tests only | RESEARCH_ONLY | 12% |
| Tracking | No feature folder | No active control; planned language only | None | No tracking page | None | No BLE/GNSS/location adapter | Release exclusion test only | PLANNED | 3% |
| Lost Alert | No feature folder | Guardian planned gate | No canonical route | Disabled article | None | None | IA gate test | PLANNED | 5% |
| Messages conversations/chat | `src/features/messages` | Home Messages | `#/messages` | `ConversationListView`, `ChatRoomView` | IndexedDB `guardian-messages-local-v1` | Supabase Auth, durable DB, Private Broadcast | Unit, Playwright, opt-in live test/report | FUNCTIONAL | 86% |
| Messages attachments | `src/features/messages` | Chat composer | Inside `#/messages` | Message media UI | Local IndexedDB blobs; remote references | Private bucket authorization verified; product upload gate deferred | Repository/transport tests | PARTIAL | 62% |
| Realtime user-content translation | `src/platform/translation` | DEV-only fixture preview | No production route/control | `MessagesTranslationPreview` fixture | Provider-neutral cache model | Provider `NOT CONFIGURED` | Boundary unit + preview Playwright | ENGINE_ONLY | 22% |
| Guardian Account Auth | `src/features/auth` | Messages gate | Inside `#/messages` | `GuardianAuthGate` | Supabase-managed session only | Supabase Email/Password | Auth focused unit + Playwright | FUNCTIONAL | 75% |
| More hub | `src/components` | Bottom nav More | `#/more` | `MoreOverviewView` | None | Website link only | IA + visual tests | FUNCTIONAL | 78% |
| Settings / Language / Theme | `src/SettingsPage.tsx`, `i18n`, `theme` | More cards; Home Languages | `#/settings`, `#/settings/language` | `SettingsPage` | localStorage locale/theme/acceptance | None | i18n/theme/release + visual tests | FUNCTIONAL | 86% |
| Backup / Restore v7 | `src/device-store.ts`, Messages storage | More → Settings | `#/settings` | `SettingsPage` | Exports/restores six App stores, abnormal events, Messages | None | Extensive device-store + Messages backup tests/report | FUNCTIONAL | 88% |
| Privacy / Terms | `src/public-site`, legal docs | More links | `/website#privacy`, `/website#terms` | `PublicWebsite` sections | None | Static | Website unit + i18n visual evidence | PARTIAL | 68% |
| Public Website | `src/public-site` | More Website | `/website` | `PublicWebsite` | Locale preference | Static hosting path | Website unit + release tests | FUNCTIONAL | 78% |
| Seven-locale product language | `src/i18n` | Global UI and settings | Cross-route | Canon + seven dictionaries | localStorage locale | None | Canon/i18n/browser matrix reports | FUNCTIONAL | 90% |
| Pet Core authorization | `supabase/migrations`, docs | No consumer route | Backend only | None | Supabase Postgres | Applied Pet-centric core + grant hardening | Core RLS matrix reports | ENGINE_ONLY | 68% |
| Multi-Organization | Supabase migrations/docs | No workspace UI | None | None | Supabase organizations/memberships/grants | Core authorization only; resource tables/workspaces deferred | Core RLS matrix | ENGINE_ONLY | 45% |
| Community | `src/community` | None in current App | Unrecognized `#/community...` hashes fall back Home | `CommunityHome` source retained | localStorage posts | None | Community service/component tests | LEGACY | 35% |
| Senior Care | `src/components/SeniorCareView.tsx` | None | None | Retained component | Per-Pet localStorage | None | Component tests | LEGACY | 35% |
| Relaxation | `src/RelaxPage.tsx` | None | None | Retained page | Bundled media state | None | Media test | LEGACY | 28% |
| Visual Comparison | `src/components/VisualComparisonView.tsx` | None | None | Retained component | Per-Pet localStorage + media | None | Component/service tests | LEGACY | 38% |
| Voice reminder recording | Reminder editor / notifications | Reminder create/edit | Inside `#/reminders` | Recorder/editor controls | IndexedDB `voices` | Native notification boundary | Unit/release tests; real-device checklist pending | PARTIAL | 65% |
| Video call / Live Care | No current feature owner | None | None | None | None | None | None | PLANNED | 0% |

## Critical architecture finding: Home Pet Album

**ARCHITECTURE CORRECTION REQUIRED.**

Current behavior:

1. `CareHomeView` builds `albumMedia` for only the current `pet`.
2. `HeroAlbumCarousel` swipes/arrows through that Pet's cover, library media, and Journal media.
3. Pet switching is a separate dot control calling `setActivePet(item.id)`.
4. Clicking Hero media opens fullscreen preview; the separate Photo control opens `#/album`.

Required behavior:

1. Hero swipe/arrows must move Pet A cover → Pet B cover → Pet C cover.
2. Each move must update `activePetId`.
3. Health, reminders, timeline, and status must recompute for that active Pet.
4. Clicking the selected Pet must open that Pet's Album, where photo/video browsing occurs.

The current implementation is therefore a functional per-Pet media carousel, but it is not the required Pet Album Navigator. No change is made in this audit.

## Completion reality score

These four dimensions are separate. `Production Ready` is not the average of the first three; unresolved real-device, provider, legal, deployment, and safety gates cap it.

| Product / capability | Implemented | Functional | Polished | Production Ready | Evidence-based note |
|---|---:|---:|---:|---:|---|
| Consumer Guardian APP | 86% | 76% | 67% | 52% | Core local-first flows are broad; Hero contract, physical-device, legal/provider and release gates remain. |
| Full Guardian OS | 49% | 35% | 24% | 12% | Professional workspaces, resource-level remote data, Scanner, Tracking and Live capabilities are not complete. |
| Seven-locale | 100% | 95% | 80% | 68% | Canon/tests exist; native review remains pending for specified locales and legal copy. |
| Health | 86% | 77% | 66% | 52% | Local records/timeline/weight/vet summary work; diagnostics/documents and remote resource model are absent. |
| Reminders | 96% | 90% | 82% | 66% | Strong local flow; physical notification/voice/device validation remains. |
| Album | 91% | 81% | 66% | 45% | Per-Pet album works; Home navigator semantics are wrong. |
| Messages | 92% | 86% | 72% | 56% | Auth/realtime/offline are evidenced; attachment production and physical-device gates remain. |
| Realtime Translation | 38% | 12% | 5% | 0% | Architecture/cache/preview only; provider truthfully `NOT CONFIGURED`. |
| Pet Core | 78% | 70% | 55% | 45% | Applied core ACL is evidenced; consumer resource integration is intentionally deferred. |
| Multi-Organization | 62% | 45% | 25% | 15% | Core authorization schema only; no organization workspace or resource lifecycle. |
| Motion Scanner | 18% | 5% | 5% | 0% | Only a research gate and terminology exist in this worktree. |
| Tracking | 5% | 0% | 0% | 0% | Planned only; no feature folder or hardware adapters. |
| Lost Alert | 8% | 0% | 0% | 0% | Planned truthful gate only. |
| Voice / Video / Live | 25% | 15% | 10% | 0% | Reminder voice is partial; video call and Live Care do not exist. |
| Website | 90% | 84% | 74% | 55% | Seven-language static surface exists; public deployment/domain/legal readiness is not proven by this audit. |
| Backup / Restore | 96% | 91% | 82% | 68% | v7 coverage includes Messages; physical-device and future remote resource coverage remain gates. |

## Highest risks

1. Hero swipe semantics conflict with the HQ Pet-centric navigation contract.
2. Unknown hashes silently resolve to Home, hiding broken/stale deep links instead of exposing an explicit not-found result.
3. Life Photos/Videos and Journal share one page without clear in-page destination; users may perceive duplicate or misleading entries.
4. Health Growth and Health Timeline are separate labels that render the same view with no section focus.
5. More Language/Theme/Backup all open Settings, but only the Home language shortcut has a route context; More shortcuts do not focus their intended section.
6. Medical is a planned unavailable gate while Vet Visit is functional; terminology and route ownership can be mistaken for one capability.
7. `#/guardian/scanner` looks like a feature route but renders only the Guardian research gate.
8. Community's internal hashes are not registered by the App router and currently fall back to Home.
9. Current `activePet` is not persisted; refresh selects the first Pet unless state happens to remain mounted.
10. Several historical readiness documents contain broader claims than current live gates; this audit uses current code and explicit preserved evidence instead.
