# GUARDIAN P0 DATA TRUST VALIDATION v1

## Candidate identity

- Parent runtime base: `19ce7bf559624d2436e2c198811d532b70c79d7f`
- A2-C audit evidence: `98bec97657a51d2bbadcd1c296c6b8ca74f1e5d8`
- Branch: `codex/guardian-p0-data-trust-timeline-integration-v1`
- Scope: backup/restore integrity and Journal Timeline integration only

## Acceptance evidence

| Gate | Result |
|---|---|
| Targeted backup + timeline tests | PASS, 2 files / 33 tests |
| Full unit/integration suite | PASS, 33 files / **216 tests** (`--testTimeout=15000`) |
| Production build | PASS, Vite 8.1.5, 4,632 modules transformed |
| Lint | PASS |
| TypeScript | PASS |
| `git diff --check` | PASS |
| 390 x 844 browser flow | PASS, 1 scenario |
| Horizontal overflow in captured states | PASS, <= 1 px |
| Dependency installation | None |
| Package / lockfile change | None |
| Shared-core move | None |

The production build retains the pre-existing bundle-size advisory for a JavaScript chunk above 500 kB. It is non-blocking and outside this targeted sprint.

One default-timeout full run completed 215 assertions and timed out only in the unrelated i18n duplicate-key scan at 5.152 seconds against its 5-second limit. The immediately repeated full suite with a command-only 15-second timeout passed 216/216; that same i18n assertion completed in 0.833 seconds. No source or test configuration was changed to obtain the pass.

## Required test mapping

| Requirement | Evidence |
|---|---|
| Backup includes every authorized V1 dataset | Seven-family v6 contract and round-trip test |
| Restore returns same dataset contents | IDs and Abnormal Event content asserted after restore |
| Old backup compatibility | v5 decode plus restore preserving unrepresentable current Abnormal Events |
| Corrupted backup fail-closed | Malformed v6 event collection rejected with prior DB/local data intact |
| Partial restore failure rollback | Injected write failure after clear restores prior DB and local-event snapshot |
| Journal appears in Timeline | Service and rendered component assertions; browser evidence |
| No duplicate Timeline entries | Duplicate Memory input produces one event/card |
| Health records unchanged | Non-memory aggregation output equals baseline; Growth browser flow passes |
| Existing tests remain PASS | 216 / 216 PASS |

## Screenshots

- [Backup / Restore UI](docs/evidence/p0-data-trust-timeline-v1/01-backup-restore-ui-390x844.png)
- [Journal record created](docs/evidence/p0-data-trust-timeline-v1/02-journal-record-created-390x844.png)
- [Unified Timeline with the same Journal record](docs/evidence/p0-data-trust-timeline-v1/03-unified-timeline-journal-390x844.png)
- [Existing Health / Growth behavior preserved](docs/evidence/p0-data-trust-timeline-v1/04-health-timeline-preserved-390x844.png)

Final SHA and final clean status are recorded in the handoff report after the preservation commit.
