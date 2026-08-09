# Guardian Real Device Validation Checklist v1

Overall status: `REAL_DEVICE_VALIDATION_PENDING`  
No physical-device PASS result is claimed by this document.

## Required evidence header

Complete one copy for an iPhone and one copy for an Android/Samsung device.

| Field | Evidence |
|---|---|
| Build commit / artifact hash | PENDING |
| App version / build number | PENDING |
| Device manufacturer and model | PENDING |
| OS version | PENDING |
| Install source | PENDING |
| Tester | PENDING |
| Test date/time/timezone | PENDING |
| Available storage before test | PENDING |
| Network conditions used | Online, airplane mode and restored network required |
| Screen recording / screenshot folder | PENDING |

Allowed result values: `PASS`, `FAIL`, `BLOCKED`, `NOT_APPLICABLE`. Every non-PASS result must include reproduction steps and evidence.

## iPhone physical-device checklist

| # | Manual action | Expected Release v1 result | Status |
|---:|---|---|---|
| 1 | Delete any prior test build and install the signed build fresh. | Install succeeds; no prior App data appears. | PENDING |
| 2 | Launch without granting optional permissions. | App reaches Home without crash or mandatory permission wall. | PENDING |
| 3 | Create one dog or cat with required fields only. | Pet appears on Home. | PENDING |
| 4 | Force-close and reopen. | Created pet and selected active pet persist. | PENDING |
| 5 | Edit the pet or Journal and select one photo through the iOS picker. | Picker is user initiated; selected photo previews and persists after reopen. | PENDING |
| 6 | Create a Life Journal entry and select a supported short video. | Video preview/save works within documented limits and persists after reopen. | PENDING |
| 7 | Create a reminder, press custom voice Record, grant microphone, record and preview. | Prompt appears only after Record; clip is usable and remains local. | PENDING |
| 8 | From Settings, press Test Notification on an undecided install and allow. | iOS prompt is just in time; App reports scheduled. | PENDING |
| 9 | Create a near-term reminder and background/lock the phone. | System notification appears; record can be opened and updated. Record actual timing. | PENDING |
| 10 | Reinstall or reset notification permission, deny it, then save/test a reminder. | App remains usable, reports denial, and retains reminder data. | PENDING |
| 11 | Press Current Location and allow While Using App; select approximate location if offered. | Location prompt is user initiated; no background prompt; Weather reports unavailable because provider is disabled. | PENDING |
| 12 | Revoke/deny location and press Current Location again. | Weather shows denied/unavailable; core App functions continue. | PENDING |
| 13 | Attempt manual location search and return-to-current-location control. | No fake locations/weather; unavailable state is clear while provider is disabled. | PENDING |
| 14 | With Weather unavailable, create a Journal entry. | Entry saves an immutable `UNKNOWN` environment state; no 0 temperature/humidity. | PENDING |
| 15 | Enable airplane mode, force-close, then launch. | Packaged/native App opens to local content without network. | PENDING |
| 16 | While offline, create a Life Journal record with text. | Save succeeds locally and survives reopen. | PENDING |
| 17 | Export a full backup and save it to a tester-controlled Files location. | JSON export completes; file is treated as sensitive and contains expected data/media. | PENDING |
| 18 | Add a distinguishable record, then import the previous backup and confirm replacement. | Confirmation appears; restore replaces current data and matches the backup. | PENDING |
| 19 | Switch zh-TW → en-US → ja-JP → ko-KR, closing/reopening after at least one switch. | Language changes immediately and selected locale persists. Canonical data is unchanged. | PENDING |
| 20 | In ja-JP, inspect Home, Journal, reminder editor, Health and Settings at normal and largest practical text size. | No blocked controls, clipped critical content or Chinese-only Weather labels. | PENDING |
| 21 | Repeat the same inspection in ko-KR. | No blocked controls, clipped critical content or Chinese-only Weather labels. | PENDING |
| 22 | Start editing, background for 30 seconds, return, then force-close/reopen after a completed save. | No crash; unsaved state behavior is clear; completed save persists. | PENDING |
| 23 | Restart the iPhone, reopen the App and inspect pet, Journal and reminders. | Local data remains; notification permission state is handled correctly. | PENDING |
| 24 | Reopen after repeated foreground/background cycles and inspect selected photos/video/voice. | Media remains available and storage state is consistent. | PENDING |
| 25 | Attempt pet deletion, growth deletion and backup import; cancel once and confirm once on disposable data. | Destructive actions require confirmation and cancellation preserves data. | PENDING |

