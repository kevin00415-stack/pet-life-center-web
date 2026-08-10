# GUARDIAN A2 FEATURE FOLDER MAP V1

## Before

```text
src/
  CareCalendar.tsx
  GrowthTracker.tsx
  HealthTimeline.tsx
  VetVisitPanel.tsx
  growth-record.ts
  growth-record.test.ts
  vet-report.ts
  vet-report.test.ts
  components/
    HealthTimeline.test.tsx
    EventCenterView.tsx
    EventCenterView.test.tsx
  features/
    weather/
```

## After

```text
src/
  features/
    calendar/
      CareCalendar.tsx
      index.ts
    health/
      GrowthTracker.tsx
      HealthTimeline.tsx
      HealthTimeline.test.tsx
      growth-record.ts
      growth-record.test.ts
      index.ts
    vet/
      VetVisitPanel.tsx
      vet-report.ts
      vet-report.test.ts
      index.ts
    events/
      EventCenterView.tsx
      EventCenterView.test.tsx
      index.ts
    weather/
```

No folders for Home, Pets, Journal/Media, Reminders/Notifications, Local Data, Scanner, Motion, Tracking, Marketplace, or AI Center were created or reorganized.

## Moved files

| From | To |
|---|---|
| `src/CareCalendar.tsx` | `src/features/calendar/CareCalendar.tsx` |
| `src/GrowthTracker.tsx` | `src/features/health/GrowthTracker.tsx` |
| `src/HealthTimeline.tsx` | `src/features/health/HealthTimeline.tsx` |
| `src/growth-record.ts` | `src/features/health/growth-record.ts` |
| `src/growth-record.test.ts` | `src/features/health/growth-record.test.ts` |
| `src/components/HealthTimeline.test.tsx` | `src/features/health/HealthTimeline.test.tsx` |
| `src/VetVisitPanel.tsx` | `src/features/vet/VetVisitPanel.tsx` |
| `src/vet-report.ts` | `src/features/vet/vet-report.ts` |
| `src/vet-report.test.ts` | `src/features/vet/vet-report.test.ts` |
| `src/components/EventCenterView.tsx` | `src/features/events/EventCenterView.tsx` |
| `src/components/EventCenterView.test.tsx` | `src/features/events/EventCenterView.test.tsx` |

## Public APIs and import rewrites

| Consumer | Before | After |
|---|---|---|
| `App.tsx` | `./CareCalendar` | `./features/calendar` → `CareCalendar` |
| `App.tsx` | `./HealthTimeline` | `./features/health` → `HealthTimeline` |
| `App.tsx` | `./VetVisitPanel`, `./vet-report` | `./features/vet` → `VetVisitPanel`, `openVetReport` |
| `App.tsx` | `./components/EventCenterView` | `./features/events` → `EventCenterView` |

Feature-to-feature private-file imports introduced: 0. Internal helpers remain private unless an external consumer requires them.

## Before / After counts

| Measure | Before | After |
|---|---:|---:|
| Scattered feature-owned files in Batch 1 | 11 | 0 |
| Canonical Batch 1 feature-owned files | 0 | 15, including four public API files |
| Unclear ownership files | 0 | 0 |
| Duplicated source-of-truth count | 0 | 0 |
