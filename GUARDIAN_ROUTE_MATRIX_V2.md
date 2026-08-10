# GUARDIAN ROUTE MATRIX V2

Baseline census: 33 capabilities from `GUARDIAN_FEATURE_CANONICAL_MAP.md`.

Route authority: `src/App.tsx`, `src/components/BottomNav.tsx`, and `src/components/InformationArchitectureViews.tsx`.

| # | Feature | Component | Route | Primary nav | Secondary entry | User reachable | Back navigation | Status | Decision | Reason |
|---:|---|---|---|---|---|:---:|---|---|---|---|
| 1 | Home / Today Dashboard | `CareHomeView` | `#/` | Today | direct tab | Yes | primary root | VERIFIED_LIVE | KEEP_LIVE | Canonical daily dashboard. |
| 2 | Pet Profile / switching | `CareHomeView`, `PetEditor` | `#/` + modal | Today | pet selector/profile action | Yes | modal close → Today | VERIFIED_LIVE | KEEP_LIVE | Existing local-first multi-pet flow. |
| 3 | Life Journal | `MemoriesPage` | `#/memories` | Life | Journal card | Yes | `#/life` | VERIFIED_LIVE | KEEP_LIVE | Canonical journal editor/list. |
| 4 | Photos | `MemoriesPage`, `PetEditor`, `EventCenterView` | embedded in live routes | Life | Photos card → `#/memories` | Yes | owning route | VERIFIED_LIVE | KEEP_LIVE | Existing attachment/profile/event behavior. |
| 5 | Videos | `MemoriesPage`, `EventCenterView` | embedded in `#/memories`, `#/event` | Life | Videos card → `#/memories` | Yes | `#/life` or `#/guardian` | VERIFIED_LIVE | KEEP_LIVE | Existing local media behavior. |
| 6 | Emergency Recording | `EventCenterView` | `#/event` | Guardian | Emergency Recording card; Today emergency action | Yes | `#/guardian` | VERIFIED_LIVE | KEEP_LIVE | Evidence capture only; no diagnosis. |
| 7 | Reminders | `ReminderCenterView`, `ReminderEditor` | `#/calendar` | Today / Life | Today summary/Quick Add; Life Calendar | Yes | `#/life` | VERIFIED_LIVE | KEEP_LIVE | Canonical medication/feeding/repeat flow. |
| 8 | Calendar | `CareCalendar` | `#/calendar` secondary state | Life | Calendar card | Yes | reminder center, then `#/life` | VERIFIED_LIVE | KEEP_LIVE | Existing recurrence projection. |
| 9 | Notifications | Settings diagnostics, reminder actions | `#/settings` plus reminder actions | More | Settings / reminder save/snooze | Yes | `#/more` | VERIFIED_LIVE | KEEP_LIVE | Existing local OS scheduling adapter. |
| 10 | Growth / Weight | `HealthTimeline`, `GrowthTracker` | `#/health-timeline` | Health | Growth card | Yes | `#/health` | VERIFIED_LIVE | KEEP_LIVE | Existing add/edit/history flow. |
| 11 | Vet Visit | `ReminderEditor`, `VetVisitPanel` | `#/health` + modal | Health | Vet Visit card | Yes | modal close → Health | VERIFIED_LIVE | KEEP_LIVE | Existing vet-kind reminder workflow. |
| 12 | Vet Summary / PDF | `vet-report.ts` | action from `#/health`, `#/settings` | Health | Vet PDF card | Yes | remains on owner | VERIFIED_LIVE | KEEP_LIVE | Generates a transient local report. |
| 13 | Health Timeline | `HealthTimeline` | `#/health-timeline` | Health | Health Timeline card | Yes | `#/health` | VERIFIED_LIVE | KEEP_LIVE | Canonical health aggregation screen. |
| 14 | Weather | `WeatherContextCard` | embedded in `#/health` and Today | Health | Weather card/embedded card | Yes | primary page | VERIFIED_LIVE | KEEP_LIVE | Context only; not pet tracking. |
| 15 | Environment Snapshot | `EnvironmentSnapshotView`, `MemoriesPage` | embedded in `#/memories` | Health / Life | Environment card → Journal | Yes | `#/life` | VERIFIED_LIVE | KEEP_LIVE | Immutable journal-time context. |
| 16 | Backup / Restore | `SettingsPage`, device store | `#/settings` | More | Backup / Restore card | Yes | `#/more` | VERIFIED_LIVE | KEEP_LIVE | Canonical local backup contract. |
| 17 | Offline / PWA | manifest, service worker, App shell | all App routes | More | implicit App capability | Yes | route-local | VERIFIED_LIVE | KEEP_LIVE | Existing scoped install/offline baseline. |
| 18 | Language / i18n | i18n dictionaries, Settings | `#/settings`; all routes consume it | More | Language card | Yes | `#/more` | VERIFIED_LIVE | KEEP_LIVE | Seven production locales; App/Website state stays separate. |
| 19 | Scanner | isolated research source; disabled Guardian information card | no product route | Guardian | disabled information only | No | not applicable | RESEARCH_ONLY | KEEP_RESEARCH_ONLY | No production-safe anatomical Scanner exists. |
| 20 | Motion | protected research worktrees | no product route | None | none | No | not applicable | RESEARCH_ONLY | KEEP_RESEARCH_ONLY | Research engines are not App features. |
| 21 | Vision | RTMPose/Vision research | no product route | None | none | No | not applicable | RESEARCH_ONLY | KEEP_RESEARCH_ONLY | No approved production Vision integration. |
| 22 | Visual Comparison | `VisualComparisonView`, service | no product route | None | none | No | not applicable | IMPLEMENTED_HIDDEN | KEEP_HIDDEN | Split persistence/backup and Scanner-confusion risk. |
| 23 | Recording Detection | scan/vision research | no product route | None | none | No | not applicable | RESEARCH_ONLY | KEEP_RESEARCH_ONLY | Real-device evidence is incomplete. |
| 24 | Lost Pet | roadmap only; disabled Guardian information card | no product route | Guardian | disabled information only | No | not applicable | PLANNED | KEEP_PLANNED | No approved model or implementation. |
| 25 | BLE | no feature implementation; disabled Guardian information card | no product route | Guardian | disabled information only | No | not applicable | PLANNED | KEEP_PLANNED | No implementation or partner authority. |
| 26 | GPS / Tracking | no pet-tracking implementation; disabled Guardian information card | no product route | Guardian | disabled information only | No | not applicable | PLANNED | KEEP_PLANNED | Weather location is not tracking. |
| 27 | Veterinary Passport | terminology/assets only | no product route | None | none | No | not applicable | PLANNED | KEEP_PLANNED | No approved model/service. |
| 28 | Medical Translation | no exchange implementation | no product route | None | none | No | not applicable | PLANNED | KEEP_PLANNED | Seven-language UI is not medical translation. |
| 29 | Cross-language Messaging | architecture only | no product route | None | none | No | not applicable | PLANNED | KEEP_PLANNED | Outside the current App release. |
| 30 | Community | mock service/data/UI | no product route | None | none | No | not applicable | IMPLEMENTED_HIDDEN | REMOVE_FROM_V1_SCOPE | Public social behavior is outside Guardian V1/P0. |
| 31 | Relaxation | `RelaxPage`, media/audio coordination | no product route | None | none | No | not applicable | IMPLEMENTED_HIDDEN | KEEP_HIDDEN | Localization and shared-audio release gates are incomplete. |
| 32 | Marketplace | no implementation | no product route | None | none | No | not applicable | PLANNED | KEEP_PLANNED | Explicitly deferred; no active control. |
| 33 | Partner Services | architecture/roadmap only | no product route | None | none | No | not applicable | PLANNED | KEEP_PLANNED | No approved adapter/vendor/product model. |

## Additional hidden source reviewed (outside the 33-row census count)

| Feature | Component | Route | Primary nav | Secondary entry | User reachable | Back navigation | Status | Decision | Reason |
|---|---|---|---|---|:---:|---|---|---|---|
| Senior | Senior Care source/tests | no product route | None | none | No | not applicable | IMPLEMENTED_HIDDEN | KEEP_HIDDEN | Separate localStorage is not covered by the canonical device-store/backup contract. |

## Reachability contract

Every row marked `VERIFIED_LIVE` has a production route or an explicit active entry within an owning route. Secondary screens return to their owning primary destination. Informational future cards are deliberately not counted as reachable features or controls.
