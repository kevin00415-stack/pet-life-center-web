# Guardian Four-Language i18n Preservation Report

Date: 2026-08-09

Source base: `4cffddcc780cb37d7d1e3011293a7bad1f825246` (`origin/main` at audit time)

Candidate source: `C:\Users\user\OneDrive\文件\毛孩生活專案\work\pet-life-center-web-future-lab\src\i18n`

Preservation branch: `codex/guardian-i18n-four-language-preservation-v1`

## Result

The Guardian App i18n layer is preserved for exactly these locale IDs:

- `zh-TW`
- `en-US`
- `ja-JP`
- `ko-KR`

The authoritative count derived from the parsed TypeScript dictionaries is **911 direct keys per locale**. The earlier numeric claims were not used as evidence.

## Source audit

The canonical base contains `zh-TW` and `en-US` dictionaries with 811 keys each. The candidate contains 911 keys in each of the four target dictionaries.

| Locale | Base keys | Candidate keys | Missing vs candidate canonical | Extra vs candidate canonical | Empty | Duplicate properties | Placeholder errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| zh-TW | 811 | 911 | 0 | 0 | 0 | 0 | 0 |
| en-US | 811 | 911 | 0 | 0 | 0 | 0 | 0 |
| ja-JP | not committed | 911 | 0 | 0 | 0 | 0 | 0 |
| ko-KR | not committed | 911 | 0 | 0 | 0 | 0 | 0 |

Relative to the canonical base, zh-TW and en-US each add the same 100 canonical keys. Existing en-US values are unchanged. zh-TW also fixes one existing value:

- `yearsAndMonthsUnit`: `歲 {months} 個月` → `{years} 歲 {months} 個月`

The 100 added keys are:

`seoTitle`, `seoDescription`, `settingsPageEyebrow`, `settingsLanguageEyebrow`, `settingsThemeEyebrow`, `settingsLocalDataEyebrow`, `settingsReminderCheckEyebrow`, `settingsVetShareEyebrow`, `settingsBackupEyebrow`, `settingsDeviceAcceptanceEyebrow`, `petAvatarAlt`, `eventPendingPreviewAlt`, `eventEvidencePhotoAlt`, `comparisonLeftPreviewAlt`, `comparisonRightPreviewAlt`, `comparisonPastAlt`, `comparisonPresentAlt`, `comparisonFullscreenAlt`, `calendarEyebrow`, `calendarDailyEyebrow`, `vetVisitEyebrow`, `growthEyebrow`, `growthRecordEyebrow`, `reminderEditorEyebrow`, `relaxBackAria`, `relaxEyebrow`, `relaxTitle`, `relaxSourceError`, `relaxLoading`, `relaxOfflineReady`, `relaxNowPlaying`, `relaxProgressAria`, `relaxPreviousTrack`, `relaxPause`, `relaxPlay`, `relaxNextTrack`, `relaxLoadFailure`, `relaxReload`, `relaxCareAlertActive`, `relaxBackgroundReady`, `relaxReadingMusic`, `relaxTrackReady`, `relaxSleepTimerEyebrow`, `relaxSleepTimerTitle`, `relaxMinutes`, `relaxNoTimer`, `relaxVolume`, `relaxPlaylistEyebrow`, `relaxPlaylistTitle`, `relaxTapToPlay`, `relaxPlayTrackAria`, `relaxPlaying`, `relaxDirectPlay`, `relaxSafety`, `relaxAlbum`, `relaxArtist`, `relaxTrackCrystal`, `relaxTrackForest`, `relaxTrackOcean`, `communityGroupEyebrow`, `communityNewPostEyebrow`, `seniorPassportEyebrow`, `reminderCenterEyebrow`, `communityCenterEyebrow`, `vetVisitsEyebrow`, `petProfileEyebrow`, `memoriesEyebrow`, `memoriesNewEyebrow`, `communityTopic1Title`, `communityTopic2Title`, `communityTopic3Title`, `communityTopic4Title`, `communityTopic5Title`, `communityTopic6Title`, `communityTopic7Title`, `communityTopicDescription`, `communityModeratorName`, `communityBroadcastHospital`, `communityBroadcast1`, `communityBroadcast2`, `communityBroadcast3`, `communityEvent1`, `communityEvent2`, `communityEvent3`, `communityEvent4`, `communityEventSummary`, `communitySampleAuthor`, `communitySamplePostTitle1`, `communitySamplePostTitle2`, `communitySamplePostContent1`, `communitySamplePostContent2`, `timelineEmotionGeneric`, `notificationTestTitle`, `notificationTestBody`, `notificationReminderTitle`, `notificationAdvanceHours`, `notificationAdvanceMinutes`, `notificationSnoozeTitle`, `notificationLowStockTitle`, `notificationLowStockBody`.

## File-level extraction decisions

| File | Candidate audit | Preservation decision |
| --- | --- | --- |
| `zh-TW.ts` | 911-key canonical dictionary | copied without content edits |
| `en.ts` | 911-key English dictionary | copied without content edits |
| `ja.ts` | untracked 911-key Japanese dictionary | copied without content edits |
| `ko.ts` | untracked 911-key Korean dictionary | copied without content edits |
| `formatters.ts` | identical to canonical base | retained unchanged |
| `translations.ts` | mixed with seven-language and Public Website/SEO expansion | clean four-language contract extracted; non-target locales and website logic excluded |
| `translations.test.ts` | mixed with seven-language and unrelated UI-source assertions | replaced by isolated four-language contract tests |
| `language-purity.test.ts` | mixed with seven-language Public Website and full-site scans | reduced to four target dictionaries only |

No Future Lab UI, website content, platform feature, experimental service, unrelated page, Weather code, or Motion code is included.

