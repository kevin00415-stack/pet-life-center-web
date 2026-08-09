# Guardian Google Play Data Safety Draft v1

Status: `LEGAL_REVIEW_REQUIRED`, `REGISTRATION_PENDING`, and `REAL_DEVICE_VALIDATION_PENDING`

Planned operator: 瑪哈爾科技有限公司

Operator registration status: `REGISTRATION_PENDING`

Privacy/support contact: `HQ_OPERATOR_INFO_REQUIRED`

This worksheet is not a submitted Google Play form. It records actual Release v1 behavior and separates device-local processing from off-device collection.

## Data handling matrix

| Data category | Accessed locally | Collected off-device by Guardian | Shared by Guardian | Notes |
|---|---:|---:|---:|---|
| Pet profiles, reminders, Journal and growth | Yes | No | No | Stored in IndexedDB/Local Storage |
| Photos and videos | Yes | No automatic collection | No automatic sharing | User can explicitly export/share |
| Audio recordings | Yes | No | No | Custom reminder audio remains local |
| Approximate location | Transient, user initiated | No in v1 | No | Weather provider is not configured; no background access |
| Environment snapshot | Yes | No | No | Precise coordinates are excluded |
| App activity/preferences | Yes | No Guardian analytics | No | Locale, theme and acceptance checklist are local |
| Device/request metadata | Generated during static resource requests | Not collected by a Guardian application server identified in source | Hosting/CDN and Google Fonts may process it as service providers | Requires provider/legal confirmation |

## Proposed Play answers

- Data encrypted in transit: HTTPS is expected for hosted static resources, but final production URL and hosting configuration are `HQ_OPERATOR_INFO_REQUIRED`.
- Account creation: not available in Release v1.
- Account deletion: not applicable to a Guardian account; local data can be deleted in the App per item/pet or through Android Clear Storage/uninstall.
- Data deletion request channel: `HQ_OPERATOR_INFO_REQUIRED` for support inquiries; Guardian has no v1 cloud copy identified in source.
- Ads: no advertising SDK or advertising purpose found.
- Analytics: no analytics SDK or Guardian analytics transmission found.
- Location: approximate location is accessed only for a user-initiated current-weather action; not transmitted to a Weather provider in v1.
- Photos/videos/audio: selected or recorded content is processed locally and is not automatically transmitted.

Google Play's definition of collection generally concerns data transmitted off-device. Therefore the local pet, journal, media and reminder data is proposed as **not collected off-device by Guardian**, while the App description and privacy policy must still disclose device-local access. The final form must separately review hosting/CDN and Google Fonts request metadata.

## Android permission alignment

- `ACCESS_COARSE_LOCATION`: declared; foreground, just-in-time Weather action.
- `ACCESS_FINE_LOCATION`: not declared.
- `ACCESS_BACKGROUND_LOCATION`: not declared.
- `RECORD_AUDIO`: declared; user-triggered custom reminder recording.
- `POST_NOTIFICATIONS`: declared; user-triggered reminder/test scheduling.
- `SCHEDULE_EXACT_ALARM`: declared; reminder timing. Play policy eligibility and exact-alarm declaration must be confirmed for the final artifact.
- No broad photo/video read permission; system picker/file chooser is used.
- `allowBackup=false`: Android cloud/device backup of App data is disabled; users use explicit JSON export/import.

## Submission blockers

1. Completion of the planned operator's company registration, followed by HQ confirmation of the official registration number, addresses, legal representative, privacy contact, support contact, published policy URL, jurisdiction details, and official English legal company name.
2. Final hosting/CDN identity, HTTPS evidence and log-retention statement.
3. Google Fonts/provider disclosure decision.
4. Exact-alarm Play policy eligibility confirmation.
5. Physical Samsung/Android permission, denial, offline, notification and persistence evidence.
6. Data Safety answers checked against the signed release AAB and final manifest.
