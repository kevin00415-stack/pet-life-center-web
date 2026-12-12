# Government registry sync — implementation specification (NOT approved, NOT implemented)

Status: **specification only.** No code, no workflow, no secrets, no bucket and no deployment exist for this. Implementation needs written approval after the open items in §9 are answered. Nothing here claims the Cloudflare timeout root cause is known (see `GOV_DATA_SYNC_DESIGN.md`).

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
Recommendation if approved: A or B; decide after cost/credential review.

## 6. Sync procedure and validation (all must pass or the snapshot is rejected)
1. Download each source with a bounded timeout and size cap (reuse 5 MB / 20,000-row limits; raise only with evidence).
2. Parse with the production parser; reject on schema failure.
3. Reject if `rowsKept` drops more than 30 % versus the previous good snapshot, or is 0.
4. Write to a temporary key, verify `sha256`, then atomically swap the "current" pointer.
5. Keep the previous snapshot as `previous`. Never serve a partial or empty snapshot.
6. Logs: fixed codes and numbers only (same whitelist rules as `safeDetail`); no upstream bodies, headers, URLs or error messages.

## 7. Staleness, failure backup and permit-expiry handling
- **Failure backup:** serve `current` while sync fails. Alert (workflow failure notification) after 1 failed run.
- **Snapshot age states:** ≤ 3 days fresh; 3–7 days "資料可能非最新" label with the snapshot date; > 7 days the API answers `government_source_unavailable` with stage `stale_snapshot` instead of presenting old registry data as current.
- **Permit expiry (許可到期判斷):** a record whose `expiresOn` is before *today (Asia/Taipei)* must not be shown as an active licence; show it as expired/unknown or omit per product decision. Expiry is evaluated at **read time** against the current date, not at sync time, so an old snapshot cannot keep an expired permit looking valid. Records without `expiresOn` keep the source's own status text and are never labelled "valid until".
- A changed licence status (e.g. suspended/closed) in a new snapshot replaces the old one; deletions in the source remove the record at the next successful sync.

## 8. Cost (estimates, UNVERIFIED against current pricing)
- Size: raw ≈ 3.8 MB; normalised + gzip expected well under 1 MB.
- GitHub Actions: one short daily run, within free minutes for a public repository.
- R2 (if A): storage and operations far below the free tier; egress to Workers is free. D1/KV not required.
- No paid Google API, no new paid service. Confirm current free-tier limits at approval time.

## 9. Open items required before approval
1. Cloudflare Functions log evidence for the CF-Ray of Codex's failing preview request (`phase`, `headersMs`, `bodyMs`).
2. Dataset pages: confirm licence, stated update frequency and whether a last-updated field is exposed.
3. Choose option A/B/C and who owns the credential/secret.
4. Product decision on how expired permits are displayed.
5. Confirm snapshot age thresholds (3 / 7 days) and the 30 % row-drop rule.

## 10. Tests required for the future implementation
Parser parity with production; row-drop rejection; atomic swap + rollback; stale-state transitions; read-time expiry using a fixed clock across the Asia/Taipei midnight; log-injection tests; proof the snapshot reader never calls the upstream during a search.

## 11. Rollback
Delete the workflow and the snapshot objects; the search path falls back to the existing live-fetch code (unchanged).
