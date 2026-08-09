# Guardian Permission Disclosure Matrix v1

Status: Engineering factual draft; legal/store review pending  
Scope: 毛孩生活中心（Guardian OS）Release v1

| Capability | User action that initiates access | Android declaration / behavior | iOS declaration / behavior | Device-local access | Network transmission | Denial / revocation behavior |
|---|---|---|---|---|---|---|
| Current location | User presses Current Location in the Weather card | `ACCESS_COARSE_LOCATION`; no fine or background location | `NSLocationWhenInUseUsageDescription`; no background-location mode | Coordinates may exist transiently in memory | No Weather transmission in v1 because provider is not configured | Weather becomes unavailable; profiles, reminders, Journal and backup remain usable |
| Manual location | User enters a location search | No OS location permission required | No OS location permission required | Last successful locale-neutral manual location reference may be stored locally | Production provider is unavailable, so search does not transmit in v1 | Empty/unavailable result; core App remains usable |
| Photos / video selection | User presses a photo or video picker | System picker/file chooser; no `READ_EXTERNAL_STORAGE`, `READ_MEDIA_IMAGES`, or `READ_MEDIA_VIDEO` | `NSPhotoLibraryUsageDescription`; selected-item access | Selected files may be processed and copied into IndexedDB | No automatic Guardian upload | Cannot add new selected media; existing App-local copies remain until deleted |
| Camera | User chooses a camera option offered by the system picker | No broad `CAMERA` permission declared; current code does not directly invoke an Android camera API | `NSCameraUsageDescription` is present for a system camera option | Captured file can be copied to App-local storage after user selection | No automatic Guardian upload | User can continue without taking a new photo |
| Microphone | User presses Record Custom Reminder Voice | `RECORD_AUDIO` | `NSMicrophoneUsageDescription` | Audio recording is stored locally and may be included in a user-exported backup | No automatic Guardian upload or cloud AI | Recording is unavailable; imported audio and other core functions remain available |
| Notifications | User saves a reminder requiring scheduling or presses Test Notification | `POST_NOTIFICATIONS` on supported Android versions | Local Notifications system authorization | Reminder and schedule data remain local | No Guardian server push in v1 | Reminder record remains, but OS notification is not delivered |
| Exact alarm | Reminder scheduling on Android when exact access is required | `SCHEDULE_EXACT_ALARM`; system setting may be opened just in time | Not applicable | Schedule metadata remains local | None | Delivery may be delayed or unavailable; core data remains usable |
| Internet | App/PWA static asset load and optional Google Fonts request | `INTERNET` | Platform network entitlement | App data remains local | Hosting/CDN and Google Fonts may receive standard request metadata | Packaged assets and cached PWA shell may work offline; remote font falls back if unavailable |

## Minimization findings

- No background-location permission or continuous location history.
- Android uses coarse location only for the current release.
- No Android broad media-library read permission; the user selects specific files through the system picker.
- iOS background audio capability was removed because Release v1 does not implement an approved background-audio function.
- Permission prompts are connected to user actions. Permission denial does not block the core Local-first flows.
- Production Weather provider is not configured; no provider receives location or weather queries in Release v1.

## Physical-device evidence gate

The declarations above match the inspected source and platform configuration. Actual prompt timing, selected-photo behavior, camera availability, notification delivery and permission-revocation recovery remain `REAL_DEVICE_VALIDATION_PENDING` until recorded on physical iPhone and Android/Samsung devices.
