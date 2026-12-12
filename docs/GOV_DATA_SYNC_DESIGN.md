# Government registry access — Cloudflare timeout (V1.2.4 P0-01)

Status: **proposal only. Nothing here is deployed.** Root cause is NOT yet confirmed (BLOCKED: no Cloudflare execution access from the build sandbox).

## Evidence so far
| Fact | Source |
|---|---|
| hospital: HTTP 200, 728,411 B, 2,078 rows, full download 581 ms (ordinary network) | Codex 2026-12-12 13:36 |
| pet-boarding: HTTP 200, 3,055,235 B, 6,001 rows, 2,210 ms (ordinary network) | Codex |
| Same build on Cloudflare preview: ~15 s then 503, `stage=timeout` | Codex |
| Source passes the 5 MB / 20,000-row limits, so size/row limits are not the cause | Codex |
| Production code: one `AbortSignal.timeout(15000)` covers connect + headers + body; `redirect:'manual'`; default Workers User-Agent | `functions/api/places/search.ts` |

## What is still unknown (the probe answers it)
The only signal so far is "15 s elapsed on Cloudflare, 0.6–2.2 s elsewhere". It cannot yet distinguish:
1. **Connect/TLS never completes** from Cloudflare egress (IP-range filtering or routing) → `phase=headers`, `headersMs` absent.
2. **Headers arrive, body stalls** (compression/chunking behaviour) → `phase=body`.
3. **User-Agent / header based throttling** of `Cloudflare-Workers` → variant D succeeds, A fails.
4. **Redirect/protocol behaviour** only seen from some regions → variant B differs.
The production log already records `phase`, `headersMs`, `bodyMs` (see `fetchGovernmentRegistry`). The preview log for the Codex CF-Ray would settle 1 vs 2 immediately.

## Phase 1 tooling added (preview only, off by default)
`GET /api/diag/gov-source[?source=hospital|pet-boarding]` — returns 404 unless the secret `GOV_DIAG_TOKEN` is set **and** sent as `X-Diag-Token`. It runs six one-change-at-a-time variants (A production, B follow redirects, C no Accept, D browser UA, E Cloudflare edge cache, F identity encoding), 25 s each, and reports only: status, `headersMs`, `bodyMs`, bytes, row count, `colo`, error class, phase. It never returns upstream content/headers/URLs. To run (Codex, preview deployment only): set `GOV_DIAG_TOKEN` as a preview secret, `curl -H "X-Diag-Token: …" https://<preview>/api/diag/gov-source`, then delete the secret.

Decision table:
| Result | Minimal fix |
|---|---|
| A fails at headers, D/C/F succeed | send the successful header set (not a longer timeout) |
| A fails, E succeeds (edge cache fetch works) | use `cf.cacheTtl` fetch; also gives speed |
| A fails at body, F succeeds | request identity encoding |
| everything fails from Cloudflare, works elsewhere | Cloudflare egress cannot reach the source → sync design below |

## Fallback design if Cloudflare cannot reach the source: scheduled sync
Do not implement before the table above says it is necessary.
- **Where the fetch runs:** a GitHub Actions scheduled workflow (runners reach the source; zero Cloudflare egress dependency). It downloads both registries, validates with the same `governmentRecords` parser, writes a *normalised* snapshot (id, name, city, address, phone, licence number, status, fetchedAt) and uploads it to Cloudflare R2 or commits it as a static asset on a data branch. Only sync success replaces the previous snapshot (atomic swap).
- **Source / licence:** 政府資料開放授權條款第1版 (https://data.gov.tw/license) — free reuse with attribution. Keep the existing source line, dataset URL and `fetchedAt` on every card; show "資料同步時間".
- **Frequency:** the registries change slowly; propose daily at 03:00 Asia/Taipei (confirm the dataset's stated update cadence on data.gov.tw datasets 8705 and 97070 before fixing this; not verified here).
- **Size / quota:** raw 0.73 MB + 3.06 MB; normalised and gzip it is well under 1 MB — far inside R2/Pages free limits (static assets: tens of thousands of files and 25 MiB per file; R2 free: 10 GB). No paid product needed.
- **Speed / cost / reliability:** search reads one edge-cached static JSON (tens of ms) instead of a 0.6–2.2 s live download per request; removes the per-search upstream dependency and load on the government server.
- **Failure handling:** keep last good snapshot; if older than 7 days show "資料可能非最新" with its date; if the workflow fails, the Action fails loudly (email/notification). Never serve an empty/partial snapshot: reject if row count drops >30% versus the previous good run or schema validation fails.
- **Privacy:** snapshot contains only public registry fields; no user data is involved.
- **Out of scope until approved:** R2 bucket creation, workflow, secrets, any deploy.

## Rollback
Everything above is additive: remove `functions/api/diag/gov-source.ts` and this document. The endpoint is inert (404) without the secret.
