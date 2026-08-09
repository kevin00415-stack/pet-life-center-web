# Guardian Release Integration Baseline v1 Report

Date: 2026-08-09

## Identity and boundary

- Exact base: `4cffddcc780cb37d7d1e3011293a7bad1f825246`
- Integration branch: `codex/guardian-release-integration-baseline-v1`
- Private target: `kevin00415-stack/guardian-app-preservation`
- Boundary: release-integration candidate only; not production `main`, not deployed
- Excluded: GDL, Future Lab, Motion/Vision research, Website V2, Project F, seven-language expansion, and unapproved visual variants

## Integrated authoritative inputs

1. Stability `d95c0548dfd8427adae0aaff27a605050274cd19`
2. Four-language preservation `7ace4303cf4104383ecb43e1238cd919f0625a64`
3. App/Public Website locale decoupling `a182666e70b88b93bd96127cbf1db5f17ad14f45`

They were applied in that order. Stability and Locale produced no cherry-pick conflict.

## Data-safety decisions

### `device-store.ts`: Stability selected

The Stability implementation is retained unchanged. Compared with the other candidates, it provides the strongest verified behavior:

- keeps IndexedDB name `maohai-local-care`, schema version 5, and the `media` store;
- upgrades additively and does not recreate existing stores;
- waits for both IDB requests and transaction completion/abort;
- deletes pet-owned reminders, voice clips, memories, growth records, and media in one transaction;
- validates the complete backup payload before destructive writes;
- snapshots every store before restore, clears and restores as a transaction set, and restores the previous snapshot after a failed write;
- accepts older reminder-only backups and keeps optional persisted fields backward-compatible.

Jules changes only the backup number to version 6 for the excluded cover-editor `coverDisplay` field. Decision: `DEFER`.

The upstream-gone variant would lower the database version to 3, remove the media store and media backup, omit voice/media cleanup, and replace snapshot rollback with additive writes. Decision: `REJECT`.

Mandatory tests cover existing data load, create, update, delete, backup, restore, additive migration, malformed input before writes, and injected mid-restore failure rollback.

### `domain.ts`: canonical schema retained

Stability does not alter `domain.ts`. Jules adds optional cover-editor display fields, but the feature and visual design are excluded. The upstream-gone domain is an older variant that removes current fields. No domain change is integrated, avoiding persisted-data schema regression.

### `App.tsx` and `MemoriesPage.tsx`

The baseline keeps the intentional canonical App shell plus Stability lifecycle/failure handling and Locale integration. No complete Jules/upstream/GDL/Future App variant is selected. `MemoriesPage.tsx` remains the Stability version; cover-editor and unapproved Home changes are excluded.

## Selective P0 triage

### Jules preservation

| Feature | Decision | Reason |
| --- | --- | --- |
| Startup recovery | `DEFER` | Depends on new recovery UI and translation keys absent from the authoritative 911-key four-language contract; visual approval is also pending. |
| Error boundary | `DEFER` | Its fallback depends on the deferred recovery UI/i18n contract. |
| Service-worker update UI | `DEFER` | Adds zh-TW/en-US-only update strings and user-visible UI; four-language parity and owner visual approval are missing. |
| Offline recovery SW variant | `DEFER` | Coupled to the deferred explicit-update flow; it must be validated as a complete PWA change. |
| Device persistence | `DEFER` | The only additive change is backup v6/`coverDisplay`, tied to the excluded cover editor. |

No Jules branch or `App.tsx` was merged wholesale.

### Upstream-gone preservation

| Feature | Decision | Reason |
| --- | --- | --- |
| Legal Terms | `DEFER` | Traditional-Chinese-only legal content, English marked pending, and named owner/operator/contact content require explicit HQ/legal approval before release integration. |
| Storage variant | `REJECT` | Regresses DB/media/rollback behavior relative to Stability. |
| Mobile photo crop lineage | `SKIP_DUPLICATE` | Source commit `64a98c8490d14e6df9b52c6336e4829f7e25c1e7` is already an ancestor of the exact production base. |
| Release validation tooling | `DEFER` | Candidate preflight omits configured Playwright execution and the report command writes generated output; tooling should be integrated separately without weakening dependency declarations. |

No upstream-gone i18n file is imported over the authoritative Locale lineage.

## Locale hard gate

- App locales: exactly `zh-TW`, `en-US`, `ja-JP`, `ko-KR`
- Public Website locales: exactly `zh-TW`, `en-US`
- Dictionary contract: 911 direct keys per App locale
- Dictionary blobs remain identical to the authoritative `a182666...` lineage
- Locale parity, purity, switching, formatting, and Public Website isolation tests pass

## Validation evidence before final commit

- Stability + Locale checkpoint: lint PASS; TypeScript PASS; production build PASS; 7 files / 58 tests PASS
- Strengthened device-store gate: 1 file / 15 tests PASS
- Full suite: 26 files / 147 tests PASS
- Production build: PASS; existing chunk-size warning only
- No dependency installation or lockfile modification

Final validation is rerun against the exact committed baseline SHA before private push.

## Changed-file boundary

Before this report, 29 files differed from the exact base: Stability source/report files plus the authoritative i18n and Public Website locale-decoupling files. This report and the strengthened device-store tests are the only baseline-authored additions.

## Remaining decisions before production release

- obtain HQ/legal approval and a complete localization policy for Legal Terms;
- decide whether recovery/SW update UX may expand the locked 911-key contract, then obtain visual approval;
- integrate release tooling separately with an actual Playwright gate;
- production merge, deployment, Weather, and all excluded research/design work remain unauthorized.

These are production-release decisions, not preservation or baseline-assembly blockers.
