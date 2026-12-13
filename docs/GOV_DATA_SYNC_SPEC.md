# Government registry sync — implementation specification (NOT approved, NOT implemented)

Status: **specification only.** No code, no workflow, no secrets, no bucket and no deployment exist for this. Implementation needs written approval after the open items in §9 are answered. Nothing here claims the Cloudflare timeout root cause is known (see `GOV_DATA_SYNC_DESIGN.md`).

**Gate status: BLOCKED (GitHub Actions runner sync: currently not usable, see §13.1.1).** No GitHub Actions runner has yet downloaded both government sources; local or sandbox success does not count (see §13). The status stays BLOCKED until §13 evidence exists. Revision 3 adds: immutable versioned snapshots + ETag-conditional manifest, USD 5 as a budget alert only, R2 access cost guards (§11, §12.4). Runner probe results are recorded in §13.1. Revision 2 fixes: rollback (§11), expiry rules (§7), permissions/credentials/cost caps/upload/rollback flow (§12), runner verification plan (§13).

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
- Cost protection (budget alerts, not hard caps) is defined in §12.4.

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
Rollback only ever switches to a **previously validated, immutable** snapshot version. It never re-enables live government downloads.
1. Snapshot files are **immutable, versioned and write-once**: `gov/<source>/v<UTC timestamp>-<sha256 first 12>.json.gz`. A validated file is never overwritten, renamed or edited; a new sync always writes a *new* key. Uploads use a conditional create (`If-None-Match: *`) so an existing version can never be replaced (R2 support for conditional PutObject must be confirmed in the implementation phase; if unsupported, existence is checked with HEAD before write and the key still contains the content hash).
2. `manifest.json` lists the retained versions per source (`current`, `previous`, older validated versions, each with sha256, bytes, `rowsKept`, `syncedAt`). It is the **only** mutable object and is updated with **ETag compare-and-swap** (`If-Match: <ETag read at the start of the run>`). A 412/precondition failure means another writer changed it: the run aborts without writing, re-reads, and at most retries once.
3. **Manual rollback:** write a manifest revision (same ETag CAS) whose `current` points to an older validated version. The target's sha256 is re-checked first; mismatch aborts. Nothing is copied or deleted, so rollback is itself reversible.
4. **Automatic rollback at read time:** if the manifest's `current` is missing, fails its sha256/schema check, or is older than 7 days, the reader tries the manifest's `previous` once, applying the same age rules (§7). A `previous` older than 7 days is unusable too.
5. **Both unusable → controlled 503:** fixed code `government_source_unavailable`, stage `snapshot_unavailable`; no upstream content, no raw errors, and **no** request-time download from the government source.
6. Retention: keep the last 7 validated versions plus anything the manifest references; older unreferenced versions may be deleted only after the new manifest is committed. Deleting the feature entirely is a separate decision and leaves the controlled 503.

