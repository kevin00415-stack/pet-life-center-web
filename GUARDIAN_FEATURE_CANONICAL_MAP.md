# GUARDIAN FEATURE CANONICAL MAP v1

Status: architecture census and one behavior-neutral consolidation candidate verified on isolated branch

Authoritative release baseline: `3425eb0fdacb3484c13cd30832821a18d6e5c902`

Audit branch: `codex/guardian-feature-module-consolidation-v1`

Product boundary: Guardian App P0, deferred source, and separately preserved research are not interchangeable.

## Status policy

- `VERIFIED_LIVE` means code, a reachable production route/entry, function evidence, tests, and a current 390px preview all exist.
- `IMPLEMENTED_HIDDEN` means source exists but the Final RC intentionally excludes it from production routing/navigation.
- `ENGINE_ONLY` means a product-authorized engine exists without UI. No audited feature meets that definition in this census.
- `RESEARCH_ONLY` means an isolated prototype or research lineage exists and is not production-authorized.
- `PLANNED` means architecture, copy, or a roadmap reference exists without an implementation.
- `Canonical source` names the authority to preserve; it does not authorize production integration.
- `Safe now` applies only to behavior-neutral file organization in this sprint.

## Complete feature census

| # | Feature | Current files/directories | Route / entry | UI | Domain | Persistence | Engine / service | Tests | Status | Canonical source | Scattered | Consolidation required | Safe now |
|---:|---|---|---|---|---|---|---|---|---|---|:---:|:---:|:---:|
| 1 | HOME | `src/App.tsx`; `src/components/CareHomeView.tsx`; `src/assets/` | `#/` through `src/main.tsx` | Care Home, empty/onboarded states | `src/domain.ts` | `src/device-store.ts` | `usePets`; Today/context services | CareHome + Playwright | VERIFIED_LIVE | Final RC | Y | Y | N |
| 2 | PET PROFILE | `src/PetEditor.tsx`; `src/PetAvatar.tsx`; photo-position helpers | Home modal | editor/avatar/crop | `Pet` in `domain.ts` | device store + local photo blobs | `usePets`, local-photo | domain, device-store, photo-position, 390px editor | VERIFIED_LIVE | Final RC | Y | Y | N |
| 3 | LIFE JOURNAL | `src/MemoriesPage.tsx`; `src/journal-stats.ts` | `#/memories` | list/editor/empty/saved | `MemoryEntry` | IndexedDB/device store | journal stats + weather snapshot | Memories, device-store, Playwright persistence | VERIFIED_LIVE | Final RC | Y | Y | N |
| 4 | PHOTO | Journal, PetEditor, Event Center; `local-photo.ts`; media services | embedded in live routes | picker/preview/avatar/event evidence | photo/media metadata | IndexedDB blobs | Attachment/SharedMedia/local photo | local-photo, Attachment, device-store, previews | VERIFIED_LIVE | Final RC | Y | Y | N |
| 5 | VIDEO | Journal and Event Center; media services | embedded in `#/memories`, `#/event` | picker/preview/player/capture intent | video/media metadata | IndexedDB blobs | Attachment/SharedMedia | Attachment/device-store + 390px entry surfaces | VERIFIED_LIVE | Final RC | Y | Y | N |
| 6 | EMERGENCY RECORDING | `src/components/EventCenterView.tsx` | `#/event`; Home emergency card | category, camera/video/gallery, notes, history | local abnormal-event shape | per-pet localStorage + IndexedDB media | SharedMediaService | EventCenter unit + 390px current preview | VERIFIED_LIVE | Final RC | Y | Y | N |
| 7 | REMINDERS | `ReminderEditor.tsx`; ReminderCenterView; reminder assets | `#/calendar` default view | create/edit/status tabs | `CareReminder`, occurrence functions | device store | ReminderSelector + notification adapter | domain, ReminderCenter, Playwright | VERIFIED_LIVE | Final RC | Y | Y | N |
| 8 | CALENDAR | `src/CareCalendar.tsx` | secondary view inside `#/calendar` | month/day occurrence view | reminder recurrence | device store via reminders | domain calendar projection | domain calendar cases + route entry test | VERIFIED_LIVE | Final RC | N | Y | N |
| 9 | NOTIFICATIONS | `src/notifications.ts`; `audio-coordination.ts`; Settings diagnostics | reminder save/snooze/settings actions | permission/diagnostic surfaces | notification IDs and reminder schedule | native OS scheduling; no cloud | Capacitor Local Notifications | notifications + release permission contract + preview | VERIFIED_LIVE | Final RC | Y | Y | N |
| 10 | GROWTH / WEIGHT | `GrowthTracker.tsx`; `growth-record.ts`; HealthTimeline | `#/health` | add/edit/history | `GrowthRecord` | device store | growth-record helper | growth, domain, device-store, 390px persisted flow | VERIFIED_LIVE | Final RC | Y | Y | N |
| 11 | VET VISIT | `VetVisitPanel.tsx`; ReminderEditor vet kind | Home/reminder modal | checklist/questions/instructions | vet-kind reminder fields | device store | reminder domain | domain/device-store + live route preview coverage | VERIFIED_LIVE | Final RC | Y | Y | N |
| 12 | VET SUMMARY | `vet-report.ts`; Settings/Home export | live export actions | export buttons + browser report | selected pet/reminder/growth projection | generated transient document; not stored | `openVetReport` | vet-report tests + settings preview | VERIFIED_LIVE | Final RC | Y | Y | N |
| 13 | HEALTH TIMELINE | `HealthTimeline.tsx`; aggregation/message services | `#/health` | timeline/filter/detail | observations, reminders, growth, events | device store + local abnormal events | TimelineAggregation/Message | HealthTimeline, services, 390px preview | VERIFIED_LIVE | Final RC | Y | Y | N |
| 14 | WEATHER | `src/features/weather/` after this isolated move | Home card; no standalone route | idle/manual/current/denied/unavailable/available | weather types; environment fields remain in canonical domain | last manual location only; no precise coordinates | adapter + hook + context/presentation | 14 Weather component/context tests; i18n; 390px Home preview | VERIFIED_LIVE | Final RC weather lineage, reorganized here | N | Y | Y |
| 15 | ENVIRONMENT SNAPSHOT | `src/features/weather/EnvironmentSnapshotView.tsx`; Journal | embedded in Journal | historical available/unknown snapshot | immutable `EnvironmentSnapshot` | embedded with journal record | `createEnvironmentSnapshot` | Weather + device-store immutable/failure tests; Journal preview | VERIFIED_LIVE | Final RC | N | N | N |
| 16 | BACKUP / RESTORE | Settings, Home actions; `device-store.ts` | live Settings/Home actions | export/import/confirmation/error | versioned local backup envelope | downloaded JSON / IndexedDB restore | create/restore backup | extensive device-store tests + Settings preview | VERIFIED_LIVE | Final RC | Y | Y | N |
| 17 | OFFLINE / PWA | `public/sw.js`; manifest; icons; `main.tsx`; release contract | scoped root/start URL `./` | installable App shell | cache contract | Cache Storage + local stores | service worker | release contract, prior subpath/offline gate, current 390px reload | VERIFIED_LIVE | Final RC | Y | N | N |
| 18 | LANGUAGE / i18n | `src/i18n/`; `src/public-site/` has independent locale contract | all App routes; `/website` independently | seven-language selectors/presentation | seven canonical locale IDs, 947 keys each | separate App and Website locale keys | translation foundation/formatters | parity, purity, placeholders, Website, current 390px Website/App | VERIFIED_LIVE | Final RC C lineage `654727…` | N | N | N |
| 19 | SCANNER | isolated `guardian-motion-scan-spike`: `motion-scan.html`, `src/motion-scan/` | research `/motion-scan.html`; absent from RC | isolated demo only | tracker metrics, no App domain integration | in-memory only | MediaPipe detector + tracker | 4 tracker tests; historical 6/6 browser assertions; no real-device accuracy | RESEARCH_ONLY | worktree HEAD `e341d9…`; preservation manifest | Y | Y | N |
| 20 | MOTION | G2-C/G3-B/G3-C worktrees; comparison/calibration research | no RC entry | none in RC | motion contracts/features | research fixtures/results only | deterministic baseline, skeleton, temporal, local pose, comparison, calibration | dedicated protected research suites; real-device matrix incomplete | RESEARCH_ONLY | `331b7cf…`, `84d4bb8…`, `a86a918…`, `eed42a7…` | Y | Y | N |
| 21 | VISION | RTMPose PoC-1 and Vision/Motion PoC-2 research trees | CLI/research runner only | no App UI | learned-pose mapping contracts | research fixtures/manifests | Python RTMPose + JS learned adapter | preserved PoC tests/evidence; not App regression | RESEARCH_ONLY | `07a94ba…`, `7a01d9d…` | Y | Y | N |
| 22 | VISUAL COMPARISON | `components/VisualComparisonView.tsx`; `services/VisualComparisonService.ts` | explicitly absent from RC router/nav | source UI exists | comparison record | per-pet localStorage/media | VisualComparisonService | component tests; old non-RC preview only | IMPLEMENTED_HIDDEN | Final RC deferred source | Y | Y | N |
| 23 | RECORDING DETECTION | Scan spike tracker/detector and Vision research only | no RC entry | only isolated Scan demo | detection samples/track state | in-memory | detector/tracker | synthetic/unit evidence; real recordings unvalidated | RESEARCH_ONLY | Scan `e341d9…` plus Vision lineages | Y | Y | N |
| 24 | LOST PET | roadmap/scenario terminology only | none | none | no approved product model | none | no implementation | none | PLANNED | Guardian roadmap; no code authority | N | N | N |
| 25 | BLE | no feature implementation located | none | none | none | none | none | none | PLANNED | no code authority | N | N | N |
| 26 | GPS / TRACKING | Weather uses transient location but is not pet tracking | none | none | no pet-tracking model | none | no tracking engine | none | PLANNED | no code authority | N | N | N |
| 27 | VETERINARY PASSPORT | terminology/assets references only | none | none | no passport model | none | no service | none | PLANNED | language/roadmap references | N | N | N |
| 28 | MEDICAL TRANSLATION | seven-language presentation is not medical translation | none | none | no translation exchange contract | none | no service | none | PLANNED | no code authority | N | N | N |
| 29 | CROSS-LANGUAGE MESSAGING | communication architecture/plan only, outside this RC repo | none | none | architecture contracts only | none | not implemented | none | PLANNED | root architecture documents | Y | N | N |
| 30 | COMMUNITY | `src/community/` mock data/service/components | deliberately excluded from RC router/nav | complete mock UI source | mock community types | none durable | MockCommunityService | service/component tests; no current RC preview | IMPLEMENTED_HIDDEN | Final RC deferred source | N | Y | N |
| 31 | RELAXATION | `RelaxPage.tsx`; bundled music; audio coordination | deliberately excluded from RC router/nav | player/timer/offline/error source | track/timer state | bundled media + local runtime state | HTML audio/audio coordination | relax-media/release contract; no current RC preview | IMPLEMENTED_HIDDEN | Final RC deferred source | Y | Y | N |
| 32 | MARKETPLACE | release docs explicitly defer | none | none | none | none | none | none | PLANNED | no code authority | N | N | N |
| 33 | PARTNER SERVICES | future communication/admin/partner references only | none | none | no approved product model | none | no adapter/vendor selected | none | PLANNED | architecture/roadmap only | Y | N | N |

