# GUARDIAN A2 VALIDATION REPORT V1

## Per-feature gates

| Feature | TypeScript | Relevant tests | Route contract | Production build | Diff check |
|---|---|---|---|---|---|
| Calendar | PASS | 29/29 PASS | PASS | PASS | PASS |
| Health | PASS | 17/17 PASS | PASS | PASS | PASS |
| Vet | PASS | 12/12 PASS | PASS | PASS | PASS |
| Events | PASS | 38/38 PASS | PASS | PASS | PASS |

The counts above are intentionally scoped per gate and overlap on shared route/domain contract tests; they are not summed as a full-suite total.

## Functional freeze

- User-facing UI and IA: unchanged
- User-reachable `VERIFIED_LIVE`: unchanged at 18
- Hidden feature decisions: unchanged
- Scanner: `RESEARCH_ONLY`
- Lost Pet / BLE / GPS / Tracking Partner: `PLANNED`
- Dead controls introduced: 0
- Package and lockfile: unchanged
- Final RC and production main: untouched

## Final regression

| Gate | Result |
|---|---|
| Lint | PASS |
| TypeScript | PASS |
| Full unit suite | 33 files / 211 tests PASS |
| Production build | PASS; existing non-blocking chunk-size warning only |
| 390 × 844 navigation/reach/back | PASS |
| Today / Life / Health / Guardian / More | PASS |
| Dead controls | 0 |
| Secret scan | 0 |
| `git diff --check` | PASS |

## 390 × 844 Before / After evidence

Before evidence is the approved A1-B evidence under `work/guardian-a1b-navigation-v1/test-results/playwright/a1b-390x844/`. After evidence is under this worktree's `test-results/playwright/a2-after-390x844/`.

| Screen | Before file | After file | SHA-256 equality |
|---|---|---|:---:|
| Today | `mobile-390-en-US-03-care-home.png` | `mobile-390-en-US-03-care-home.png` | Exact match |
| Health | `mobile-390-en-US-08-health.png` | `mobile-390-en-US-08-health.png` | Exact match |
| Guardian | `mobile-390-en-US-10-guardian.png` | `mobile-390-en-US-10-guardian.png` | Exact match |

The three required screens are byte-for-byte identical before and after consolidation. This supports the functional-freeze claim; it does not replace the click/reach/back test, which also passed.
