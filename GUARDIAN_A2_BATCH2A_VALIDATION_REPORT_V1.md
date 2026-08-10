# GUARDIAN A2 BATCH 2A VALIDATION REPORT V1

## Per-feature gates

| Feature | TypeScript | Relevant tests | Route/reach contract | Production build | Diff check |
|---|---|---|---|---|---|
| Pets | PASS | 21/21 PASS | PASS | PASS | PASS |
| Reminders | PASS | 38/38 PASS | PASS | PASS | PASS |
| Journal | PASS | 54/54 PASS | PASS | PASS | PASS |
| Home | PASS | 21/21 PASS | PASS | PASS | PASS |

Per-feature test totals overlap on shared route/domain/storage tests and must not be summed as a full-suite total.

## Functional freeze

- Five-primary IA: unchanged
- Product copy meaning and button placement: unchanged
- Storage, notification, and media behavior: unchanged
- User-reachable `VERIFIED_LIVE`: remains 18
- Hidden feature status: unchanged
- Scanner: `RESEARCH_ONLY`
- Tracking: `PLANNED`
- Dead controls introduced: 0
- Duplicate source-of-truth: 0
- Package and lockfile: unchanged

## Final regression

| Gate | Result |
|---|---|
| Lint | PASS |
| TypeScript | PASS |
| Full Vitest suite | 33 files / 211 tests PASS |
| Production build | PASS (existing non-blocking chunk-size advisory only) |
| `git diff --check` | PASS |
| Dedicated 390 x 844 route/reach/back gate | Before 1/1 PASS; After 1/1 PASS |
| Five primary navigation controls | 5/5 present |
| Secret scan | PASS; 0 high-confidence credential/private-key signatures |

## Before / After 390 x 844 evidence

The Batch 1 base and Batch 2A candidate were started independently and exercised with the same clean-browser test. Each screen remained click-reachable, had no horizontal overflow, and returned through the normal user route. The resulting PNG hashes are byte-identical.

| Screen | Before = After | SHA-256 |
|---|---|---|
| Pet Editor | YES | `6FAB4B0326C3FD03B2AAEA0FB9CF30AE7BD4A9D6D15CBDBFE723B8FBB32707F6` |
| Today | YES | `5C2E0D08C21054D9090390DB4797040EE57D293377F90CB03AB0101D4D07995A` |
| Life | YES | `F2AADACA994C17A7DA16A4D0631FA0E518616811F55B2CCB5629655C0713A078` |
| Journal | YES | `7E6701EF5DE94AE7C3A98DBC76B05F6AE4FBCE5DB08CE4850A70F4E6EED5F843` |
| Reminder Center | YES | `33C11BC72E061FD2170F81BE1B6F605E7543E6E0AAE734BDA54F1DFCFA27221C` |

Evidence locations:

- `test-results/a2-batch2a-before-390x844/`
- `test-results/a2-batch2a-after-390x844/`
