# Government registry sync — implementation specification (NOT approved, NOT implemented)

Status: **specification only.** No code, no workflow, no secrets, no bucket and no deployment exist for this. Implementation needs written approval after the open items in §9 are answered. Nothing here claims the Cloudflare timeout root cause is known (see `GOV_DATA_SYNC_DESIGN.md`).

**Gate status: BLOCKED.** No GitHub Actions runner has yet downloaded both government sources; local or sandbox success does not count (see §13). The status stays BLOCKED until §13 evidence exists. Revision 2 (final) fixes: rollback (§11), expiry rules (§7), permissions/credentials/cost caps/upload/rollback flow (§12), runner verification plan (§13).

## 1. Purpose and trigger
Replace the per-request live download of two MOA datasets with a periodically refreshed snapshot **only if** Cloudflare Functions logs prove Cloudflare cannot reach `data.moa.gov.tw` reliably (hypothesis table in the design doc). If a minimal outbound fix works, this spec is not implemented.

## 2. Sources (verify before approval)
| Key | Dataset | Endpoint class | Observed by Codex 2026-12-12 |
|---|---|---|---|
| hospital | 獸醫師(佐)開業執照 — data.gov.tw/dataset/8705 | MOA OpenData JSON | 728,411 B, 2,078 rows, 581 ms |
| pet-boarding | 合法特定寵物業名單 — data.gov.tw/dataset/97070 | MOA OpenData JSON | 3,055,235 B, 6,001 rows, 2,210 ms |
Whitelist: only these two fixed endpoints (already in `governmentSources`). No user-supplied URLs.

