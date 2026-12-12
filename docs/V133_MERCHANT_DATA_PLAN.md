# V1.3.3 safety revision (supersedes conflicting parts below) — after Codex FAIL on `96b1d192`

**Phase 1 (code, fail-closed, in the repo now).** `functions/provider-data/public-read.ts` is the only public reader rule: a merchant is public only if `publication_status='published'` AND verified claim AND `dedupe_status IN ('clear','linked')` AND not a duplicate AND non-blank name/address (incl. NBSP/ideographic space) AND strict-UTC `verified_at <= now < verification_expires_at`. If the publication columns do not exist (migration not applied) **nothing is public**. `verification_status<>'rejected'` is no longer used anywhere. `GET /api/providers`, `/{id}` and `?place_id=` use it; the Google-Places medical overlay now also ignores unverified providers. Responses are an allow-list (no contact, evidence, token, dedupe or claim fields); coordinates are returned only when paired, sourced, confirmed and inside Taiwan. New owner-token read `GET /api/providers/{id}/mine` lets an owner still see their own unpublished record (UI wiring for that is NOT done — the existing "update" button only works for public records; flagged for approval).

**Phase 2 (SQL proposal v2, not applied).** Fixes against the 8 Codex points: (1) triggers on INSERT (so also `INSERT OR REPLACE`) and UPDATE guard publication and coordinates; every trigger condition is `COALESCE(...,0)` so NULLs cannot slip through; (2) name/address non-blank after trimming Unicode spaces; timestamps strict UTC `YYYY-MM-DDTHH:MM:SS[.fff]Z`, real calendar dates, expiry > verified, verified ≤ now; (3) coordinates paired, source in {government, merchant-confirmed, approved-geocoder}, valid confirmation time ≤ now, inside Taiwan; (4) `duplicate_of` is an internal `providers.id` only (trigger-checked); government ids live in the separate table `provider_gov_links`; (5) strong dedupe key uses the FULL address incl. floor/room, the street-only key can only flag for review; a partial UNIQUE index forbids two published rows with the same strong key; (6) view `public_providers` is the single read rule (search, detail, map) and the code reader is tested to agree with it; (7) losing verification auto-unpublishes; (8) rollback never relies on old code.

**Safe rollback baseline.** The running code must always be ≥ the Phase-1 reader commit. Never redeploy `96b1d192` or earlier: their readers publish unverified merchants. Level 1 = `UPDATE … SET publication_status='unpublished'`; Level 2 drops view/triggers/indexes/table/columns and was rehearsed on an isolated SQLite (schema equals 0001 afterwards; rows kept). After Level 2 the Phase-1 code returns an empty public list.

**Verification done here (isolated in-memory SQLite only, never D1):** `provider-public-reader.test.ts` (25 API/unit cases, 15 of which FAIL on the previous reader) and `provider-sql-proposal.test.ts` (69 cases incl. INSERT/REPLACE/UPDATE bypass attempts, time/coordinate/duplicate/gov-link/view/rollback). Codex's own 50 SQL and 28 API case lists were **not provided to me**, so I could not map them one-to-one; they are in scope for Codex's independent run against these artifacts. Not verified: behaviour on real Cloudflare D1 (trigger/view/DROP COLUMN support must be rehearsed on a D1 copy); the SQLite in node:sqlite may differ from D1's version.

---

# V1.3.3 Merchant data integration — plan, DB change proposal, rollback, acceptance cases
Base `aa040c8c8ee45a37723ce9b2cd922cd30960d4d2`. **Proposal only: no migration applied, no production/preview DB touched, no endpoint changed, no paid API, no App change, no deploy, no main merge.** UI unchanged.

## 1. District dropdown vs the official roster
- Official source identified: 內政部/國土測繪中心 「代碼服務-鄉鎮市區清單(戶政)」, API `https://api.nlsc.gov.tw/other/ListTown1/<縣市代碼>`, free, 政府資料開放授權條款-第1版 (data.gov.tw/dataset/102011).
- **Could not be fetched from this workspace** (`api.nlsc.gov.tw` is blocked), so a name-by-name check was **not performed**. What was verified: our 22 lists total **368**, and the per-county counts equal those of a published 368-district table (臺北12 新北29 桃園13 臺中29 臺南37 高雄38 基隆7 新竹市3 嘉義市2 新竹縣13 苗栗18 彰化26 南投13 雲林20 嘉義縣18 屏東33 宜蘭12 花蓮13 臺東16 澎湖6 金門6 連江4; that table is a secondary website, not the official roster). Counts are now enforced by tests.
- Deliverable: `scripts/verify-districts.mjs` compares our file to the official API per county and prints missing/extra names (read-only). **To run from a networked machine before release.** The county letter codes inside it are from memory and must be confirmed against the first live response.
- Status: **partially verified (count-level); name-level OPEN.**

