# GUARDIAN A2 BATCH 2A OWNERSHIP MATRIX V1

Approved base: `744becf6c827e7f976c2690bb0061da2302a4fe2`

| File / authority | Before | Classification | Target | Moved | Reason | Main dependencies | Risk |
|---|---|---|---|:---:|---|---|---|
| `PetEditor.tsx` | `src/` | FEATURE_OWNED | pets | Yes | Pet profile creation/edit/crop UI only | domain Pet, local-photo, photo-position, i18n | Medium |
| `PetAvatar.tsx` | `src/` | FEATURE_OWNED | pets | Yes | Pet-specific avatar presentation; no non-Pets consumer | domain Pet, photo-position | Low |
| `photo-position.ts` + test | `src/` | SHARED_CORE | none | No | Used by Pets and Home | Pet photo coordinates | Medium |
| `local-photo.ts` + test | `src/` | SHARED_CORE | none | No | Used by Pets and Journal | browser image preparation | Medium |
| `ReminderEditor.tsx` | `src/` | FEATURE_OWNED | reminders | Yes | Reminder editor UI only | domain, i18n, reminder icon mapping | Medium |
| `ReminderCenterView.tsx` + test | `src/components/` | FEATURE_OWNED | reminders | Yes | Reminder Center presentation and direct test | domain, selector service, i18n | Medium |
| `ReminderSelectorService.ts` | `src/services/` | FEATURE_OWNED | reminders | Yes | Current consumers are Reminder Center and its test only | domain recurrence/status | Medium |
| `reminder-kind-assets.ts` | `src/` | FEATURE_OWNED | reminders | Yes | Reminder editor-only asset mapping | domain kind, shared image assets | Low |
| reminder image files | `src/assets/reminder-icons/` | DESIGN_SYSTEM | none | No | Visual assets remain under approved shared asset authority | build asset pipeline | Low |
| `notifications.ts` + test | `src/` | SHARED_CORE | none | No | Native scheduling authority explicitly frozen | domain, Capacitor | High |
| `audio-coordination.ts` | `src/` | SHARED_CORE | none | No | Used by reminders, App shell, hooks, and hidden Relaxation | native audio/notifications | High |
| `MemoriesPage.tsx` | `src/` | FEATURE_OWNED | journal | Yes | Life Journal/Memories UI and editor | domain, local-photo, Weather public API, i18n | Medium |
| `journal-stats.ts` + `MemoriesPage.test.ts` | `src/` | FEATURE_OWNED | journal | Yes | Locale-neutral Journal serialization and direct test | no shared runtime authority | Low |
| `SharedMediaService` / `AttachmentService` | `src/services/` | SHARED_CORE | none | No | Shared by Events, Health, and hidden Visual Comparison | device-store/media | High |
| `CareHomeView.tsx` + test | `src/components/` | FEATURE_OWNED | home | Yes | Today/Home dashboard presentation and direct test | domain, photo-position, Weather public API, shared assets/i18n | Medium |
| `GuardianTodayService.ts` + model/types/test | `src/services/` | FEATURE_OWNED | home | Yes | Models Today-specific aggregation/cards/actions only | shared Observation service, domain | Medium |
| Observation services/types | `src/services/` | SHARED_CORE | none | No | Used beyond Home by Context/Insight flows | domain observations | High |
| `domain.ts` | `src/` | SHARED_CORE | none | No | Canonical App types and recurrence/timeline logic | all four features | High |
| `device-store.ts` | `src/` | SHARED_CORE | none | No | Canonical local storage/backup authority | App and feature callbacks | High |
| `App.tsx` | `src/` | SHARED_CORE | none | No | Route, storage, notifications, and feature composition authority | public feature APIs | High |
| `App.css` | `src/` | DESIGN_SYSTEM | none | No | Shared style authority; no CSS movement authorized | all screens | Medium |
| i18n foundation | `src/i18n/` | PLATFORM | none | No | Seven-language canonical dictionary/formatters | all screens | High |
| PWA runtime | `public/`, `main.tsx` | PLATFORM | none | No | Explicitly frozen | App shell/install/offline | High |

## Ownership totals

- Moved FEATURE_OWNED files: 16
- New target feature public APIs: 4
- Additional existing-feature public API: 1 (`weather/index.ts`)
- UNCLEAR candidates kept in place: 0
- Shared authorities moved or duplicated: 0
- Duplicate source-of-truth count: 0