## Android / Samsung physical-device checklist

| # | Manual action | Expected Release v1 result | Status |
|---:|---|---|---|
| 1 | Clear App storage/uninstall prior build, then install the signed APK/AAB-derived build. | Install succeeds; no prior App data appears. | PENDING |
| 2 | Launch without granting optional permissions. | App reaches Home without crash or mandatory permission wall. | PENDING |
| 3 | Create one dog or cat with required fields only. | Pet appears on Home. | PENDING |
| 4 | Force-stop and reopen. | Created pet and selected active pet persist. | PENDING |
| 5 | Select one photo using Samsung/Android Photo Picker or system file chooser. | No broad media-library permission is requested; selected photo persists after reopen. | PENDING |
| 6 | Create a Life Journal entry and select a supported short video through the picker. | No broad media permission; video preview/save works within limits and persists. | PENDING |
| 7 | Create a reminder, press custom voice Record, grant microphone, record and preview. | Prompt appears only after Record; clip is usable and remains local. | PENDING |
| 8 | Press Test Notification and allow the Android notification prompt. | Prompt is just in time; App reports scheduled. | PENDING |
| 9 | Create a near-term reminder, allow exact alarm if Android requests it, lock the phone. | Notification appears as close as permitted; record actual timing and Samsung battery settings. | PENDING |
| 10 | Deny notification permission, then save/test another reminder. | App remains usable, reports denial, and retains reminder data. | PENDING |
| 11 | Press Current Location and allow approximate location only. | Only foreground/approximate permission is requested; Weather reports unavailable because provider is disabled. | PENDING |
| 12 | Deny or revoke location and press Current Location again. | Weather shows denied/unavailable; core App functions continue. | PENDING |
| 13 | Attempt manual location search and return-to-current-location control. | No fake locations/weather; unavailable state is clear while provider is disabled. | PENDING |
| 14 | With Weather unavailable, create a Journal entry. | Entry saves immutable `UNKNOWN`; no 0 temperature/humidity. | PENDING |
| 15 | Enable airplane mode, force-stop, then launch. | Packaged/native App opens to local content without network. | PENDING |
| 16 | While offline, create a Life Journal record with text. | Save succeeds locally and survives force-stop/reopen. | PENDING |
| 17 | Export a full backup to a tester-controlled folder. | JSON export completes and contains expected data/media. | PENDING |
| 18 | Add a distinguishable record, import the previous backup and confirm replacement. | Confirmation appears; restore replaces current data and matches the backup. | PENDING |
| 19 | Switch zh-TW → en-US → ja-JP → ko-KR, force-stopping after at least one switch. | Language changes immediately and persists; canonical data is unchanged. | PENDING |
| 20 | In ja-JP, inspect Home, Journal, reminder editor, Health and Settings at Android font size 200%/largest practical setting. | No blocked controls, clipped critical content or Chinese-only Weather labels. | PENDING |
| 21 | Repeat the same inspection in ko-KR. | No blocked controls, clipped critical content or Chinese-only Weather labels. | PENDING |
| 22 | Start editing, background for 30 seconds, return, then force-stop/reopen after a completed save. | No crash; completed save persists. | PENDING |
| 23 | Restart the Samsung/Android phone, reopen and inspect pet, Journal and reminders. | Local data remains; scheduled notification state is recorded. | PENDING |
| 24 | Reopen after repeated foreground/background cycles and inspect selected photo/video/voice. | Media remains available and storage state is consistent. | PENDING |
| 25 | Attempt pet deletion, growth deletion and backup import; cancel once and confirm once on disposable data. | Destructive actions require confirmation and cancellation preserves data. | PENDING |

## Mandatory post-run summary

- iPhone status: `REAL_DEVICE_VALIDATION_PENDING`
- Android/Samsung status: `REAL_DEVICE_VALIDATION_PENDING`
- Blocker defects: PENDING
- Evidence reviewed by: PENDING
- Guardian HQ sign-off: PENDING
