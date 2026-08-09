# GUARDIAN FINAL RELEASE GATE REPORT v1

Report date: 2026-08-10
Worktree: `C:\Users\user\OneDrive\文件\毛孩生活專案\work\guardian-p0-release-completion-v1`
Branch: `codex/guardian-p0-release-completion-v1`
Base lineage: `e07412e72923d38a04ec381de786f259b57bc795`
Current HEAD: `9a0de87b9e1f87e69064387ce9d4ec6b72a537a7`
Git status: a concurrent external workflow created `9a0de87` at 2026-08-09 23:42:43 and the local `app-preservation/codex/guardian-p0-release-completion-v1` tracking ref points to the same SHA. This agent did not issue that commit or push.

## Final verdict

`LEGAL_REVIEW_REQUIRED` / `REGISTRATION_PENDING`

Engineering automation is green at the test-case level. Guardian HQ has designated 瑪哈爾科技有限公司 as the planned Guardian operator, but the entity remains under company formation／registration and must not be represented as a completed legally registered entity. Release v1 is not legally or operationally releasable until registration is complete, Guardian HQ supplies the official company/contact information, approves the final legal package, and completes physical-device validation.

## Strict P0 feature list

- Local-first startup and local persistence without mandatory sign-in.
- Multi-pet profile create, edit and confirmed deletion.
- Home／Today care context and four-item release navigation.
- Life Journal with text, selected photos/video and immutable environment snapshot.
- Weather context UI with honest unavailable／UNKNOWN fallback; no production Weather provider.
- Reminders for medication, feeding, vet, vaccine and daily care; completion, late, skip and snooze state.
- Local notification scheduling and on-device diagnostics.
- Health timeline, growth/weight create-edit-delete and veterinary summary.
- Guardian Event Center for abnormal-event recording.
- Full local JSON backup/export and confirmed restore/import with rollback protection.
- Offline/PWA shell and portable hosting-subpath support.
- Four App locales only: `zh-TW`, `en-US`, `ja-JP`, `ko-KR`; 947-key parity retained.

## Deferred / hidden from strict P0

The following source is preserved but is no longer imported, routed, linked, aggregated into visible release timelines, or exposed from strict P0 navigation:

- Senior
- Visual Comparison
- Relaxation
- Community

The release UI also has no Motion research, Vision research, Project F, Future Lab or Marketplace route/entry. No source was destructively deleted.

## Legal package status

| Artifact | Status | File |
|---|---|---|
| Privacy Policy | Factual engineering draft complete; not legally final | `PRIVACY_POLICY_zh-TW.md` |
| Terms of Use | Factual engineering draft complete; not legally final | `TERMS_OF_USE_zh-TW.md` |
| Permission Disclosure Matrix | Engineering draft complete | `docs/GUARDIAN_PERMISSION_DISCLOSURE_MATRIX_V1.md` |
| Apple App Store Privacy Disclosure | Draft complete; submission answers pending | `docs/GUARDIAN_APP_STORE_PRIVACY_DISCLOSURE_DRAFT_V1.md` |
| Google Play Data Safety | Draft complete; submission answers pending | `docs/GUARDIAN_GOOGLE_PLAY_DATA_SAFETY_DRAFT_V1.md` |
| Physical-device checklist | Prepared; no fabricated results | `docs/GUARDIAN_REAL_DEVICE_VALIDATION_CHECKLIST_V1.md` |

## Planned operator and unresolved legal fields

Planned operator: 瑪哈爾科技有限公司.

Registration status: `REGISTRATION_PENDING`.

Privacy Policy / Terms status: `LEGAL_REVIEW_REQUIRED`.

Every unresolved legal field continues to use the exact placeholder `HQ_OPERATOR_INFO_REQUIRED`. HQ must supply and approve:

1. Completed company registration and official registration number／統一編號.
2. Registered address, business address and legal representative.
3. Privacy contact, legal Email, customer-service phone and support contact details.
4. Applicable jurisdiction and consumer-law language.
5. Official English legal company name, effective date and notice method.
6. Production hosting/CDN identity, logging and retention statement.
7. Published policy and support URLs.
8. Age/guardian-consent policy where required.
9. Final liability, termination and dispute language reviewed for launch regions.

No registration number, address, legal representative, email, phone, privacy contact, jurisdiction, official English legal company name, Weather provider, data sharing or medical claim was invented. This update does not alter Guardian product ownership, copyright ownership, repository/GitHub ownership, existing IP ownership, or Apple/Google developer identity.

## Actual privacy boundary

- Pet profiles, reminders, Journal, growth, photos, video and voice recordings are device-local by default.
- Release v1 has no Guardian cloud backup, cloud AI, Guardian analytics SDK, advertising SDK or production Weather provider.
- Current location is user initiated, foreground only and transient. Life Journal rejects precise coordinate fields.
- Environment snapshots store locale-neutral technical data and are immutable; unavailable data remains `UNKNOWN`, never fake zero values.
- User export/share is explicit; complete backups may contain sensitive media and recordings.
- Static hosting/CDN requests and the existing Google Fonts request may expose standard request metadata to those providers. Provider/legal classification remains unresolved.

## Apple privacy disclosure status

