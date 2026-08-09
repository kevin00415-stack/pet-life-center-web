# GUARDIAN P0 RELEASE GAP REPORT v1

Date: 2026-08-09  
Branch: `codex/guardian-p0-release-completion-v1`  
Worktree: `C:\Users\user\OneDrive\文件\毛孩生活專案\work\guardian-p0-release-completion-v1`

## Release identity gate

- Required baseline: `db06235979652b3f83b1dd02b1dc14a1d97c3909`
- Required Weather commit / branch head: `e07412e72923d38a04ec381de786f259b57bc795`
- Result: PASS. The Weather commit is a descendant of the baseline; the isolated release branch was created exactly from the Weather commit.
- Local Weather source worktree remained clean and unchanged.
- Remote preservation branch resolved to the same Weather SHA.
- Production `origin/main` was observed at `4cffddcc780cb37d7d1e3011293a7bad1f825246` and was not modified.
- Guardian App locale contract remains exactly `zh-TW`, `en-US`, `ja-JP`, and `ko-KR`, with 947 direct, populated keys per locale.

## Release inventory

| Surface | Classification | Release evidence / remaining gate |
|---|---|---|
| Startup and initial storage load | P0_READY | IndexedDB failures are contained; the App remains rendered and shows a localized persistent error instead of producing an unhandled rejection. |
| Home | P0_READY | Responsive Playwright coverage at 320, 390, 430, 768, and 1440. |
| Pet create/edit/delete | P0_READY | Local persistence and cascade deletion covered; legacy-named pets are no longer silently deleted. |
| Life Journal | P0_READY | Photo/video fields, immutable environment snapshot, locale-neutral new observation codes, legacy-record compatibility, save/reload E2E. |
| Media | P0_READY | Device backup includes embedded journal media, pet photos, voices, and shared media store; invalid embedded media is rejected before restore writes. Native camera/photo-picker verification remains an on-device gate. |
| Reminders | P0_READY | Canonical occurrence keys now survive reload for completed/late/skipped states; notification failure no longer reports a successful local save as failed. |
| Calendar | P0_READY | Date-range, repeat, completion, and missed-state unit coverage. |
| Growth | P0_READY | Create and in-place edit preserve record identity and creation time; save/edit/reload E2E included. |
| Vet records/report | P0_READY | Existing local reminder-backed visit model and report generation retained. Native share/print remains an on-device gate. |
| Backup/restore | P0_READY | Existing format and version unchanged; round-trip, clear-before-restore, malformed input, and rollback-on-write-failure tests pass. |
| Offline | P0_READY | Service worker now resolves shell, music, icons, and navigation fallback relative to its registration scope. Real installed-device airplane-mode validation remains required. |
| Weather unavailable path | P0_READY | Provider-neutral unavailable adapter, UNKNOWN snapshot, no fake zero, no precise coordinate persistence. |
| Live Weather provider | P1_DEFER | No provider was added. Production provider selection, commercial terms, attribution, and privacy boundary remain an HQ decision. |
| Location permissions | P0_READY | One-shot, user-initiated location only; Android permissions and iOS four-language purpose strings added. No background location. |
| Four-language App i18n | P0_READY | 947/947 direct keys in every official locale; localized notifications and medication units; locale-neutral Journal/Weather records. |
| Settings | P0_READY | Four-locale selector type corrected; storage/notification failures localized. |
| Legal / privacy | P0_NEEDS_FIX | BLOCKER. Only a Traditional-Chinese draft exists; operator identity, contact/support URL, approved Terms, Weather/location disclosure, and localization policy are incomplete. |
| PWA packaging | P0_READY | Portable relative manifest URLs, scoped service worker, icons present, offline music pre-cache tests. Device install/update verification remains required. |
| Notifications | P0_READY | Just-in-time permission path retained; four-language native notification copy; Android notification/exact-alarm declarations retained. Real-device scheduling is pending. |
| Storage and recovery | P0_READY | No silent seed deletion; shared voice references protected; failed restore rolls back the prior snapshot. |
| Destructive actions | P0_READY | Pet cascade is transactional for IndexedDB stores; reminder cancellation is best-effort and no longer blocks local deletion. |
| Mobile/accessibility | P0_READY | Automated no-horizontal-overflow/no-clipped-controls checks, 320/390/430, Japanese/Korean, focusable controls, and 200% candidate. Manual VoiceOver/TalkBack remains required. |
| Community | P1_DEFER | Removed from P0 navigation and routing; source remains preserved and untouched for a later approved sprint. |
| Senior / manual visual comparison / relaxation | P1_DEFER | Existing preserved surfaces remain classified outside the strict P0 inventory. HQ should confirm whether they stay visible in the release candidate. |
| Future/AI/Research services | RESEARCH_ONLY | Not expanded or connected to a production provider in this sprint. |

## Required journeys

