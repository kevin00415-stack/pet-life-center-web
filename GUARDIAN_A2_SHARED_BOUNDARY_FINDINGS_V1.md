# GUARDIAN A2 SHARED BOUNDARY FINDINGS V1

## 1. Does CareHomeView belong to `home/`?

**Finding: YES — FEATURE_OWNED.** It is the Today/Home dashboard presentation and is composed only by `App.tsx`. Its many callback props expose shared orchestration without owning storage, notifications, or routing. It belongs in Home, while `App.tsx`, domain, styles, assets, photo positioning, and Weather stay external authorities.

## 2. Is GuardianTodayService Home-owned or shared?

**Finding: HOME-OWNED, WITH SHARED DEPENDENCIES.** The service, model, types, and tests describe Today status/cards/actions only. No non-Home production consumer exists. It can live under Home, but `ObservationService` and observation types remain shared because Context/Insight services also use that boundary. The service is not newly wired into production by this Sprint.

## 3. Does PetEditor depend too heavily on domain.ts?

**Finding: NO immediate split required.** PetEditor consumes the canonical `Pet` type, which is a legitimate shared-domain dependency. Its more notable coupling is to shared `local-photo` and `photo-position`; both have non-Pets consumers, so moving or duplicating them would be incorrect. A future Core Boundary Sprint may define a Pet contract, but Batch 2A should not.

## 4. Does Reminder UI depend too heavily on notifications.ts?

**Finding: NO direct dependency.** ReminderEditor and ReminderCenter receive save/snooze/status behavior through callbacks. Native notification orchestration remains in `App.tsx` and `notifications.ts`. This separation is appropriate. App composition remains a recorded dependency, not a reason to move notification authority.

## 5. Can MemoriesPage be separated from SharedMediaService safely?

**Finding: YES.** MemoriesPage does not import SharedMediaService or AttachmentService. It prepares local photos, holds editor media state, and receives persistence callbacks from App/device-store. `local-photo` remains shared because Pets also uses it. No media authority was copied or moved.

## 6. Does Timeline UI/data ownership cross Journal and Health?

**Finding: YES — SHARED-CORE DECISION REQUIRED LATER.** HealthTimeline renders/aggregates health, reminder, abnormal-event, diary, photo, and video information. TimelineAggregationService is also consumed by Case Journey and Context services. Journal owns entry capture; Health owns its current timeline presentation; aggregation/data ownership is cross-feature. Batch 2A leaves Timeline services, domain projection, media services, and device-store unchanged. HQ should authorize a separate Core Boundary Sprint before any split.

## Remaining shared-boundary debt

- App remains the callback/orchestration hub for storage, notification, route, and modal flows.
- Domain holds feature types and shared recurrence/timeline projections.
- App.css owns mixed selectors across features.
- Assets remain centralized; moving them requires design-system ownership evidence.
- Home depends on the shared BottomNav `View` type; routing authority was intentionally not moved.
