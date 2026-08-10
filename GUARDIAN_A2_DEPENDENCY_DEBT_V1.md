# GUARDIAN A2 DEPENDENCY DEBT V1

This Batch deliberately records cross-feature dependencies instead of moving or duplicating them.

| Authority | Current consumers relevant to Batch 1 | Classification | A2 action | Remaining debt / prerequisite |
|---|---|---|---|---|
| `App.tsx` | Calendar, Health, Vet, Events | SHARED_CORE | Import public feature APIs only; do not move | Composition remains centralized until an approved router/composition phase. |
| `domain.ts` | all four features plus the rest of App | SHARED_CORE | Leave canonical | Split only after type ownership and projection contracts are approved; never copy types. |
| `device-store.ts` | Health media, Events media, App persistence | SHARED_CORE | Leave canonical | Local-data phase must preserve backup schema, isolation, and migration behavior. |
| `App.css` | all four feature screens and other App screens | DESIGN_SYSTEM | Leave canonical | CSS ownership is mixed. A future approved design-system extraction needs selector-level evidence and visual regression. |
| `i18n/` | all four features | PLATFORM | Leave canonical | Future platform move must preserve seven-locale key parity and imports. |
| `AttachmentService` | Health timeline and other media flows | SHARED_CORE | Leave canonical | Define a stable media public API before any feature-specific adapter split. |
| `SharedMediaService` | Events, Visual Comparison, attachment compatibility tests | SHARED_CORE | Leave canonical | Cannot be owned by Events while hidden Visual Comparison depends on it. |
| `TimelineAggregationService` | Health, Case Journey, Context Engine/Snapshot | SHARED_CORE | Leave canonical | Needs a core timeline contract before relocation. |
| `TimelineMessageService` | Health and timeline aggregation | SHARED_CORE | Leave canonical | Presentation/domain boundary needs explicit approval. |
| `notifications.ts` | reminders, snooze, low-stock behavior | SHARED_CORE | Untouched | Reminder/Notification is Batch 2 and requires native scheduling regression. |

## Guardrails verified

- No shared authority was copied into a feature folder.
- No import reaches into another feature's private file.
- No package or lockfile change was needed.
- No functional, IA, button, hidden-feature, Scanner, or Tracking status change was made.
