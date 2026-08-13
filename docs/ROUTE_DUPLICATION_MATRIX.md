# Route Duplication Matrix

Audit basis: current static source at `583ecf0b0422433366d71863f4bca54246c48857`. No route or UI change is made.

## Duplication classes

- **A** — different labels → same route.
- **B** — different routes → same rendered view.
- **C** — two page/component implementations for one function.
- **D** — old/stale UI retained outside current runtime.
- **E** — fallback route produces the wrong destination.
- **F** — query/mode changes wording or context but remains the same function owner.

## Findings

| ID | Class | Entries | Current destination | Finding | Severity | Proposed disposition |
|---|---|---|---|---|---|---|
| DUP-001 | A | Life `Journal`, `Photos`, `Videos` | all `#/journal` → `MemoriesPage` | Photos/Videos promise media-specific destinations but land at general Journal. | HIGH | `Journal` KEEP; `Photos/Video` REDIRECT to `#/album` or a controlled Album section. |
| DUP-002 | A | Health `Growth`, `Health Timeline` | both `#/health-timeline` → `HealthTimeline` | Same page with no explicit focus; labels imply distinct destinations. | MEDIUM | KEEP one owner; add controlled section context rather than a second page. |
| DUP-003 | A | More `Settings`, `Language`, `Theme`, `Backup` | all currently `#/settings` | Contextual shortcuts are valid, but only Home Languages uses `#/settings/language`; More shortcuts do not focus their promised section. | HIGH | KEEP Settings; MOVE_INSIDE_FEATURE through registered section intent. |
| DUP-004 | A | Home Summary `Reminders`, Care header `View all`, Quick Care `Reminders` | `#/reminders` | Multiple contextual shortcuts to the same owner are legitimate, not duplicate implementations. | LOW | KEEP all shortcuts; one canonical owner. |
| DUP-005 | A/F | Summary `Medication` | `#/reminders?kind=medication` | Query filters the canonical Reminder owner; no duplicate page. | LOW | KEEP contextual shortcut. |
| DUP-006 | A/F | Summary/Care `Water`; Care `Sleep` | `#/records/new?context=water|sleep` | Same Journal editor with semantic context. This is one owner and should remain so. | LOW | KEEP; document accepted contexts. |
| DUP-007 | A | Hero `+ → Journal`, Quick Care `Add Record` | both `#/records/new` | Same intent exposed in two contexts; no duplicate page. | LOW | KEEP if both are valuable; track analytics only after privacy approval. |
| DUP-008 | A | Hero Photo and future Life Album | `#/album` | Correct same-owner shortcuts when Life mapping is corrected. | LOW | KEEP one Album route owner. |
| DUP-009 | B | `#/calendar`, `#/reminders` | both `ReminderCenterView` | `#/calendar` is an explicit legacy alias. URL is not rewritten, so stale external links remain visibly non-canonical. | MEDIUM | REDIRECT/deprecate alias in a later approved router change. |
| DUP-010 | B | `#/memories`, `#/journal` | both `MemoriesPage` | Explicit legacy alias; same visible URL issue. | MEDIUM | REDIRECT/deprecate alias; keep Journal owner. |
| DUP-011 | B/F | `#/event`, `#/event/record`, `#/event/media` | one `EventCenterView` | These are valid modes of one feature, not duplicate implementations. | LOW | KEEP canonical Event owner and explicit modes. |
| DUP-012 | B | `#/life-timeline`, `#/health-timeline` | one `HealthTimeline` | Different parent navigation and same page. Product semantics are ambiguous: unified Life timeline vs clinical Health timeline. | HIGH | HQ must decide MERGE with categories or split ownership; do not clone data/service. |
| DUP-013 | B/F | `#/health-timeline?mode=new` | `HealthTimeline` with growth editor | Valid mode under Health Timeline. | LOW | KEEP. |
| DUP-014 | B | `#/guardian`, `#/guardian/scanner` | one `GuardianOverviewView`; scanner route only focuses gate | Scanner-looking route does not render Scanner. Truthful status is present, but destination can be misread as implemented. | HIGH | KEEP as explicit RESEARCH_ONLY gate or use a dedicated unavailable gate; never claim Scanner live. |
| DUP-015 | B | `#/settings`, `#/settings/language` | one `SettingsPage`; language route focuses section | Valid controlled section route. | LOW | KEEP. |
| DUP-016 | C | Home Hero album media carousel vs Album Manager | `HeroAlbumCarousel` vs `AlbumManagerView` | Not duplicate pages: preview and management are distinct. The defect is that Hero carousel owns same-Pet media browsing instead of Pet switching. | CRITICAL | REBUILD Hero navigator semantics; KEEP Album Manager as sole media owner. |
| DUP-017 | C/label conflict | Home `Medical` vs Health `Vet Visit` | unavailable Medical page vs functional reminder-backed Vet flow | Different functions but ambiguous product language can make them appear duplicated. | HIGH | MOVE medical provider access under Health; preserve Vet Visit record owner. |
| DUP-018 | C | Journal media vs Album media | Journal owns record-attached blobs; Album aggregates Journal and album-library media | Intentional shared presentation, but deletion/cover semantics span two storage sources. | MEDIUM | KEEP one canonical media aggregation service; document ownership and deletion behavior before consolidation. |
| DUP-019 | D | `CommunityHome` | no registered App route | Retained source has its own hash handling but current App router sends `#/community...` to Home. | HIGH | Keep LEGACY hidden or isolate; do not expose until HQ scope decision. |
| DUP-020 | D | `SeniorCareView` | no route/entry | Retained tested component, intentionally excluded from current navigation. | LOW | KEEP_HIDDEN / DEPRECATE decision later; do not delete data. |
| DUP-021 | D | `RelaxPage` | no route/entry | Retained source, intentionally excluded. | LOW | KEEP_HIDDEN or remove from V1 scope after preservation review. |
| DUP-022 | D | `VisualComparisonView` | no route/entry | Retained source and localStorage records, intentionally excluded. | MEDIUM | Preserve data/backup implications before any deprecation. |
| DUP-023 | E | Any unknown hash, including `#/community` | silently renders Home | Wrong destination is hidden because requested hash stays in address bar while Home renders. | CRITICAL | Add explicit Not Found/controlled redirect in a separately approved router change. |
| DUP-024 | E | `#/guardian/tracking`, `#/guardian/lost-alert` if manually entered | silently renders Home | Planned paths do not have registered truthful gates. | HIGH | Register only when HQ approves a truthful unavailable page; until then do not advertise links. |
| DUP-025 | E | More Language/Theme/Backup | generic Settings top | Route technically works but misses promised destination section. | MEDIUM | Add Settings section contract; no new pages. |
| DUP-026 | F | Reminder kinds | one `#/reminders` owner with `kind` filters | Medication has a deep-link contract; feeding/vet/vaccine/care/other currently rely on in-page controls. | MEDIUM | Extend query contract only if HQ wants shareable contextual routes. |
| DUP-027 | F | Messages conversations/chat | one `#/messages` route with internal active conversation | Valid single feature owner; refresh/deep-link behavior is internal rather than URL-addressable. | LOW | KEEP unless shareable chat links become a requirement. |
| DUP-028 | A | Home weather page vs Health embedded weather | `#/weather` vs embedded `WeatherContextCard` | Two surfaces reuse the same feature/controller, not two implementations. | LOW | KEEP contextual card + canonical details page. |
| DUP-029 | A | Health Vet PDF and Settings Vet PDF | same report action/service | Legitimate contextual shortcuts to one derived report. | LOW | KEEP one `vet-report` service. |
| DUP-030 | label/data mismatch | Passport/Documents target vs current `care` reminder label | Reminder kind `care` is labeled as daily passport; no document store/page exists | Could mislead users that documents are implemented. | HIGH | Separate care reminders from Documents; mark Documents PLANNED. |