Draft mapping distinguishes device-local access, network transmission, provider processing and Guardian server collection. Local pet/Journey/media/location data is not automatically transmitted to Guardian in Release v1. Final App Store Connect answers remain blocked by operator/hosting details, provider classification and inspection of the final archived binary/privacy manifests.

Status: `LEGAL_REVIEW_REQUIRED`; planned operator registration: `REGISTRATION_PENDING`.

## Google Play Data Safety status

Draft mapping records device-local processing without claiming the App does not access data. Approximate location, selected media and microphone access are function-specific and not automatically transmitted to Guardian. Final Data Safety answers remain blocked by operator/hosting details, Google Fonts/provider classification, exact-alarm policy confirmation and final AAB inspection.

Status: `LEGAL_REVIEW_REQUIRED`; planned operator registration: `REGISTRATION_PENDING`.

## Permission status

- Android location minimized to `ACCESS_COARSE_LOCATION`; no fine or background location.
- No Android broad photo/video library permission; system picker/file chooser retained.
- Microphone and notifications remain declared for user-triggered functions.
- Android exact-alarm access remains for care reminder timing and requires Play policy/physical-device confirmation.
- iOS When-In-Use location, camera, selected photo-library and microphone purpose strings exist in English, Traditional Chinese, Japanese and Korean.
- Unused iOS background-audio capability removed.
- Permission denial paths preserve core Local-first use.

Configuration/source status: PASS.
Physical prompt/revocation status: `REAL_DEVICE_VALIDATION_PENDING`.

## Physical-device status

- iPhone physical device: `REAL_DEVICE_VALIDATION_PENDING`.
- Android/Samsung physical device: `REAL_DEVICE_VALIDATION_PENDING`.

No real-device PASS result is claimed. The required checklist contains 25 exact cases per platform, including fresh install, media, microphone, notification allowed/denied, current location allowed/denied, Weather unavailable, offline Journal, backup/restore, four locales, Japanese/Korean layout, background/foreground, reboot, persistence and destructive confirmation.

## Engineering validation

| Gate | Result |
|---|---|
| Lint | PASS |
| TypeScript | PASS |
| Production Build | PASS |
| Full Vitest | PASS — 32 files / 191 tests |
| P0/permission targeted tests | PASS — 4 files / 40 tests |
| Playwright Website | 7/7 test cases PASS |
| Playwright App | 7/7 test cases PASS after replacing load-event-sensitive reload/click waits |
| i18n parity | PASS — exactly four locales, 947 direct keys each |
| Device-store / backup / rollback | PASS within full and targeted Vitest |
| Life Journal / environment snapshot | PASS within full Vitest and App E2E |
| Permission fallback source contracts | PASS |
| Git diff check | PASS |
| Conflict marker scan | PASS |
| Common secret signature scan | PASS |

### Playwright runner note

All Website and App test cases reported `ok`. On this Windows runner, Playwright's managed Vite web server did not exit after completing cases; the outer command therefore timed out during teardown. Port 4318 was confirmed released after each run. This is recorded as a test-infrastructure warning, not converted into a clean process exit.

## Build warning

Production bundle: approximately 694.37 kB minified / 214.86 kB gzip. Vite still reports a chunk larger than 500 kB. This remains non-blocking performance debt under the release-first instruction; no architectural code-splitting work was performed.

## Exact remaining blockers

### BLOCKER — Legal identity and approval

- Planned operator 瑪哈爾科技有限公司 remains `REGISTRATION_PENDING`; unresolved official company/contact fields remain `HQ_OPERATOR_INFO_REQUIRED`.
- Privacy Policy and Terms are drafts, not approved effective legal documents.
- Apple and Google forms have not been reviewed/submitted against final signed artifacts.

### BLOCKER — Physical-device evidence

- No iPhone physical-device evidence.
- No Android/Samsung physical-device evidence.
- Notification delivery, exact alarm, system pickers, microphone, permission revocation, reboot persistence and native offline behavior cannot be marked PASS from browser automation.

### HIGH — Store/provider decisions

- Hosting/CDN identity and logging/retention statement unresolved.
- Google Fonts request-metadata treatment unresolved.
- Android exact-alarm Play policy eligibility unconfirmed.

### NON-BLOCKING — Test runner teardown

- Windows Playwright web-server teardown hangs after all cases complete; no listener remains afterward.

## Git decision and concurrent-state audit

The instruction authorizes a commit/push to the private preservation repository only **if validated**. Legal identity/approval and both physical-device gates remain unresolved, so this agent did not execute commit or push.

During final validation, HEAD changed externally from `e07412e` to `9a0de87` and the branch acquired upstream `app-preservation/codex/guardian-p0-release-completion-v1`. Reflog records:

- `9a0de87 HEAD@{2026-08-09 23:42:43 +0800}: commit: chore(release): preserve Guardian P0 completion v1`

The local remote-tracking ref also resolves to `9a0de87`, indicating private preservation occurred through another concurrent process. A live `ls-remote` confirmation was attempted but GitHub was unreachable from the current sandbox. No amend, additional commit, push, merge or production-main operation was performed after detecting this state change.

The final Playwright wait fix and this Final Gate Report remain uncommitted pending Guardian HQ review.
