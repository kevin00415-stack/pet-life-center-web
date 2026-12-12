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