## Counts

| Status | Count |
|---|---:|
| VERIFIED_LIVE | 18 |
| IMPLEMENTED_HIDDEN | 3 |
| ENGINE_ONLY | 0 |
| RESEARCH_ONLY | 4 |
| PLANNED | 8 |
| BROKEN | 0 |
| UNKNOWN | 0 |
| **Total** | **33** |

## Scanner composition and usability verdict

The isolated Scan spike contains an entry screen/UI (`MotionScanDemo.tsx`), a local dog detector, `tracker.ts`, tracker tests, and browser tests. Motion engines exist separately in G2-C/G3-B/G3-C, comparison core, and calibration worktrees. Learned Vision exists separately in RTMPose PoC-1 and Vision/Motion PoC-2. Final RC contains a hidden Visual Comparison product surface, but it is not wired to those research engines. No production-authorized route combines capture, identity, Motion, Vision, comparison, recording detection, device evidence, and safety validation into one usable Scanner flow. Scanner is therefore `RESEARCH_ONLY`, not complete.

The Scan feature matrix holds all ten candidate metrics at `EXPERIMENTAL`; representative authorized recordings, scenario success rates, physical iPhone/Android results, low-end performance, and real-device accuracy are missing. Its untracked `public/motion-scan/` runtime and `test-results/` are intentional manifest exclusions, not canonical source.

