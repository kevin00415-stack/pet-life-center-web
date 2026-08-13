# Route Consolidation Plan v1

Status: audit proposal only. No item below is authorization to modify production code, route, UI, storage, backend, or tests.

## Decision vocabulary

- `KEEP` — retain current canonical owner and route.
- `MERGE` — consolidate overlapping semantics into one owner without deleting data.
- `MOVE_INSIDE_FEATURE` — keep a contextual entry, but route it into a controlled section/mode of the owner.
- `REDIRECT` — preserve legacy input while navigating to a canonical route.
- `DEPRECATE` — stop presenting an obsolete route/entry after compatibility and preservation gates.
- `REBUILD` — current implementation does not satisfy the target architecture; replace semantics after approval.

## Consolidation matrix

| Entry / capability | Decision | Current route | Proposed canonical route/owner | Affected files if approved | Data-loss risk | Test impact | Backup impact |
|---|---|---|---|---|---|---|---|
| Home Hero swipe/arrows | REBUILD | `#/`, media index | `#/`, Pet index updates `activePetId` | `CareHomeView.tsx`, `HeroAlbumCarousel.tsx` or a renamed/reused navigator, Home/album tests | HIGH if media/Pet identity is coupled incorrectly | Rewrite Hero Playwright for 3 Pets and downstream state | None if storage untouched; regression required |
| Hero media preview | MOVE_INSIDE_FEATURE | fullscreen on Home | Click selected Pet → `#/album`; media preview stays inside Album | Home/Album components/tests | LOW | Home route + Album preview tests | None |
| Pet dots | KEEP initially | local state | Same active Pet owner; may become secondary indicator | Home/usePets/tests | MEDIUM due active Pet context | Multi-Pet state tests | None |
| Active Pet reload behavior | REBUILD | in-memory, defaults first Pet | Explicit safe persisted/current-Pet contract | `usePets.ts`, potential settings/store contract | MEDIUM cross-Pet privacy/display risk | Reload and missing-Pet tests | If persisted in backup, format decision required; otherwise none |
| Hero Photo | KEEP | `#/album` | `#/album` | None expected | LOW | Existing route test | Existing media coverage unchanged |
| Life Journal | KEEP | `#/journal` | `#/journal` | None | LOW | Existing tests | None |
| Life Photos | REDIRECT | `#/journal` | `#/album` | `InformationArchitectureViews.tsx`, tests | LOW | IA + route/visual updates | None |
| Life Videos | REDIRECT | `#/journal` | `#/album` (filtered section only if approved) | IA/Album/tests | LOW | Add Album filtering test if introduced | None |
| Home Memory | MOVE_INSIDE_FEATURE | `#/journal` | Journal owner, optional `?section=memories` | Home contract/router/Journal/tests | LOW | Route contract | None |
| Daily records | KEEP | `#/records/new` | `#/records/new` | None | LOW | Existing tests | None |
| Water/Sleep query contexts | KEEP | `?context=water|sleep` | Same Journal editor contexts | None | LOW | Existing tests | None |
| Documents/Passport | REBUILD | No owner; `care` reminder label overlaps | Future `#/documents`; separate from reminders | New future feature only after approval | HIGH if invented from reminder data | New resource/RLS/UI/E2E tests | New versioned backup dataset required before availability |
| Health Overview | KEEP | `#/health` | `#/health` | None | LOW | Existing tests | None |
| Growth shortcut | MOVE_INSIDE_FEATURE | `#/health-timeline` | `#/health-timeline?section=weight` | IA/router/HealthTimeline/tests | LOW | Focus/route tests | None |
| Health Timeline shortcut | KEEP | `#/health-timeline` | `#/health-timeline` | None | LOW | Existing tests | None |
| Life Timeline | MERGE pending HQ semantic decision | `#/life-timeline` | One Timeline owner with explicit category/context | Router/App/HealthTimeline/BottomNav/tests | MEDIUM if category semantics change | Timeline category/back/alias tests | None if records untouched |
| Medication | MOVE_INSIDE_FEATURE | Reminder query/editor | `#/reminders?kind=medication` | Possibly Health shortcut only | HIGH if reminder IDs/schedules change | Reminder persistence/notification tests | Must retain reminders/voices |
| Vet / Medical Visit | MOVE_INSIDE_FEATURE | local editor | `#/reminders?kind=vet` under Reminder owner; contextual Health entry | Router/IA/Reminder tests | HIGH if visit record schema changes | Vet/reminder/E2E | Must preserve reminder-backed visits |
| Vaccine | MOVE_INSIDE_FEATURE | Reminder filter/editor | `#/reminders?kind=vaccine` | Router/tests if deep link added | HIGH if schedule changes | Notification/repeat tests | Must preserve reminders |
| Vet Summary | KEEP | action | Health/Vet report service | None | LOW | Existing report tests | None; derived output |
| Medical provider search | MOVE_INSIDE_FEATURE | `#/medical` unavailable page | Health `medical-access` gate | Router/Home contract/IA/Medical page/tests | LOW today; future partner data risk | Route/gate tests | None currently |
| Weather detail | KEEP | `#/weather` | `#/weather` | None | LOW | Existing tests | Journal environment snapshot unchanged |
| Health Weather card | KEEP | embedded/scroll | Weather feature embedded in Health | None | LOW | Selector test retained | None |
| Reminders | KEEP | `#/reminders` | `#/reminders` | None | HIGH if implementation forked | Existing full reminder gates | Backup v7 coverage retained |
| Calendar | MOVE_INSIDE_FEATURE | local toggle; alias `#/calendar` | presentation inside `#/reminders` | App/router/tests | LOW | Calendar toggle/back tests | None |
| `#/calendar` alias | REDIRECT then DEPRECATE | alias renders Reminder view without URL normalization | `#/reminders` | router/hash tests | LOW | Deep-link compatibility | None |
| `#/memories` alias | REDIRECT then DEPRECATE | alias renders Journal view without URL normalization | `#/journal` | router/hash tests | LOW | Deep-link compatibility | None |
| Event Center | KEEP | `#/event`, `/record` | Event owner | None | HIGH local evidence data | Existing Event tests | Abnormal events/media must remain covered |
| Emergency media | MOVE_INSIDE_FEATURE | `#/event/media` | Event media mode | None | HIGH local evidence data | Existing mode/focus tests | Retain media references |
| Scanner route | KEEP as gate | `#/guardian/scanner` | same truthful RESEARCH_ONLY owner until approved | None in audit | LOW while no data exists | Gate test must remain | None |
| Tracking | REBUILD when approved | no route | future `#/guardian/tracking` truthful gate/feature | future `src/features/tracking` | Future location/privacy risk HIGH | Adapter/RLS/device tests | New dataset contract required |
| Lost Alert | REBUILD when approved | planned article | future `#/guardian/lost-alert` truthful gate/feature | future feature | Future location/public-sharing risk CRITICAL | Permission/security/device tests | New dataset contract required |
| Messages | KEEP | `#/messages` | Messages owner | None | HIGH due local+remote truth | Existing realtime/offline/security gates | Backup v7 must remain exact |
| Messages Chat | MOVE_INSIDE_FEATURE | internal state | remain inside Messages; deep link only if later required | Messages views/router if approved | HIGH conversation ACL risk | A/B, unauthorized, reload tests | Stable IDs retained |
| Language | KEEP | `#/settings/language` | same | None | LOW | Canon/i18n tests | No user content translation |
| More Language | REDIRECT | generic `#/settings` | `#/settings/language` | IA tests | LOW | Route/focus test | None |
| More Theme | MOVE_INSIDE_FEATURE | generic `#/settings` | `#/settings?section=theme` | Settings/router/IA tests | LOW | Theme focus test | None |
| More Backup | MOVE_INSIDE_FEATURE | generic `#/settings` | `#/settings?section=backup` | Settings/router/IA tests | CRITICAL if restore behavior touched | Backup/rollback/E2E | Contract itself must not change |
| Account | MOVE_INSIDE_FEATURE | Auth only appears at Messages | future Settings account section | Settings/Auth tests | HIGH identity/session risk | Auth/RLS/session tests | Password never backed up |
| Website | KEEP | `/website` | `/website` independent owner | None | LOW | Existing website/release tests | None |
| Privacy / Terms | KEEP | Website anchors | same, pending legal review | None | Legal risk, not data loss | Link/locale/legal review | None |
| Unknown route fallback | REBUILD | unknown → Home | explicit Not Found or allowlisted redirect | `app-routes.ts`, App, tests | LOW data risk; HIGH navigation trust risk | Negative route tests | None |
| Community | DEPRECATE from V1 runtime, preserve source/data | unregistered hashes | no V1 route unless separately re-approved | Community source/router/release contract | MEDIUM local posts | Legacy preservation tests | Determine exclusion/preservation before deletion |
| Senior | DEPRECATE from V1 runtime, preserve source/data | none | no V1 route | component/release contract | MEDIUM local data | Legacy tests | Current v7 scope must remain explicit |
| Relax | DEPRECATE from V1 runtime, preserve source | none | no V1 route | page/release contract | LOW | Legacy tests | None |
| Visual Comparison | DEPRECATE from V1 runtime, preserve source/data | none | no V1 route | component/service/release contract | HIGH local data/media references | Legacy tests | Explicit backup/exclusion decision required |