## 2. Current flow and gaps (from code)
Register (`POST /api/providers/claims`) → review (`/api/providers/review`) → publish (implicit) → search → map.
1. **Register.** A claim requires a **Google `place_id`** (`validPlaceId`; ref stored as source `google_place_id`). A brand-new business with no place_id cannot register, and Google Places lookups are disabled by policy → **today's claim path cannot onboard a self-registering merchant**. Needs a `self-registered` origin (no place_id) — proposed below.
2. **Review.** Reviewer authentication exists; `verified` copies the proposed fields to `providers` and issues a one-time owner token. Good.
3. **Publish.** There is no publish state. `GET /api/providers?country=…` returns every non-rejected row with an owned name — **including unverified ones**.
4. **Search.** `/api/places/search` only joins provider rows to overlay flags on government/Places rows; providers are not a search source, and their latitude/longitude never reach `SearchRecord.gps`.
5. **Map.** Therefore merchant coordinates never appear. `plottable()` (V1.3.2) already requires `gpsSource ∈ {government, merchant-confirmed, approved-geocoder}`.
6. **Withdraw/suspend.** No such state; the only removal is `rejected`.

## 3. Target flow (one state machine, all server-side)
`submitted (claim pending)` → **review** (reviewer) → `verification_status=verified, claim_status=verified` → **dedupe check** → `dedupe_status ∈ {clear, linked}` → **publish** (reviewer action) `publication_status=published` → appears in public search/map. Any merchant edit of public fields returns the row to `verification_status=unverified` (existing behaviour) → **automatically hidden** until re-verified (publication stays `published` but the public predicate fails on verification; reviewer re-verification restores it). `withdrawn` (merchant/reviewer) and `suspended` (reviewer, with reason in audit) hide immediately.
Public predicate (single SQL/helper used by search, detail and map — nowhere else):
`publication_status='published' AND verification_status='verified' AND claim_status='verified' AND dedupe_status IN ('clear','linked') AND duplicate_of IS NULL AND name_owned IS NOT NULL AND address_owned IS NOT NULL AND (verification_expires_at IS NULL OR verification_expires_at > now) AND temporary_closed handled as existing`.

## 4. Minimal DB change (PROVIDER_DB only) — see `docs/proposals/0003_provider_publication.proposed.sql`
| Column | Purpose |
|---|---|
| `origin` (`claimed-gov` default / `self-registered`) | source identification of the merchant row |
| `publication_status` (`unpublished` default / `published` / `withdrawn` / `suspended`), `publication_changed_at` | explicit publish state; **migration publishes nothing** |
| `coordinate_source` (NULL / `government` / `merchant-confirmed` / `approved-geocoder`), `coordinate_confirmed_at` | coordinate provenance; merchant must tick "I confirm this pin is our entrance/shop"; trigger refuses coordinates without a source or outside Taiwan bounds |
| `dedupe_status`, `duplicate_of`, `dedupe_key` | duplicate control (§5) |
| two triggers + two indexes | publish guard (verified + claim + dedupe + required fields) and coordinate guard so even a direct SQL write cannot bypass the rules |
Audit reuses `provider_verifications` (actions `publish`, `withdraw`, `suspend`, `coordinate_confirm`, `dedupe_link`). No new table, no Google content, no ad data. **Approval needed for:** applying to preview D1 first, then production; code for the claim path without `place_id`.

