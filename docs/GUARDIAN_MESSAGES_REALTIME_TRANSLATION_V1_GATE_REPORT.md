# Guardian Messages Realtime V1 Functional Gate Report

Status: `GUARDIAN HQ — MESSAGES REALTIME V1 FUNCTIONAL REVIEW`

## Backend identity

- Project: `pet-life-center-v3`
- Project ref: `snscpstnsgvhmyhmpxan`
- Remote state before and after the live fixture: zero Auth users, conversations, messages, receipts, attachments and message-bucket objects.
- Pet Core migrations, policies and helpers were not modified.

## Functional evidence

- A and B authenticated with separate Email + Password sessions.
- A created a bounded email invitation; B accepted it.
- B subscribed to `guardian:conversation:<uuid>` as a private channel before A sent.
- B received A's durable message without reload.
- Separate reload clients for A and B read the durable conversation messages.
- A created a pending message with an unavailable transport, reconnected and retried it.
- B received the reconnected message exactly once.
- Backup v7 decoded and restored the Messages snapshot; another retry did not create a duplicate.
- B's delivered and read receipts were visible to A; sender status was not self-invented.
- C saw no conversation or message rows.
- A could not insert a message with B's sender identity.
- A uploaded one temporary private-bucket fixture; B could download it and C was denied.
- The object was removed through the authenticated Storage API before account cleanup.

## Validation

- Messages/transport/Backup focused suite: `49 PASS`, live test skipped unless explicitly enabled.
- Live remote suite: `1/1 PASS`, normal process exit.
- Full unit suite: `42 files / 259 tests PASS`; one opt-in live file skipped by default; normal process exit.
- TypeScript: PASS.
- Lint: PASS.
- Production build: PASS; existing large-chunk warning remains non-blocking.
- Playwright Messages/Auth/translation gates: `5/5 PASS`, normal process exit.
- `git diff --check`: PASS.
- Secret scan: zero detected credentials or live test identities.
- Security Advisor: no blocking findings. Existing Pet Core `RLS enabled / no policy` INFO entries remain deliberately fail-closed and were not changed.

## Translation boundary

Translation remains `UNAVAILABLE / NOT CONFIGURED`. The responsive preview is a static UI fixture only. No external translation provider is connected and no private text is transmitted.

## Attachment boundary

Private access enforcement is verified. Product binary upload is still intentionally disabled because the approved MIME allowlist, byte limit, retention/deletion and abuse controls remain unresolved. The current product continues to preserve local binary data and remote attachment references without claiming remote binary availability.

## Git state

Branch remains dirty by design at the Guardian HQ review point. No commit, push, PR or main merge was performed.