## 12. GitHub Actions + R2: permissions, credentials, cost protection, upload and rollback flow
### 12.1 GitHub permissions
- Workflow `permissions: contents: read` only (no write, no `id-token`, no packages). Third-party actions pinned by full commit SHA.
- Scheduled runs execute from the default branch, so the production sync workflow needs a separate approved merge; this revision does not touch `main`.
- Secrets live in a dedicated GitHub **environment** (`gov-sync`) restricted to the default branch; never exposed to pull-request or verification-branch runs.
### 12.2 Credentials (none created or added in this revision)
| Item | Scope | Where |
|---|---|---|
| R2 API token | Object Read & Write on **one bucket only** (`gov-snapshots`); no account-wide or other-service permission | GitHub environment secret |
| `R2_ACCOUNT_ID`, `R2_BUCKET`, access key id/secret | as above | GitHub environment secrets |
| Site read access | R2 **binding** on the Pages project, used read-only by code (`get`, no `put`/`delete`/`list`); no secret | `wrangler.jsonc` binding |
- Logs print fixed codes and numbers only; secrets masked; no `env` dumps. Rotate the token at least every 90 days; revoke on any suspected leak. No credential is added anywhere by this specification.
### 12.3 Upload flow (future implementation)
1. Fetch each source (bounded timeout, 5 MB / 20,000-row caps) — gated by §13.
2. Parse with the production parser; §6 validation (schema, rows ≠ 0, ≤ 30 % drop vs the manifest's `current`).
3. Write the new immutable version with a conditional create; read it back and verify sha256.
4. Read `manifest.json` (note ETag), build the new manifest (`previous` ← old `current`, `current` ← new version), write it with `If-Match: <ETag>`. This single write is the commit point; a crash before it leaves the old state untouched, and the old valid snapshot is **never overwritten first**.
5. Prune per §11.6 only after step 4 succeeded.
### 12.4 Cost protection (budget alert, NOT a hard cap)
- **USD 5 / month is a budget alert threshold only.** Neither R2 nor GitHub Actions is configured here with a hard spending limit, and this specification does **not** claim that one exists. Reaching the threshold triggers the owner to disable the workflow and review.
- Published R2 free tier (to be re-confirmed at approval): 10 GB-month storage, 1 M Class A, 10 M Class B operations per month, free egress; beyond that billing continues (Class B about USD 0.36 per million, Class A about USD 4.50 per million, storage about USD 0.015 per GB-month). Because there is no automatic stop, unbounded reads are the exposure.
- **Expected usage:** a few MB of storage, tens of Class A operations per day (sync), Class B only from site reads. Worst plausible sync usage is orders of magnitude below the free tier.
- **Site-side R2 access guards (required in the implementation):**
  1. Bucket stays **private**: no public `r2.dev` URL, no public custom domain; the only reader is the Pages Function through the binding.
  2. The Function reads `manifest.json` and the current version **at most once per isolate per 60 s** (in-memory cache) and also uses the Cache API for the parsed snapshot, so Class B operations scale with isolates and minutes, not with visitor requests.
  3. Read-only code path: no `put`/`delete`/`list` in site code; the token is never present on the site.
  4. Existing request validation/rate limiting stays in front of the snapshot read; a failed read returns the controlled 503 and is not retried in a loop.
  5. Monitoring: Cloudflare R2 usage notification at 10 % of each free-tier metric and a billing notification; weekly check of R2 metrics during the first month.
- **Account quota/plan to confirm before approval (unverified):** which Cloudflare plan the account is on (a plan with a payment method can bill overages, whereas the Free plan limits requests), whether R2 can be enabled without a payment method on file, and Pages Functions daily request limits. If a hard stop cannot be obtained, the approval record must say so explicitly.
- GitHub Actions: this repository is public, so standard Linux runner minutes are free; if it ever becomes private, recompute against the plan's included minutes.
### 12.5 Rollback flow
As §11; additionally a default-branch, environment-protected `workflow_dispatch` "rollback" job performs the manifest CAS update with the sha256 check.

## 13. Runner verification plan (minimum; NOT executed — status BLOCKED)
**Question to answer first:** can a real GitHub Actions runner download both government sources? Local, sandbox, or Cloudflare results are not evidence.
- **Probe:** one throw-away workflow on a non-default branch, triggered by `push` (a `workflow_dispatch` file must exist on the default branch to be dispatchable, so push on the branch is used to avoid touching `main`). `permissions: contents: read`, **no secrets, no R2, no upload of data files** (no artifacts). It runs the existing `node scripts/diagnose-gov-source.mjs all --timeout=30000`, which prints numbers/fixed tokens only.
- **Runs required:** at least 3 runs on different occasions (≥ 2 on different calendar days, one close to the planned daily time) to rule out a lucky run.
- **Evidence to record (all from the GitHub run page, not from local runs):** run ID/URL, commit SHA, runner image/region if shown, per source HTTP status, byte size, row count, content-type class, total ms, conclusion.
- **Pass criteria:** every run, for both sources: HTTP 200, valid JSON, byte size and row count within ±30 % of Codex's measurements (hospital 728,411 B / 2,078 rows; pet-boarding 3,055,235 B / 6,001 rows), completes within 30 s.
- **Fail/BLOCKED:** any non-200, timeout, redirect to another host, schema failure, or inconsistent results → Option A is not viable; report the failure codes, keep BLOCKED, and revisit Option B/C only with new evidence.
- **Approval needed:** pushing the probe workflow is a separate step the owner must authorise; nothing was pushed, created or run in this revision. Remove the probe after use.

### 13.1 Probe results (real GitHub Actions runs, standard `ubuntu-latest` runner; updated as runs complete)
| # | Run ID | URL | UTC / Taipei start | Result |
|---|---|---|---|---|
| 1 | 48952759313 | https://github.com/kevin00415-stack/pet-life-center-web/actions/runs/48952759313 | 2026-12-12 ≈08:2x UTC / ≈16:2x | FAIL — both sources `TypeError` (fetch failed); no HTTP response, no bytes/rows |
| 2 | 48952860954 | https://github.com/kevin00415-stack/pet-life-center-web/actions/runs/48952860954 | 2026-12-12 08:33:26 UTC / 16:33:26 | FAIL — Node fetch fails after 10.5 s for both; `curl` exit 28: DNS OK (1 address, 0.25–0.44 s) but **TCP connect never completes** (`connect_s=0`, 30 s timeout), so no TLS and no HTTP; `openssl s_client` got no certificate |
| 3 | 48953158255 | https://github.com/kevin00415-stack/pet-life-center-web/actions/runs/48953158255 | 2026-12-12 UTC (day 1) | FAIL — same as run 2; added raw TCP check: `tcp_443`/`tcp_80` = fail_or_timeout |
| 4 | 49049313237 | https://github.com/kevin00415-stack/pet-life-center-web/actions/runs/49049313237 | 2026-12-13 ≈01:06 UTC / 09:06 Taipei (day 2) | FAIL — `curl` exit 28 on both URLs (DNS OK, `connect_s=0`); `tcp_443`/`tcp_80` = fail_or_timeout; Node fetch `TypeError` after ≈10.5 s |
| 5 | 49050543808 | https://github.com/kevin00415-stack/pet-life-center-web/actions/runs/49050543808 | 2026-12-13 01:20:31 UTC / 09:20:31 Taipei (day 2) | FAIL — `curl` exit 28 on both URLs (DNS OK, 1 address, 0.32–0.44 s; `connect_s=0`, 30 s timeout); `tcp_443`/`tcp_80` = fail_or_timeout; `openssl` no certificate (`chain_certs_sent=0`); Node fetch `TypeError` after ≈10.5 s for both sources; `PROBE_RESULT=FAIL` |
**Analysis (hypothesis, not proven):** the runner resolves `data.moa.gov.tw` but cannot open a TCP connection to port 443, i.e. the failure is below TLS/HTTP. That points to the source (or its network) dropping/blocking traffic from GitHub-hosted runner address ranges (e.g. geo/IP filtering), not a parser, certificate or size problem. The same mechanism could also explain the Cloudflare preview timeouts, but that is **unconfirmed**: Cloudflare egress was not measured here. Machines in Taiwan (Codex, the owner's Mac) succeeded. Two failures with the same signature do not make Option A impossible — they show the *default* runner cannot reach the source; remaining checks: later runs on a second calendar day (the block may be intermittent or time-dependent), port 80 reachability, and whether a runner with a Taiwan-region egress is acceptable (self-hosted runner = new infrastructure and cost, needs separate approval). Status stays **BLOCKED**.


#### 13.1.1 Conclusion (probe closed after 5 runs)
- **Evidence:** 5 of 5 GitHub-hosted `ubuntu-latest` runs, over two days (2026-12-12 and 2026-12-13), failed identically at TCP connect to `data.moa.gov.tw` (443 and 80). No run ever received TLS or HTTP. DNS resolved every time.
- **Limits of the evidence:** only GitHub-hosted runner address ranges were tested, from one workflow, and only that hostname. This does not show that the government sources are down for everyone, nor that they fail from other networks (e.g. the Mac mini, which is the V1.3.4 sync path). The cause (IP/geo filtering, routing, or a firewall) is a hypothesis, not proven. Runs 1–2 were of lower fidelity (no raw TCP check).
- **Decision:** the GitHub Actions sync design is **currently not usable** from GitHub-hosted runners. This is **not** a statement that the government sources are broadly broken.
- **No further probes.** No scheduled trigger exists: re-testing, if ever wanted, must be triggered **manually** (a one-off `workflow_dispatch`/push of a new probe), and nothing is scheduled.
- The temporary workflow `gov-source-probe.yml` was removed in a separate commit. V1.3.4 (Mac-side sync) is unaffected.
