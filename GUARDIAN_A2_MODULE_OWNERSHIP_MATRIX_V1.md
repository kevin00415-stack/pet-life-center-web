# GUARDIAN A2 MODULE OWNERSHIP MATRIX V1

Baseline: `bbb32db757bbf53b5beed2c218e1c7320e192b36`

Scope: A2 Batch 1 only — Calendar, Health, Vet, and Guardian Events.

| File | Current location before A2 | Owner classification | Target feature | Moved | Reason | Dependencies | Risk |
|---|---|---|---|:---:|---|---|---|
| `CareCalendar.tsx` | `src/` | FEATURE_OWNED | calendar | Yes | Calendar-only UI and occurrence projection | domain, i18n | Low |
| `GrowthTracker.tsx` | `src/` | FEATURE_OWNED | health | Yes | Health-only growth UI | domain, i18n, growth helper | Low |
| `HealthTimeline.tsx` | `src/` | FEATURE_OWNED | health | Yes | Health/Unified Timeline presentation owner | domain, device-store, media and timeline services, i18n | Medium |
| `growth-record.ts` | `src/` | FEATURE_OWNED | health | Yes | Used only by GrowthTracker | domain type | Low |
| `growth-record.test.ts` | `src/` | FEATURE_OWNED | health | Yes | Direct coverage for health helper | growth helper | Low |
| `HealthTimeline.test.tsx` | `src/components/` | FEATURE_OWNED | health | Yes | Direct Health Timeline integration coverage | shared timeline services, domain | Medium |
| `VetVisitPanel.tsx` | `src/` | FEATURE_OWNED | vet | Yes | Vet-only editor panel | domain, i18n | Low |
| `vet-report.ts` | `src/` | FEATURE_OWNED | vet | Yes | Vet summary generation and print boundary | domain timeline projection, i18n | Medium |
| `vet-report.test.ts` | `src/` | FEATURE_OWNED | vet | Yes | Direct Vet report regression coverage | vet report, domain types | Low |
| `EventCenterView.tsx` | `src/components/` | FEATURE_OWNED | events | Yes | Guardian Event Center presentation and local event workflow | domain, device-store, SharedMediaService, i18n | Medium |
| `EventCenterView.test.tsx` | `src/components/` | FEATURE_OWNED | events | Yes | Direct Event Center regression coverage | Event Center, SharedMediaService, domain | Medium |
| `App.tsx` | `src/` | SHARED_CORE | none | No | Owns IA routing and feature composition | four feature public APIs | Medium |
| `domain.ts` | `src/` | SHARED_CORE | none | No | Canonical cross-feature types and projections | many consumers | High |
| `device-store.ts` | `src/` | SHARED_CORE | none | No | Canonical local persistence and backup | many consumers | High |
| `App.css` | `src/` | DESIGN_SYSTEM | none | No | Monolithic shared style authority; splitting is outside Batch 1 | all live screens | Medium |
| `i18n/` | `src/i18n/` | PLATFORM | none | No | Seven-language canonical presentation foundation | all features | High |
| `AttachmentService.ts` | `src/services/` | SHARED_CORE | none | No | Used by Health and other media consumers | device-store/media | High |
| `SharedMediaService.ts` | `src/services/` | SHARED_CORE | none | No | Compatibility boundary used by Events and Visual Comparison | AttachmentService | High |
| `TimelineAggregationService.ts` | `src/services/` | SHARED_CORE | none | No | Used by Health, Case Journey, and Context services | domain/message types | High |
| `TimelineMessageService.ts` | `src/services/` | SHARED_CORE | none | No | Timeline presentation semantics shared with aggregation tests | timeline consumers | Medium |
| `notifications.ts` | `src/` | SHARED_CORE | none | No | Shared reminder/OS notification authority; explicitly excluded | domain/native adapter | High |
| Scanner/Motion/Vision/Comparison sources | protected research/hidden boundaries | RESEARCH | none | No | Explicit A2 exclusion | research lineages | High |

## Ownership result

- FEATURE_OWNED files moved: 11
- Public feature boundaries added: 4 `index.ts` files
- Batch files left `UNCLEAR`: 0
- Duplicated source-of-truth files created: 0
- Shared, platform, design-system, hidden, and research authorities moved: 0