## Recommended execution batches after HQ approval

### Batch 0 — contracts only

1. Approve exact canonical route registry and alias lifetime.
2. Decide whether `Life Timeline` is a filtered Unified Timeline or a distinct product surface.
3. Approve active-Pet persistence semantics and cross-Pet privacy behavior.
4. Approve whether Album consumes global current Pet or explicit route Pet identity.

No production change should begin before these four decisions.

### Batch 1 — Home Pet Navigator correction

- Convert Hero swipe/arrows from same-Pet media index to Pet index.
- Make current Pet cover the Hero visual.
- Set `activePetId` atomically on navigation.
- Verify all Home status datasets change with Pet.
- Make Pet click enter the existing Album owner.
- Do not change Album storage, Journal media, or backup format.

Required gates: 1/2/3 Pet fixtures, swipe both directions, reload behavior, missing cover fallback, Health/Reminder/Timeline cross-Pet isolation, 390/393/430, 200% text, no overflow, full route tests, backup regression.

### Batch 2 — entry mapping without data changes

- Life Photos/Videos → Album.
- Growth → Timeline weight context.
- More Language/Theme/Backup → controlled Settings contexts.
- Medical access placement decision.

Required gates: every label → intent → canonical route → expected view; back behavior; no dead controls.

### Batch 3 — router safety and aliases

