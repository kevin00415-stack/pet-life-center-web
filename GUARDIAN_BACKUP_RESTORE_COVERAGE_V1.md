# GUARDIAN BACKUP / RESTORE COVERAGE v1

## Trust decision

| Dataset family | Decision | Reason |
|---|---|---|
| Pets | INCLUDE_IN_BACKUP | Active V1 user-owned profile data |
| Reminders / medication / feeding / vet visit | INCLUDE_IN_BACKUP | Active V1 care records |
| Voices | INCLUDE_IN_BACKUP | Active V1 user-created recordings |
| Journal Memories, embedded media and environment snapshots | INCLUDE_IN_BACKUP | Active V1 life records |
| Growth | INCLUDE_IN_BACKUP | Active V1 health observations |
| Shared event media | INCLUDE_IN_BACKUP | Active V1 Guardian Event attachments |
| Abnormal Events | INCLUDE_IN_BACKUP | Active V1 Guardian Event metadata; previously omitted |
| Senior Care | NOT_V1_SCOPE | Hidden and not user-reachable in the approved V1 information architecture |
| Visual Comparison | NOT_V1_SCOPE | Hidden and not user-reachable in V1 |
| Community posts | NOT_V1_SCOPE | Removed from V1 scope / no approved user entry |
| Locale, theme, acceptance state | EXPLICITLY_EXCLUDED_WITH_REASON | Device preferences and acknowledgement state, not pet records |
| OS notification schedules / permissions | EXPLICITLY_EXCLUDED_WITH_REASON | External derived device state; canonical reminder records are included |
| Transient Weather context | EXPLICITLY_EXCLUDED_WITH_REASON | Not a record until captured as an included Journal environment snapshot |

## Before / after coverage

The coverage denominator is the seven active V1 user-owned dataset families listed above. Hidden and explicitly excluded device state is not counted as silently omitted user data.

| Measure | Before | After |
|---|---:|---:|
| Backup coverage | 6 / 7 = **85.7%** | 7 / 7 = **100%** |
| Restore coverage | 6 / 7 = **85.7%** | 7 / 7 = **100%** |
| Backup format | v5 | v6 |

## Contract and failure behavior

- v6 adds a pet-keyed `abnormalEvents` collection. Every event is validated for ID, matching pet ID, allowed observation category, notes, media flags, finite timestamp and optional media IDs.
- A v6 payload missing or corrupting `abnormalEvents`, or claiming an unsupported future version, is rejected before destructive writes.
- Backup creation fails closed if active Abnormal Event storage is malformed; it cannot advertise a complete export while silently dropping that data.
- v5 and older backups remain readable. Because those formats could not represent Abnormal Events, restoring them deliberately preserves current Abnormal Events instead of erasing them.
- v6 restore snapshots both IndexedDB and Abnormal Event storage. Database writes occur before local-event replacement; any restore error invokes rollback for both authorities.
- Pet deletion behavior and IndexedDB schema remain unchanged. `device-store.ts` was extended in place and was not reorganized.

## Verified tests

- Complete seven-family backup and same-content restore.
- Legacy v5 restore compatibility without Abnormal Event loss.
- Corrupt v6 Abnormal Event payload rejected before replacement.
- Injected post-clear write failure restores prior IndexedDB and Abnormal Event state.
- Embedded Journal environment snapshot backup/restore and malformed-snapshot rejection remain covered.

