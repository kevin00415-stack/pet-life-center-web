# Guardian Messages Remote Architecture and RLS v1

Status: `APPLIED — BINARY ATTACHMENT POLICY GATED`

## Boundaries

The UI does not import Supabase. `MessagesRepository` owns local-first orchestration, `IndexedDbMessageStorage` remains the immediate local source, and `SupabaseRealtimeTransport` implements the provider adapter behind `RealtimeTransport`.

```text
Messages UI
  -> MessagesRepository
      -> IndexedDB local store / durable pending state
      -> MessageSyncService / dedup
      -> SupabaseRealtimeTransport
          -> Postgres durability
          -> Private Broadcast notification
```

## Remote data model

- `profiles.id` is an FK to `auth.users.id`.
- `conversations` records the authenticated creator.
- `conversation_members` is the active membership authority.
- `conversation_invites` binds invitation to an email hash and has no public directory.
- `messages` enforces sender = `auth.uid()` and unique sender/client-message identity.
- `message_receipts` stores member-specific read/delete state.
- `message_attachments` stores private reference and transfer metadata.

All seven exposed tables have RLS enabled. Public stranger search and arbitrary membership insertion are not allowed.

## Realtime

Topics are exactly `guardian:conversation:<uuid>`. The frontend subscribes with a private channel after setting the authenticated session token. Only active conversation members can receive through the `realtime.messages` RLS policy. Database triggers broadcast message, receipt and attachment metadata after durability writes. Postgres Changes is not the primary transport and no public table is in that publication.

## Attachments

The bucket is private and object policies are membership-bound. The application currently writes attachment reference metadata with `pending` transfer state but deliberately does not upload binary files. Before binary upload is enabled, HQ must approve MIME allowlist, maximum byte size, retention/deletion and abuse controls. Existing local Blob storage and Backup v7 remain authoritative for local media.

## Identity migration

`guardian-local-owner` may be rewritten inside the local IndexedDB only after a verified session is obtained. It is never used as remote sender or owner authority.

## Required real-environment proof

Two genuine Guardian accounts must demonstrate send/receive without reload, reload catch-up, offline send, reconnect, dedup, unauthorized conversation denial and forged-sender denial. Transactional SQL policy tests are strong RLS evidence but do not replace the A↔B browser/device gate.
