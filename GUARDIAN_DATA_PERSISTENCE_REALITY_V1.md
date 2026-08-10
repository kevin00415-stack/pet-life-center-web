# GUARDIAN DATA PERSISTENCE REALITY v1

Status: VERIFIED against runtime base `19ce7bf559624d2436e2c198811d532b70c79d7f` and A2-C audit evidence `98bec97657a51d2bbadcd1c296c6b8ca74f1e5d8`.

## Runtime persistence inventory

| Dataset | Storage | Writer | Reader | Backup included? | Restore included? | Versioned? | User-visible? | V1 scope? | Risk |
|---|---|---|---|---:|---:|---|---:|---|---|
| Pets and profile photos | IndexedDB v5 `pets` | `App` -> `savePet` | `usePets` -> `loadPets` | Yes | Yes | DB v5 / backup v6 | Yes | Active V1 | LOW after validation |
| Reminders, medication, feeding and vet-visit fields | IndexedDB v5 `reminders` | `App` -> `saveReminder` | `usePets` -> `loadReminders` | Yes | Yes | DB v5 / backup v6 | Yes | Active V1 | LOW |
| Voice clips | IndexedDB v5 `voices` | `App` -> `saveVoice` | `usePets` -> `loadVoices` | Yes | Yes | DB v5 / backup v6 | Yes | Active V1 | LOW |
| Journal memories, embedded photos/videos and environment snapshots | IndexedDB v5 `memories` | `App` -> `saveMemory` | `usePets` -> `loadMemories` | Yes | Yes | DB v5 / backup v6; snapshot validated | Yes | Active V1 | LOW |
| Growth / weight | IndexedDB v5 `growth` | `App` -> `saveGrowthRecord` | `usePets` -> `loadGrowthRecords` | Yes | Yes | DB v5 / backup v6 | Yes | Active V1 | LOW |
| Shared event media blobs and metadata | IndexedDB v5 `media` | Event Center -> `saveMediaItem` | Event Center / Timeline -> `loadAllMedia` | Yes | Yes | DB v5 / backup v6 | Yes | Active V1 where referenced by Guardian Events | MEDIUM: metadata and blob are cross-store |
| Abnormal Events | Per-pet `localStorage`, `maohai-abnormal-events-{petId}` | Event Center | Event Center, Home, Health Timeline, domain helper | **Yes (new)** | **Yes (new)** | Backup envelope v6; strict event validation | Yes | Active V1 | LOW after inclusion; hybrid storage remains |
| Senior Care history | Per-pet `localStorage`, `maohai-senior-care-{petId}` | hidden Senior view | hidden Senior view / optional aggregation input | No | No | No | No current V1 entry | NOT_V1_SCOPE | MEDIUM if later enabled without migration |
| Visual Comparison metadata | Per-pet `localStorage`, `maohai-visual-comparisons-{petId}` | hidden Visual Comparison | hidden view / optional aggregation input | No | No | No | No current V1 entry | NOT_V1_SCOPE | MEDIUM if later enabled; media may exist separately |
| Community draft posts | `localStorage`, `community_group_posts` | hidden Community view | hidden Community view | No | No | No | No current V1 entry | NOT_V1_SCOPE | LOW for V1; must be reviewed before enablement |
| App locale | `localStorage`, `maohai-app-locale` | i18n provider | i18n provider | No | No | No | Yes | Device preference | EXPLICITLY_EXCLUDED_WITH_REASON: device preference, not pet/user record |
| Theme | `localStorage`, `guardian-theme` | theme provider | theme provider | No | No | No | Yes | Device preference | EXPLICITLY_EXCLUDED_WITH_REASON: device preference |
| Device acceptance checklist | `localStorage`, `maohai-acceptance-v1` | Settings | Settings | No | No | Key carries v1 identity | Yes | Release acknowledgement | EXPLICITLY_EXCLUDED_WITH_REASON: device-specific acceptance state |
| OS notification schedules and permissions | Native OS / Capacitor | notification adapter | notification diagnostics / OS | No | No | Platform-owned | Yes | Derived runtime state | EXPLICITLY_EXCLUDED_WITH_REASON: non-canonical external state; reminders remain canonical |
| Live Weather context | Memory only | Weather controller/provider | Home / Journal capture | No | No | No | Yes | Transient | EXPLICITLY_EXCLUDED_WITH_REASON: only a saved privacy-safe Journal snapshot is authoritative |

## Authority conclusion

Guardian V1 persistence remains hybrid: six IndexedDB stores plus active per-pet Abnormal Events in `localStorage`. No folder or shared-core ownership migration occurred. All seven active V1 user-owned dataset families are now represented by backup v6.

Hidden Senior, Visual Comparison and Community code remains present but outside Guardian V1. Their data is not described as protected by the V1 backup.

