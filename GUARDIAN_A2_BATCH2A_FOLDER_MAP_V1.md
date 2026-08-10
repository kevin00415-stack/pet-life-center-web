# GUARDIAN A2 BATCH 2A FOLDER MAP V1

## Before

```text
src/
  PetEditor.tsx
  PetAvatar.tsx
  ReminderEditor.tsx
  reminder-kind-assets.ts
  MemoriesPage.tsx
  MemoriesPage.test.ts
  journal-stats.ts
  components/
    CareHomeView.tsx
    CareHomeView.test.tsx
    ReminderCenterView.tsx
    ReminderCenterView.test.tsx
  services/
    ReminderSelectorService.ts
    GuardianTodayService.ts
    GuardianTodayService.test.ts
    GuardianTodayModel.ts
    GuardianTodayTypes.ts
```

## After

```text
src/features/
  pets/
    PetEditor.tsx
    PetAvatar.tsx
    index.ts
  reminders/
    ReminderEditor.tsx
    ReminderCenterView.tsx
    ReminderCenterView.test.tsx
    ReminderSelectorService.ts
    reminder-kind-assets.ts
    index.ts
  journal/
    MemoriesPage.tsx
    MemoriesPage.test.ts
    journal-stats.ts
    index.ts
  home/
    CareHomeView.tsx
    CareHomeView.test.tsx
    GuardianTodayService.ts
    GuardianTodayService.test.ts
    GuardianTodayModel.ts
    GuardianTodayTypes.ts
    index.ts
  weather/
    index.ts  # narrow public boundary added; Weather files were not moved
```

## Import rewrites

| Consumer | Before | After |
|---|---|---|
| `App.tsx` | `./PetEditor` | `./features/pets` → `PetEditor` |
| `App.tsx` | `./ReminderEditor`, `./components/ReminderCenterView` | `./features/reminders` → both UI exports |
| `App.tsx` | `./MemoriesPage` | `./features/journal` → `MemoriesPage` |
| `App.tsx` | `./components/CareHomeView` | `./features/home` → `CareHomeView` |
| `release-contract.test.ts` | old CareHome path | canonical Home path |
| Journal/Home internals | deep Weather file imports | `../weather` public API |

Private cross-feature imports after consolidation: 0.

## Before / After counts

| Measure | Before | After |
|---|---:|---:|
| Scattered Batch 2A feature-owned files | 16 | 0 |
| Canonical target feature files | 0 | 20, including four target public APIs |
| Weather public-boundary files | 0 | 1 |
| UNCLEAR ownership files | 0 | 0 |
| Duplicate source-of-truth | 0 | 0 |

No domain, device-store, media, notification, PWA, theme/GDL, Scanner, Tracking, Marketplace, or AI Center folder restructuring occurred.