## Tracking decomposition

| Capability | Location | Determination |
|---|---|---|
| Lost Pet | roadmap/scenario terminology only | PLANNED; no route, domain, storage, engine, or test |
| BLE | no implementation located | PLANNED |
| GPS pet tracking | no implementation located; Weather location is transient context and must not be reclassified | PLANNED |
| Tracking Partner | future partner references only; no vendor selected | PLANNED |

## Scattered features and consolidation decisions

- Home, Pet Profile, Journal/media, reminders/notifications, growth/health/vet, backup, and emergency recording cross `App.tsx`, `domain.ts`, `device-store.ts`, services, and top-level components. Moving any one now would create shared-schema or persistence boundary changes without feature-level equivalence tests. `CONSOLIDATION_BLOCKED` for this sprint.
- Visual Comparison is split between UI/service/media and intentionally hidden. It cannot move while authority and product activation remain separate.
- Relaxation shares audio coordination with notifications and is intentionally hidden. It cannot move without first defining the shared audio boundary.
- Motion/Vision/Scanner have multiple valid research layers with different purposes and validation levels. They must stay in protected research repositories until an integration contract, license/runtime policy, real-device gate, and explicit product authorization exist.
- Community is cohesive but mock/deferred. Moving hidden source yields no release benefit and risks implying activation.
- Language remains centralized under `src/i18n`; Public Website language remains independently owned under `src/public-site`. Neither is duplicated into feature folders.
- Weather was the only safe move: its ten source/test files were already a cohesive module, authority was unambiguous, imports were deterministic, and no schema, dependency, runtime behavior, or public route changed.

