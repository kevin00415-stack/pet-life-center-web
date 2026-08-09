# Guardian App Store Privacy Disclosure Draft v1

Status: `LEGAL_REVIEW_REQUIRED`, `REGISTRATION_PENDING`, and `REAL_DEVICE_VALIDATION_PENDING`

Planned operator: 瑪哈爾科技有限公司

Operator registration status: `REGISTRATION_PENDING`

Privacy/support contact: `HQ_OPERATOR_INFO_REQUIRED`

This worksheet distinguishes local access from off-device collection. It is not a submitted App Store Connect answer.

## Runtime data-flow summary

| Data type | Device-local access | Network transmission | Provider processing | Guardian server collection |
|---|---|---|---|---|
| Pet profiles and care records | Yes | No automatic transmission | None | No |
| Life Journal, health observations and growth | Yes | No automatic transmission | None | No |
| Photos, video and voice recordings | Yes | Only when the user explicitly exports/shares to a chosen destination | Chosen OS share destination may process the file | No |
| Current location | Transient, user-initiated | No Weather transmission in v1 | No Weather provider enabled | No |
| Environment snapshot | Yes; precise coordinates excluded | No automatic transmission | None | No |
| Reminder and notification content | Yes | Local Notifications only | Apple/OS notification subsystem performs on-device scheduling; no Guardian push server | No |
| App language and preferences | Yes | No automatic transmission | None | No |
| Static-resource request metadata | Yes | IP, User-Agent, time and requested resource may leave the device | Hosting/CDN and Google Fonts may process standard request metadata | No Guardian application server collection identified |

## App Store Connect draft mapping

### Data not transmitted to the developer

The following data is accessed and stored on-device but is not automatically transmitted to Guardian in Release v1:

- User Content: photos, videos, audio, notes and Life Journal entries.
- Health & Fitness-like pet care and observation data.
- Identifiers created locally for pets, reminders and records.
- Coarse/current location obtained for the user-initiated Weather action.
- Usage preferences such as locale and theme.

These items should not be described publicly as “the App never accesses data.” For App Store Connect's off-device collection questions, the proposed answer is **not collected by Guardian**, subject to Apple policy interpretation and legal approval.

### Network metadata requiring final review

The current app stylesheet requests Google Fonts, and a hosted PWA necessarily requests static assets from its host/CDN. Those providers may receive IP address, User-Agent, request time and requested-resource metadata. Before submission, HQ must identify the hosting provider and confirm whether Apple requires any of this provider processing to be declared under Diagnostics, Other Data, or Tracking-related sections.

Proposed purpose: App Functionality.  
Linked to identity: no Guardian account exists in v1; provider-side classification requires provider documentation.  
Tracking: no cross-app tracking, advertising SDK, IDFA access or Guardian advertising purpose was found.  
Final selection: `HQ_OPERATOR_INFO_REQUIRED` plus legal/store review.

## Privacy manifest / SDK review

- Runtime dependencies: Capacitor Core, Capacitor iOS, Capacitor Local Notifications, React, React DOM, Phosphor icons.
- No analytics, advertising, cloud AI, social login or Weather SDK found.
- Required-reason API and privacy-manifest obligations must be confirmed against the exact archived iOS build and dependency privacy manifests during Xcode archive validation.

## Submission blockers

1. Completion of the planned operator's company registration, followed by HQ confirmation of the official registration number, addresses, legal representative, privacy contact, support contact, policy URL, jurisdiction details, and official English legal company name.
2. Hosting/CDN identity and retention/logging statement.
3. Legal decision for Google Fonts request-metadata disclosure.
4. Physical iPhone evidence for permission prompts and revocation.
5. Final App Store Connect answers reviewed against the archived binary.
