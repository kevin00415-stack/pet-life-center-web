# Guardian Messages Realtime + Translation V1 Audit

Status: `FUNCTIONAL REVIEW READY — NOT COMMITTED`

Baseline: `232031f0c6227906995669538f8bc25645a70855`

Branch: `codex/guardian-messages-realtime-translation-v1`

Supabase project: `pet-life-center-v3` (`snscpstnsgvhmyhmpxan`)

## Runtime truth

| Capability | State | Evidence / boundary |
|---|---|---|
| Conversation List / Chat Room | `VERIFIED` | Existing Messages V1 retained; local browser gate exits normally |
| Local persistence | `VERIFIED` | IndexedDB `guardian-messages-local-v1` |
| Guardian Account | `VERIFIED` | Three temporary Email + Password sessions authenticated; remote identity is `auth.users.id` |
| Future Auth providers | `RESERVED_ONLY` | Google, Apple and Phone OTP are not implemented |
| Participant discovery | `VERIFIED_BOUNDED` | Registered-account email invite; no public user search or guessed user ID |
| Remote durability | `VERIFIED_LIVE` | A/B reload sessions read the same durable rows |
| Realtime transport | `VERIFIED_LIVE` | B received A's message without reload through a private conversation Broadcast channel |
| Offline/reconnect | `VERIFIED_LIVE` | Pending local message retried after reconnect and B received it exactly once |
| Delivery/read state | `VERIFIED_LIVE` | B wrote delivered/read receipts; A derived status from the other member's receipt only |
| Attachments | `PRIVATE_ACCESS_VERIFIED / APP_UPLOAD_DEFERRED` | Member B could download the private object; unrelated C was denied. Product binary upload remains disabled pending MIME, size and retention approval |
| Backup / Restore | `VERIFIED_LIVE` | Backup v7 payload restored Messages, then reconnect kept the stable message ID unique remotely and on B |
| Translation runtime | `UNAVAILABLE / NOT CONFIGURED` | Provider-neutral interface/cache only; no provider request |
| Translation preview | `STATIC_FIXTURE_ONLY` | Explicitly labelled responsive fixture |
| Device A to Device B | `VERIFIED_WITH_SEPARATE_AUTH_SESSIONS` | Separate A and B clients; C used only for negative access tests |

## Identity and privacy boundary

- `guardian-local-owner` is retained only as a one-time local IndexedDB migration source.
- Every remote ACL decision uses the authenticated Supabase user UUID.
- `profiles.id` references `auth.users.id`.
- Message original text remains authoritative. Translation never overwrites it.
- No message, health record, pet record or attachment is sent to an external translation provider.
- Live fixture users and all conversation, message, receipt and Storage rows were removed after validation; residual counts are zero.

## Local-first flow

```text
Composer
  -> IndexedDB pending message
  -> immediate UI
  -> idempotent database insert
  -> private Broadcast notification
  -> database catch-up and receipt reconciliation
  -> stable-ID dedup on reconnect, restore and reload
```

Database rows remain the remote durability source of truth. Broadcast remains notification transport.

## Remaining release boundaries

1. Approve attachment MIME allowlist, byte-size, retention/deletion and abuse controls before enabling product binary upload.
2. Decide whether email invite notification remains in-app only or uses a separately approved outbound email service.
3. Select and privacy-review a translation provider before any runtime translation request.
4. Perform physical-device and production-network acceptance separately; this review used separate authenticated software clients.

No commit, push, PR or main merge is part of this review state.