## 3. Licence and attribution (UNVERIFIED — must be confirmed per dataset page before approval)
- Expected licence: 政府資料開放授權條款第1版 (https://data.gov.tw/license). Confirm on each dataset page that this licence (not a different one) applies, and record the confirmation date.
- Every result card keeps: dataset name, link to the data.gov.tw page, licence link, and a visible **資料同步時間** (snapshot time) in addition to the existing fetched-at field.
- No redistribution of raw files beyond what the licence allows; the snapshot is a normalised subset used only by the search API.

## 4. Snapshot content
Normalised records only, using the existing parser (`governmentRecords`): id, name, city (admin1), address, phone, licence/registration number, status, `expiresOn` when the source provides it, source key. No personal data beyond what the public registry already lists. Snapshot metadata: `schemaVersion`, `source`, `rowsIn`, `rowsKept`, `sha256`, `syncedAt` (UTC), `sourceReportedUpdate` (if the source exposes one), `expiresAt` (see §7).

## 5. Where the sync runs (options; none chosen)
| Option | Pros | Cons |
|---|---|---|
| A. GitHub Actions schedule → writes snapshot to R2 | Runner reaches the source; no Cloudflare egress | needs R2 write credential stored as a GitHub secret; Actions schedule can be delayed/disabled after 60 days of repo inactivity |
| B. GitHub Actions → commits JSON to a data branch served as static asset | no credentials beyond repo; auditable diff | repo growth; build/deploy coupling |
| C. Cloudflare Cron Worker → R2/D1 | single platform | depends on the same Cloudflare→source path that currently times out; only valid if a probe shows cron egress behaves differently |
Direction for this revision: **A (GitHub Actions + R2)**, and only if §13 passes. B/C remain recorded alternatives, not planned.

## 6. Sync procedure and validation (all must pass or the snapshot is rejected)
1. Download each source with a bounded timeout and size cap (reuse 5 MB / 20,000-row limits; raise only with evidence).
2. Parse with the production parser; reject on schema failure.
3. Reject if `rowsKept` drops more than 30 % versus the previous good snapshot, or is 0.
4. Write to a temporary key, verify `sha256`, then atomically swap the "current" pointer.
5. Keep the previous snapshot as `previous`. Never serve a partial or empty snapshot.
6. Logs: fixed codes and numbers only (same whitelist rules as `safeDetail`); no upstream bodies, headers, URLs or error messages.

## 7. Staleness, failure backup and permit-expiry handling
- **Sync cadence:** one scheduled sync per day. A failed or rejected sync never touches `current`; the workflow fails visibly (failure notification after 1 failed run).
- **Failure backup:** while syncing fails, the search path keeps serving the last validated snapshot (`current`, subject to the age rules below). The search path **never** falls back to downloading from the government source at request time.
- **Snapshot age states:** ≤ 3 days fresh; 3–7 days "資料可能非最新" label with the snapshot date; > 7 days the API answers `government_source_unavailable` with stage `stale_snapshot` instead of presenting old registry data as current.
- **Permit expiry (許可到期判斷), mandatory rules:**
  1. A record whose `expiresOn` is before *today (Asia/Taipei)* is **never** returned or displayed as a valid/active merchant. It is omitted from the active result list (it may only appear in an explicitly labelled "已到期" view if product later decides so).
  2. A record with **no** `expiresOn` (or an unparseable one) is **never** assumed valid. It is not labelled "有效" or "valid until"; it is shown only as "無法確認許可效期" with the source's own status text, or omitted — product decides which, but never as active.
  3. Expiry is evaluated at **read time** against the current Asia/Taipei date, not at sync time, so an old snapshot cannot keep an expired permit looking valid. `expiresOn` equal to today is still valid through the end of that day.
  4. Required tests: expired, expires-today, expires-tomorrow, missing, malformed, and a fixed clock crossing Asia/Taipei midnight.
- A changed licence status (e.g. suspended/closed) in a new snapshot replaces the old one; deletions in the source remove the record at the next successful sync.

## 8. Cost (estimates, UNVERIFIED against current pricing)
- Size: raw ≈ 3.8 MB; normalised + gzip expected well under 1 MB.
- GitHub Actions: one short daily run, within free minutes for a public repository.
- R2 (if A): storage and operations far below the free tier; egress to Workers is free. D1/KV not required.
- No paid Google API, no new paid service. Confirm current free-tier limits at approval time.
- Hard cost caps are defined in §12.4.

## 9. Open items required before approval
1. Cloudflare Functions log evidence for the CF-Ray of Codex's failing preview request (`phase`, `headersMs`, `bodyMs`).
2. Dataset pages: confirm licence, stated update frequency and whether a last-updated field is exposed.
3. Choose option A/B/C and who owns the credential/secret.
4. Product decision on how expired permits are displayed.
5. Confirm snapshot age thresholds (3 / 7 days) and the 30 % row-drop rule.
6. §13 runner verification evidence (real GitHub Actions runs) — **gate; BLOCKED until present**.

## 10. Tests required for the future implementation
Parser parity with production; row-drop rejection; atomic swap + rollback; stale-state transitions; read-time expiry using a fixed clock across the Asia/Taipei midnight; log-injection tests; proof the snapshot reader never calls the upstream during a search.

## 11. Rollback
Rollback only ever switches to a **previously validated** snapshot. It never re-enables live government downloads.
1. Each source has exactly two retained objects: `current` and `previous`, both fully validated (§6) when written, plus a `manifest.json` recording `{current, previous, sha256, syncedAt, rowsKept}`.
2. **Manual rollback:** repoint the manifest so `current` ← the old `previous` (and keep the bad one as `rejected` for inspection). Sha256 of the target is re-checked before the pointer moves; a mismatch aborts the rollback.
3. **Automatic rollback at read time:** if `current` is missing, fails its sha256/schema check or is older than 7 days, the reader tries `previous` once, applying the same age rules (§7). A `previous` older than 7 days is also unusable.
4. **Both unusable → controlled 503:** the API answers `503` with the fixed code `government_source_unavailable`, stage `snapshot_unavailable`, no upstream content and no raw errors. It does **not** fetch from the government source and does not invent results.
5. Removing the feature entirely (deleting workflow/objects) is a separate decision and leaves the site returning the controlled 503 for government-registry categories, not a live download.

## 12. GitHub Actions + R2: permissions, credentials, cost caps, upload and rollback flow
### 12.1 GitHub permissions
- Workflow `permissions: contents: read` only (no write, no `id-token`, no packages). Third-party actions pinned by full commit SHA; prefer `actions/checkout` and `actions/setup-node` only.
- Scheduled runs execute from the default branch, so the production sync workflow needs a separate approved merge; this revision does not touch `main`.
- Secrets live in a dedicated GitHub **environment** (`gov-sync`) restricted to the default branch. They are never available to pull-request or verification-branch runs.
### 12.2 Credentials (none created or added in this revision)
| Item | Scope | Where |
|---|---|---|
| R2 API token | Object Read & Write, **one bucket only** (`gov-snapshots`); no account-wide or other-service permission; no TTL-less admin token | GitHub environment secret |
| `R2_ACCOUNT_ID`, `R2_BUCKET`, access key id/secret | as above | GitHub environment secrets |
| Worker read access | R2 **binding** on the Pages project (read path only); no secret needed | `wrangler.jsonc` binding |
- Never printed: workflow logs use fixed codes and numbers only (same rules as `safeDetail`); `set +x`, no `env` dumps, secrets masked. Token rotation at least every 90 days; revoke immediately on any suspected log leak.
- No credential is added to the repository, to preview or to production by this specification.
### 12.3 Upload flow (future implementation)
1. Run the already-hardened fetch (bounded timeout, 5 MB / 20,000-row caps) on the runner for each source.
2. Parse with the production parser; apply §6 validation (schema, rows ≠ 0, ≤ 30 % drop vs `current`).
3. Upload to `gov/<source>/candidate-<UTC timestamp>.json.gz`; read it back and verify sha256.
4. Only then: copy `current` → `previous`, candidate → `current`, then update `manifest.json` last (the manifest write is the commit point; a crash before it leaves the old state intact).
5. Delete candidates older than 7 days. Any failed step stops the run before the manifest write.
### 12.4 Cost upper bounds (must be re-confirmed against current published pricing before approval)
- Total new spend cap: **USD 0 expected; hard ceiling USD 5 / month**. Reaching it requires disabling the workflow and alerting the owner; no automatic scale-up.
- R2: stored data ≈ 2–3 MB per source set (current + previous + ≤ 7 candidates) — a tiny fraction of the free tier; operations ≈ dozens per day. Set a Cloudflare billing/usage notification at 10 % of the free tier.
- GitHub Actions: ~1–3 runner-minutes per day (≈ 90 min/month). Free for public repositories; for a private repository it must stay under the plan's included minutes — confirm repository visibility and plan first.
- Retries: at most 2 per run, no tight loops; no paid Google API.
### 12.5 Rollback flow
As §11; additionally a `workflow_dispatch` "rollback" job (default-branch only, environment-protected) that performs the manifest repoint with the sha256 check.

## 13. Runner verification plan (minimum; NOT executed — status BLOCKED)
**Question to answer first:** can a real GitHub Actions runner download both government sources? Local, sandbox, or Cloudflare results are not evidence.
- **Probe:** one throw-away workflow on a non-default branch, triggered by `push` (a `workflow_dispatch` file must exist on the default branch to be dispatchable, so push on the branch is used to avoid touching `main`). `permissions: contents: read`, **no secrets, no R2, no upload of data files** (no artifacts). It runs the existing `node scripts/diagnose-gov-source.mjs all --timeout=30000`, which prints numbers/fixed tokens only.
- **Runs required:** at least 3 runs on different occasions (≥ 2 on different calendar days, one close to the planned daily time) to rule out a lucky run.
- **Evidence to record (all from the GitHub run page, not from local runs):** run ID/URL, commit SHA, runner image/region if shown, per source HTTP status, byte size, row count, content-type class, total ms, conclusion.
- **Pass criteria:** every run, for both sources: HTTP 200, valid JSON, byte size and row count within ±30 % of Codex's measurements (hospital 728,411 B / 2,078 rows; pet-boarding 3,055,235 B / 6,001 rows), completes within 30 s.
- **Fail/BLOCKED:** any non-200, timeout, redirect to another host, schema failure, or inconsistent results → Option A is not viable; report the failure codes, keep BLOCKED, and revisit Option B/C only with new evidence.
- **Approval needed:** pushing the probe workflow is a separate step the owner must authorise; nothing was pushed, created or run in this revision. Remove the probe after use.