| Journey | Result | Evidence |
|---|---|---|
| A. First launch → pet → Home → Journal → restart | PASS | Playwright creates a pet, saves a Journal record with UNKNOWN environment, reloads, and confirms persistence. |
| B. Reminder persists; complete/late/skip; restart semantics | PASS (logic/storage) | Canonical occurrence-key tests plus IndexedDB reminder persistence. Native snooze delivery remains an on-device gate. |
| C. Photo/video persists and delete remains consistent | PASS (unit/storage) | Backup round-trip and Journal media storage tests. Native picker and OS memory-pressure validation remain on-device gates. |
| D. Growth save → edit → reopen | PASS | Pure identity-preservation tests and 390 px English Playwright save/edit/reload flow. |
| E. Vet save → evidence → reopen | PASS (storage model) | Visit details remain reminder-backed and backup-compatible. Native attachment/share validation remains on-device. |
| F. Complete backup → restore without loss | PASS | Existing format retained; all IndexedDB stores and embedded binary data round-trip; rollback tests pass. |
| G. Four locales → restart → data unchanged | PASS | 947-key contract, locale-neutral data tests, and Playwright in all four App locales. |
| H. Weather unavailable → startup/Journal UNKNOWN | PASS | No provider or fake values; UNKNOWN snapshot is persisted and displayed after reload. |

## Bugs fixed

1. Removed a load-time rule that silently deleted pets named/id-matched as legacy seeds.
2. Protected voice clips still referenced by another pet during pet deletion.
3. Unified reminder completion/late/skip persistence on the canonical occurrence key.
4. Corrected the unreachable low-stock transition condition and made native scheduling best-effort after local persistence.
5. Localized test, care, snooze, and low-stock notifications in all four App locales.
6. Replaced newly stored translated medication units and Journal observation values with locale-neutral codes while retaining legacy display compatibility.
7. Contained startup IndexedDB failures and removed unhandled initial refresh rejection.
8. Removed deferred Community navigation from the P0 release route set.
9. Made PWA manifest/service-worker paths portable to subpath hosting.
10. Added Android location/notification permission declarations, disabled unapproved Android cloud backup, and added iOS camera/location purpose strings with four-language localization.
11. Added in-place Growth record editing without changing record identity or backup shape.
12. Moved Playwright evidence to ignored test output so release validation cannot overwrite tracked baseline evidence.

## Severity register

### BLOCKER — approved legal and privacy package missing

- Problem: `PRIVACY_POLICY_zh-TW.md` is explicitly a draft, omits finalized operator/contact/support details, and does not yet contain the complete approved Weather/location/camera disclosure. No approved Terms package or four-language legal policy exists.
- Blocked journey: store submission, informed permission/legal review, and public support/privacy URL verification.
- Minimum fix: Guardian HQ/legal supplies approved canonical Terms and Privacy content, operator identity, support contact/URL, required locales, effective date, and approval to expose them in App/store metadata.
- Expected files: legal source documents, App legal entry/links, and release/store documentation. Exact files must follow the approved legal delivery.
- Risk if ignored: store rejection, incomplete consent disclosure, and legal/privacy misrepresentation.
- Action in this sprint: STOPPED. No machine-authored legal language was invented.

### HIGH — native device release gates remain

- Problem: Windows validation cannot prove iOS permission dialogs, Android exact-alarm behavior, notification delivery after process termination, native camera/photo selection, safe-area behavior, installed PWA update, or native share/print.
- Minimum fix: execute the existing device runbook on target iOS and Android versions and archive evidence.
- Risk: web tests may pass while OS integration fails.

### HIGH — P1 visibility decision

- Problem: Senior Care, manual Visual Comparison, and Relaxation are existing visible surfaces but are classified outside the strict P0 inventory.
- Minimum fix: HQ explicitly approves their inclusion or authorizes a release flag/hide change before the candidate is sealed.
- Risk: accidental P1 scope in the P0 release.

### MEDIUM — production Weather remains intentionally unavailable

- Problem: the production adapter is intentionally neutral/unavailable until vendor and privacy approval.
- Minimum fix: separate approved provider-adapter sprint; no change is required for the safe unavailable fallback.
- Risk: Weather UI remains unavailable rather than showing live conditions.

### LOW — non-blocking performance debt

- Production App chunk: approximately 767.74 kB minified / 228.89 kB gzip.
- The warning is non-blocking under the current release-first instruction. No architecture/code-splitting refactor was performed.

## Validation summary

- `git diff --check`: PASS.
- Lint (`oxlint`): PASS, zero warnings after fixes.
- Type check (`tsc -b`, executed by Build): PASS.
- Build (`vite build`): PASS with the logged non-blocking chunk warning.
- Targeted P0/Weather/i18n/release tests: PASS.
- Full Vitest: PASS, 32 test files / 190 tests.
- Playwright Public Website: 7/7 PASS using a controlled external preview process.
- Playwright App priority surfaces: 7/7 PASS using a controlled external preview process; the final Growth create/edit/reload and Journal UNKNOWN/reload additions passed in the 390 px English project.
- Playwright GitHub Pages subpath check: 1/1 PASS at `/pet-life-center-web/`.
- Viewports/locales represented: 320 zh-TW, 390 en-US, 430 ja-JP, 430 ko-KR, 390 zh-TW at 200% candidate, 768 zh-TW, 1440 en-US.
- Secret scan: PASS for common committed credential/private-key signatures.
- Conflict-marker scan: PASS.

## Release decision

Engineering closure is suitable for continued release validation, but production/store release is **NO-GO** until the legal/privacy BLOCKER is resolved and native-device gates are signed off. No commit, push, merge, dependency installation, provider integration, backup-format change, or storage-schema change was performed by this sprint.