- Add explicit not-found behavior.
- Normalize or redirect `#/calendar` and `#/memories` while retaining bounded compatibility.
- Audit all internal direct `window.location.hash` assignments, including legacy Community and Health Timeline links.

Required gates: positive route matrix, unknown-route negatives, direct-link reload, subpath/PWA behavior, normal Playwright teardown.

### Batch 4 — deferred/legacy decisions

- Separately decide Community, Senior, Relax, and Visual Comparison preservation/removal scope.
- Inventory existing localStorage records before any source deletion.
- Do not mix Scanner, Tracking, Lost Alert, Documents, or remote resource migrations into route cleanup.

## Explicit stop conditions

Stop and return to HQ before implementation if any approved batch would:

- change a storage schema or Backup v7 format;
- create a remote Pet resource table;
- expose Scanner, Tracking, Lost Alert, Community, Senior, Relax, or Visual Comparison;
- change Messages ACL, Auth, RLS, Translation Provider, or Supabase migrations;
- alter legal wording, Canon terminology, public deployment, or native permissions;
- require deletion of a page or user-owned record.

## Audit conclusion

The App already has a usable canonical hash core, but it is not yet a unique, fully truthful Home → Feature → Route → Page tree. The safest consolidation is not a folder rewrite. It is a bounded correction of Home Pet navigation, contextual entry mapping, alias normalization, and explicit unknown-route handling while retaining single data owners.