## Missing Home and navigation links

Intentional P0 exclusions: Scanner, Motion, Vision, Visual Comparison, Lost Pet/BLE/GPS tracking, Veterinary Passport, Medical Translation, cross-language messaging, Community, Relaxation, Marketplace, and Partner Services. The Final RC release contract asserts that Relaxation, Senior Care, Visual Comparison, and Community are absent from production route/navigation. These are not treated as broken links.

Calendar is reachable through the Reminder Center switch rather than a separate bottom-navigation item. Settings is reachable through the Home overflow button. Vet Visit/Summary, Backup/Restore, Weather, Environment Snapshot, Photo/Video, and Emergency Recording are embedded workflows rather than independent navigation destinations.

## Current preview evidence

Generated from the isolated branch at 390 x 844 using the current RC behavior:

1. `test-results/feature-census-preview/mobile-390-en-US-01-website.png`
2. `test-results/feature-census-preview/mobile-390-en-US-02-pet-editor.png`
3. `test-results/feature-census-preview/mobile-390-en-US-03-care-home.png`
4. `test-results/feature-census-preview/mobile-390-en-US-04-settings.png`
5. `test-results/feature-census-preview/mobile-390-en-US-05-memories.png`
6. `test-results/feature-census-preview/mobile-390-en-US-06-health-timeline.png`
7. `test-results/feature-census-preview/mobile-390-en-US-07-reminder-center.png`
8. `test-results/feature-census-preview/mobile-390-en-US-08-event-center.png`

Both Playwright cases reported PASS after consolidation (`2/2`, clean exit). Two earlier attempts also completed the assertions but timed out while Playwright managed the Vite process; the final run used an explicitly managed local server and closed it after the successful test exit.

## Proposed canonical folder tree

```text
src/
  features/
    home/                 # blocked pending App orchestration boundary
    scanner/              # future adapter/UI only after research promotion
    tracking/             # planned; keep Lost Pet/BLE/GPS/partner distinct
    journal/              # blocked pending media/storage boundary
    vet/                  # blocked pending reminder/report boundary
    reminders/            # blocked pending notification/domain boundary
    growth/               # blocked pending timeline/domain boundary
    weather/              # consolidated in this branch
    backup/               # blocked pending device-store decomposition
    settings/             # blocked pending orchestration boundary
    media/                # blocked pending shared ownership decision
    emergency-recording/  # blocked pending media/local-event domain extraction
  shared/
    ui/
    domain/
    storage/
    permissions/
    safety/
    media/
  i18n/
    locales/              # future mechanical subfolder only; no duplication
    translation-foundation/
```

This tree is a target map, not authorization to create empty folders or move ambiguous code.

## Remaining gates

1. Define App orchestration versus feature ownership before decomposing `App.tsx`.
2. Split the canonical domain/storage contracts with migration and negative isolation tests before moving live features.
3. Decide whether media is shared infrastructure or feature-owned, then preserve attachment limits and deletion semantics.
4. Keep hidden source behind the explicit release contract until separate product approval and current previews exist.
5. Promote Scanner only after authoritative engine selection, dependency/license approval, device/dataset evidence, safety copy, and an end-to-end route contract.
6. Define Lost Pet, BLE, GPS, and partner boundaries independently; do not infer implementation from Weather geolocation.
7. Keep the explicitly managed preview-server method in the validation runbook; Playwright-managed Vite teardown timed out twice in this OneDrive worktree even though assertions completed.