## Purity and hardcoded-locale audit

- English: 0 Han/Kana/Hangul contamination.
- Japanese: 0 Hangul contamination.
- Korean: 0 Han/Kana contamination.
- Traditional Chinese: 0 Kana/Hangul contamination.
- Candidate TSX scan: 0 hard-coded Han strings in literal JSX text or literal `alt`, `aria-label`, `aria-description`, `placeholder`, or `title` attributes.
- Candidate raw `.toLocaleString`, `.toLocaleDateString`, or `.toLocaleTimeString` calls: 0.
- Candidate inline locale comparisons: 1 in unrelated `GroupDetailView.tsx` mock-post presentation; it is not included in preservation.

## Stale/dead-key audit

No key was proven dead. A conservative static text-reference scan found 63 keys without a direct textual reference outside `src/i18n`; several are known dynamic resource keys assembled from topic, broadcast, and event identifiers. They were preserved to avoid destructive false positives:

`seoTitle`, `seoDescription`, `emptyStateTitle`, `emptyStateDesc`, `topic_topic-1_title`, `topic_topic-1_desc`, `topic_topic-2_title`, `topic_topic-2_desc`, `topic_topic-2_moderator`, `topic_topic-3_title`, `topic_topic-3_desc`, `topic_topic-4_title`, `topic_topic-4_desc`, `topic_topic-5_title`, `topic_topic-5_desc`, `topic_topic-6_title`, `topic_topic-6_desc`, `topic_topic-6_moderator`, `topic_topic-7_title`, `topic_topic-7_desc`, `broadcast_bc-1_hospital`, `broadcast_bc-1_announcement`, `broadcast_bc-2_hospital`, `broadcast_bc-2_announcement`, `broadcast_bc-3_hospital`, `broadcast_bc-3_announcement`, `event_evt-1_title`, `event_evt-1_aiSummary`, `event_evt-2_title`, `event_evt-2_aiSummary`, `event_evt-3_title`, `event_evt-4_title`, `event_evt-4_aiSummary`, `emergencyCardMicrochip`, `nextReminder`, `noRemindersToday`, `btnSnooze`, `badgeHealth`, `badgeReminder`, `todayCareTitle`, `viewAll`, `journeyEmptySub`, `lowStockTitle`, `lowStockDesc`, `medicationAdherenceTitle`, `medicationAdherenceSub`, `medicationMissedAlert`, `quickAddTitle`, `quickAddSub`, `careScheduleTitle`, `filterToday`, `filterUpcoming`, `filterAll`, `listEmptyToday`, `listEmptyAll`, `listEmptyDesc`, `vetVisitPrepProgress`, `voiceClipLabel`, `monthsUnit`, `yearsUnit`, `yearsAndMonthsUnit`, `videoSizeLimitError`, `localPetProfile`, `savingProgress`.

## Locale contract and formatting

- `DATA = locale-neutral`: persisted dates, weights, temperatures, identifiers, and domain values are not translated or mutated.
- `PRESENTATION = locale-aware`: `Intl.NumberFormat` and `Intl.DateTimeFormat` receive the active canonical locale.
- `formatNumber`, `formatDate`, `formatTime`, `formatWeight`, and `formatTemperature` remain locale-aware.
- Locale switching is immediate for canonical IDs and the existing `en`/`ja`/`ko` aliases.
- Browser detection maps unsupported Chinese variants to `zh-TW`; no non-target locale is registered.
- Every one of the 911 keys resolves from a direct locale dictionary entry; effective fallback use is 0.

## Validation evidence

- Candidate source audit tests: 2 files, 19 tests passed.
- Isolated preservation tests: 2 files, 15 tests passed.
- Key parity: PASS.
- Missing/empty/duplicate/placeholder validation: PASS, all zero.
- Dictionary purity: PASS.
- Locale switching/detection: PASS.
- Locale-aware date/time/number/unit formatting: PASS.
- i18n-only TypeScript check: PASS.
- Repository lint: PASS.
- `git diff --check`: PASS.
- SHA-256 manifest: PASS against canonical Git repository blob bytes, independent of checkout line-ending conversion.

The isolated worktree initially had no dependency installation, so its first test launch failed while resolving Vite. No packages or lockfiles were changed. Validation then used a temporary junction to the already-installed dependency tree from the candidate worktree.

The complete App regression command exceeded 600 seconds after producing 28 passing progress markers and no assertion failure. A nine-file component group separately exceeded 300 seconds after 46 passing progress markers and no assertion failure. These timeouts are recorded as infrastructure/runtime inconclusive, not as test passes.

The full App build reaches TypeScript and then fails because canonical `src/public-site/content.ts` defines only `zh-TW` and `en-US` while importing the expanded App `LocaleType`; downstream `PublicWebsite.tsx` consequently cannot index Japanese or Korean content. The i18n-only TypeScript check passes. Public Website content was intentionally not imported or modified because it is outside this preservation scope.

## Preserved artifacts

- `src/i18n/zh-TW.ts`
- `src/i18n/en.ts`
- `src/i18n/ja.ts`
- `src/i18n/ko.ts`
- `src/i18n/translations.ts`
- `src/i18n/formatters.ts` (unchanged canonical helper)
- `src/i18n/translations.test.ts`
- `src/i18n/language-purity.test.ts`
- `docs/i18n/GUARDIAN_FOUR_LANGUAGE_I18N_SHA256.txt`
- this report

## Recommended clean integration base

Use this isolated preservation branch/commit as the authoritative source for future Guardian App work. Before App Weather begins, resolve the canonical Public Website/App locale-type coupling in a separately authorized integration change without importing Future Lab website content. Do not implement Weather in this branch.