## 5. Source identification and de-duplication
- Every search record gets `origin`: `government` (name of dataset + licence, as now) or `merchant` (label 「商家自行登錄・已審核」). A linked pair shows **one** card with both credits.
- **Match rules (safest first):**
  1. *Exact link*: a `provider_source_refs` row (`source`,`source_id`) ties the provider to the government/Place id → the government row is replaced by one merged card (gov fields for licence/name authority, merchant fields for hours/phone/website if verified). Automatic.
  2. *Strong match*: same normalised phone **and** same normalised street address → `dedupe_status='linked'`, `duplicate_of` = government/other provider id; shown once. Requires reviewer confirmation at publish time (one click), not silent.
  3. *Weak match* (phone-only, or address-only, or similar name within 50 m of a trusted coordinate): `needs_review` → **cannot be published** until a reviewer resolves it (link or mark clear).
  4. Name similarity alone never merges and never blocks.
- **Normalisation:** NFKC; 台→臺; strip spaces/punctuation; full/half-width digits; 「之」/「-」 unify; floor/room suffix (樓、F、室) removed for the address key but kept in display; phone → digits only, drop `+886`/leading 0, strip extension. `dedupe_key = SHA-256(phone | address-key)`, never exposed.
- Chains/branches with the same phone but different addresses are **not** duplicates (rule 2 needs both).

## 6. Coordinates and navigation
- Merchant pin → `coordinate_source='merchant-confirmed'` + `coordinate_confirmed_at`; government coordinates (if ever licensed) → `government`; geocoder only after NLSC/TGOS written terms → `approved-geocoder`. No centroids, no Google. Search maps verified+confirmed rows to `gps` + `gpsSource`.
- No reliable coordinate → still in the list, still has external navigation (address/name deep links, "approximate" label) — unchanged behaviour (test exists).

## 7. Withdraw / suspend sync
All public reads (`/api/places/search`, provider detail, map payload) are `Cache-Control: no-store` and evaluate the predicate per request, so a state change disappears on the **next** request; no cached copy or index to purge. Tests below fix this behaviour. Government rows are unaffected by a merchant suspension, except the merged overlay (the card reverts to the plain government card).

## 8. Free registration vs paid ads — independent
Registration lives in `PROVIDER_DB` (`providers*`), ads in `SITE_ADS_DB` (`homepage_ads`) with different endpoints, auth and code paths. Rules (tested by import/column checks): publishing never requires an ad; an ad never raises rank, unlocks fields, or bypasses review; no foreign key or shared column between the two; the search page shows no ads (existing test). Pricing/billing is out of scope here.

## 9. Acceptance cases (to implement after approval; each is a test or a documented manual check)
1. Fresh migration on a copy: existing rows all `unpublished`; public search count of merchant records = 0.
2. Unverified / pending / rejected provider never appears in search, detail or map.
3. Verified but `dedupe_status='unchecked'|'needs_review'` → not public; trigger blocks `published` update by raw SQL.
4. Verified + clear + published → appears once, labelled 「商家自行登錄」, coordinates plotted only if `coordinate_source` set.
5. Government row + provider linked by `provider_source_refs` → one card, both credits.
6. Same phone + same address (strong) → one card after reviewer link; same phone, different address → two cards; same address only → held for review.
7. Name-only similarity never merges.
8. Merchant edits phone → `unverified` → disappears; reviewer re-verifies → returns.
9. `withdrawn` and `suspended` → next request omits it from list, map and detail (no-store asserted); gov-only card remains for linked rows.
10. Coordinate without source, or outside Taiwan bounds, or lat without lng → rejected by service **and** trigger; centroid-like source value rejected by CHECK.
11. No coordinate → listed with navigation link, absent from map, coverage count correct.
12. Registration without Google place_id creates `origin='self-registered'`, `claim pending`, nothing public.
13. Ad create/enable/disable never changes any provider row, ranking or visibility; provider publish never reads `homepage_ads`.
14. Rollback Level 1 on a copy: all merchant rows vanish from public results immediately, previous code runs; Level 2 on a copy restores the 0001 schema (row counts equal).
15. Search with Google/paid APIs disabled still works; no new network host contacted.

## 10. Order of work after approval
(a) approve proposal → (b) apply to a **copy/preview** D1 and rehearse rollback → (c) service/predicate/dedupe code + tests → (d) claim path without place_id → (e) search integration + map fields → (f) Codex acceptance. Government-data search 503 (runner probe) stays the higher-priority blocker and is not touched here. NLSC letter: separate confirmation (`docs/NLSC_INQUIRY_DRAFT.md`, unsent).