## Special-feature verdicts

| Feature family | Current owner | Duplicate/route conclusion |
|---|---|---|
| Health | `HealthOverviewView` + `HealthTimeline` | Growth/Timeline shortcut duplication; keep one timeline owner. |
| Medical | `MedicalUnavailableView` | Not a duplicate of Vet Visit, but label and IA ownership conflict. |
| Vet | Reminder/Vet panel + report service | Functional reminder-backed visit and report; keep one data owner. |
| Weight | `HealthTimeline`/`GrowthTracker` | No separate page owner; use section context. |
| Journal | `MemoriesPage` | Canonical narrative/record owner. |
| Memories | `MemoriesPage` | Controlled Journal section/label, not a second implementation. |
| Album | `AlbumManagerView` | Canonical per-Pet media manager; Hero should navigate Pets, not duplicate album browsing. |
| Photo | Album library + Journal attachments | Two source types aggregated intentionally; needs explicit ownership contract. |
| Reminder | `ReminderCenterView` | Canonical owner; Calendar is an internal presentation. |
| Medication | Reminder kind | Contextual filter/editor, not a separate page. |
| Calendar | `CareCalendar` under Reminder route | Keep inside Reminders; legacy route alias should be deprecated. |
| Passport/Documents | No page/store | Planned; current `care` reminder is not a document system. |
| Scanner | Guardian gate only | Route name overstates implementation; remains RESEARCH_ONLY. |
| Messages | `MessagesView` | One current route owner; no placeholder duplication found. |
| Language | `SettingsPage` | Home deep link is correct; More shortcut lacks focus. |
| Website | `/website` outside App hash router | Independent surface; Privacy/Terms are anchors, not duplicate App pages. |

## Data-loss-sensitive duplication

No page should be deleted based on this matrix. The following sources contain user data or references and require preservation/migration proofs before any future consolidation:

- Journal/Album: IndexedDB `memories` and `media`, plus Pet `coverMediaId`.
- Reminders/Calendar/Vet/Vaccine/Medication: IndexedDB `reminders` and `voices`, plus scheduled notification identities.
- Events: per-Pet localStorage plus media references.
- Messages: separate IndexedDB database, remote durable rows, receipts, attachment references, and Backup v7.
- Legacy Senior/Visual/Community: localStorage datasets may exist even though routes are hidden.
