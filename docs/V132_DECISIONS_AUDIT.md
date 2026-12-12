# V1.3.2 decisions — implementation status and merchant pipeline audit

Base commit `6308370cdddbea169d29d74e5b0d3d2a15ac777d`. No paid service, no App change, no deploy, no new package (maplibre-gl not installed; asserted by test).

| # | Decision | Status |
|---|---|---|
| 1 | NLSC WMTS = preferred Taiwan basemap, gated on authorisation | `map-config.ts`: `BASEMAPS.TW` defined, `NLSC_APPROVED=false` → no tile request until the owner flips it after NLSC's written reply. Layer id/URL and level-15 limit (open-data layer) still to be re-verified from a networked browser. |
| 2 | Basemap by searched country, not UI language | `basemapFor(countryCode)`; `SearchMap` receives `query.countryCode`; test asserts function has no locale input. |
| 3 | OpenFreeMap reserved, nothing installed | Extension point only (`BASEMAPS` has TW only); test asserts no `maplibre-gl` dependency. |
| 4 | NLSC inquiry letter | `docs/NLSC_INQUIRY_DRAFT.md` — **draft, not sent**; needs owner's sender details and approval. |
| 5 | Cascading city → district dropdowns | Done: `taiwan-districts.ts` + `<select name="district">` shown only after a city is chosen; a district that does not belong to the chosen city blocks submit. **Data source:** the 營業戰略衛星 district data could not be reused (project folder not reachable); the list was typed from the public administrative list and is **unverified against the official 內政部 table** — owner/Codex must check before release (test checks 22 cities, validity, uniqueness and counts for 臺北 12 / 新北 29 / 高雄 38). Filtering is still by address text. |
| 6 | Merchant register → review → publish → search → map | **Not fully connected** — see audit below. |
| 7 | Coordinate source identification | `SearchRecord.gpsSource` ∈ `government | merchant-confirmed | approved-geocoder`; `plottable()` requires one of them; a point with missing/unknown source (including Google-derived rows) is not plotted; no centroid source exists. |
| 8 | Basemap failure / no reliable coordinates | List + external navigation unchanged; new: 6 consecutive `tileerror` events remove the tile layer and show 「底圖暫時無法載入…」 (markers stay). Not exercised against a real tile server (disabled). |
| 9 | Homepage ads untouched | No change to ad code or art. |

## Merchant pipeline audit (read-only, repo)
1. **Register/claim** — `POST /api/providers/claims` creates a pending claim (`provider_claims`) for a `place_id`; form in `ProviderData.tsx` (optional latitude/longitude, both-or-neither, range-checked; DB CHECKs).
2. **Review** — reviewer-authenticated `GET/POST /api/providers/review`; on `verified` the proposed fields are written to `providers`, `verification_status='verified'`, owner token issued once.
3. **Edit after verification** — owner edits reset `verification_status` to `unverified`.
4. **Publish** — `GET /api/providers?country…` returns all non-rejected rows that have an owned name, **including unverified** ones; there is no separate "published" flag.
5. **Search** — `/api/places/search` (government/Places records) only **joins** provider rows by `source_id` to overlay hours/emergency/verification flags (`_service.ts` ~L172). Provider-registered businesses are **not a search source of their own**, and their latitude/longitude are **not** copied into `SearchRecord.gps`.
6. **Map** — therefore merchant coordinates never reach the map today. Missing links: (a) a search source that reads verified providers; (b) `coordinate_source`/`coordinate_confirmed_by_owner` column (needs a D1 migration — **not created**, requires approval); (c) mapping verified+confirmed rows to `gps` + `gpsSource:'merchant-confirmed'`; (d) a decision whether unverified rows may be listed at all.
Conclusion: register→review is implemented; publish→search→map is **not**. Proposed next phase after owner approval of the migration.

## Still open
Government-data search 503 (gov-source runner probe BLOCKED, day-2 run scheduled 2026-12-13 09:05) — remains the main blocker and is untouched here; NLSC reply; ad back-office live test; App device acceptance.
