# GUARDIAN TIMELINE INTEGRATION v1

## Finding and correction

`TimelineAggregationService` already owned the cross-feature Memory projection, but `HealthTimeline` supplied `memories: []`. The smallest safe correction is now in place:

1. `App` supplies its existing authoritative `memories` state to `HealthTimeline`.
2. `HealthTimeline` supplies those records to the unchanged `TimelineAggregationService` location.
3. The aggregator filters memories by active pet and de-duplicates repeated input IDs.

No service, domain, device-store, App shell or feature folder moved.

## Timeline sources

| Product source | Projection category | Before runtime UI | After runtime UI | Semantic boundary |
|---|---|---:|---:|---|
| Pet profile | Homecoming / Birthday | Yes | Yes | Life milestone |
| Journal text | Diary | **No: caller passed empty array** | Yes | Ordinary life observation, never medical |
| Journal photo | FavoritePhoto | **No** | Yes | Life/media memory |
| Journal video | FavoriteVideo | **No** | Yes | Life/media memory |
| Growth / Weight | Weight | Yes | Yes | User-entered health measurement |
| Guardian Abnormal Event | HealthEvent | Yes | Yes | Observation only; not diagnosis |
| Reminder / Care | Medication, Vaccination or reminder status | Yes | Yes | Care activity |
| Vet data | Reminder-backed care event where applicable | Yes | Yes | Existing behavior unchanged |
| Senior Care | SeniorCare | No active V1 caller | No active V1 caller | NOT_V1_SCOPE |
| Visual Comparison | FavoritePhoto comparison | No active V1 caller | No active V1 caller | NOT_V1_SCOPE |

## Integrity guarantees

- A Journal record retains `sourceType: memory` and its Diary/Photo/Video category.
- Ordinary memories are not converted into `health` events.
- One memory ID creates at most one timeline event even if a caller supplies a duplicate reference.
- Adding Journal input does not mutate or replace existing non-memory events; the test compares the non-memory projection byte-for-byte at object level.
- Clicking a memory timeline card continues to route to the existing Journal surface.

## 390 x 844 evidence

- [Journal record created](docs/evidence/p0-data-trust-timeline-v1/02-journal-record-created-390x844.png)
- [The same Journal record appears once in Unified Timeline](docs/evidence/p0-data-trust-timeline-v1/03-unified-timeline-journal-390x844.png)
- [Existing Growth / Health Timeline behavior preserved](docs/evidence/p0-data-trust-timeline-v1/04-health-timeline-preserved-390x844.png)

