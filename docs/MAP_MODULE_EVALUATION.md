# Map module evaluation (V1.3, search page) — evaluation + gated implementation

Status: **evaluation complete; basemap and geocoding NOT approved.** The branch ships the map module with `MAP_BASEMAP = null` (no tile server contacted), no geocoding, no Google or other paid API. Re-enabling needs the owner decisions in §6.

## 1. What exists today (verified in this repo)
- No map library or map code existed. Added: `leaflet` 1.9.4 (BSD-2-Clause), loaded lazily (own ~43 KB gzip chunk, only when a result has coordinates). Home page never loads it.
- `SearchRecord` has an optional `gps`, but **no government-registry row carries one**: the server mapping (`functions/api/places/search.ts`) builds rows from name / address / city / licence only.
  - Embedded public-notice rows: 13,297 rows (supplies 12,293; grooming 678; restaurant 194; rescue 32; sos 29; park 26; memorial 20; transport 16; others ≤ 3), each `[id, name, city, address, phone, licence, source, …]` — address strings only.
  - Live MOA sources (hospital ≈ 2,078 rows, pet-boarding ≈ 6,001 rows as measured by Codex): the parser reads `狀態/字號/縣市/執照類別` (hospital) and `state_flag/busitem/legaltype/validnum` (boarding); no coordinate field is used. Whether MOA publishes coordinates could not be checked from this environment (host blocked) — **UNVERIFIED**.
- Result: **current coordinate coverage of government results = 0 %.** With today's data the map shows an honest "this source provides no coordinates" state; the list and the free Google/Apple deep links keep working. Merchant-supplied listings (`functions/merchant/*`) can carry coordinates; coverage not measured (dynamic D1 data).

## 2. Interaction requirements (item 6) — implemented, provider-independent
Marker ↔ list linking (marker click selects and scrolls the card; "在地圖上顯示" pans the map), full-screen expand (dialog, Esc, focus returns to the toggle, scroll locked), and **return keeps search state**: URL query + selected result + scroll position kept in tab-scoped session storage (`search-state.ts`: only `selectedId` and `scrollY`, never coordinates/query/location). Verified in a real browser: marker click → list item selected; full screen → Esc → selection kept; reload restores selection and scroll. The satellite app's own source was not available here, so parity is by the stated behaviours, not by code reuse.
No export/bulk: list is paged by 50, map caps at 300 markers, no download/copy/print controls (tests assert this).

## 3. Basemap options
| Option | Licence / terms | Cost | Fit |
|---|---|---|---|
| OSM standard tiles (`tile.openstreetmap.org`) | Best-effort, no SLA; heavy or commercial-app use needs permission or may be blocked; attribution + Referer required | free | prototype only |
| OpenFreeMap public instance (MapLibre/Leaflet) | OSM data (ODbL attribution); no key, no limits stated; service "as-is", may change or stop; commercial use allowed | free | acceptable with a fallback plan; vector style → MapLibre GL (bigger bundle) or raster alternative |
| Self-hosted tiles (e.g. PMTiles on R2) | full control; OSM attribution | storage + ops, ongoing data refresh | most robust, most work |
| Protomaps hosted API | key; 1 M tiles/month soft limit; commercial use requires sponsorship | low | possible |
| Google Maps JS / Static | paid SKUs | paid | **excluded by decision** |
| Apple MapKit JS | needs paid Developer Program membership | paid | excluded for now |
Recommendation: OpenFreeMap (or self-hosted PMTiles if availability becomes critical) **after owner approval**; do not use the OSMF tile server in production.

## 4. Coordinates (the real blocker)
~13 k embedded + ~8 k live address-only rows must be geocoded before a map is useful.
| Option | Terms | Cost | Notes |
|---|---|---|---|
| Google Geocoding | paid; storing results restricted | paid | excluded |
| Public Nominatim | ≤ 1 req/s total, no bulk or periodic geocoding, attribution, cache | free | **not allowed for this volume** |
| Self-hosted Nominatim (Taiwan extract) | ODbL; own infrastructure | server + maintenance | feasible; Taiwan house-number coverage in OSM is incomplete → many rows only street/district precise |
| Taiwan government address-locating services (TGOS / NLSC) | not verified here (registration, quota, redistribution terms unknown) | unknown | **evaluate next**; likely the best fit for Taiwan addresses |
| Source-provided coordinates | none today | — | ask MOA/data owners whether coordinates exist |
Rules for any future geocoding: offline batch, cached as versioned static data with provenance and precision grade (`rooftop | street | district`), never shown as exact unless rooftop; rows without a grade stay off the map. No runtime geocoding per visitor.

## 5. Cost summary (no paid API used)
Current branch: USD 0 (no tiles, no geocoding). With OpenFreeMap: USD 0 expected but no SLA. With self-hosted tiles: R2 storage/ops (see sync spec §12.4 for R2 free-tier numbers). Geocoding via self-hosted Nominatim: server cost (not estimated). All figures need re-confirming at approval.

## 6. Decisions needed from the owner
1. Basemap provider (recommended: OpenFreeMap, with a self-host fallback plan) and attribution text.
2. Coordinate source: ask MOA for coordinates; evaluate TGOS/NLSC terms; or accept a list-only experience for government categories.
3. Whether low-precision (street/district) points may be shown, and how they are labelled.
Until then: `MAP_BASEMAP = null`, markers only for rows that already carry valid in-Taiwan coordinates.

Sources (URLs): operations.osmfoundation.org/policies/tiles/ · operations.osmfoundation.org/policies/nominatim/ · osmfoundation.org/wiki/Licence_and_Legal_FAQ · openfreemap.org and openfreemap.org/tos/ · protomaps.com/about.

## 7. Reuse of the 營業戰略衛星 map module (V1.3.1 question)
- The app's source folder (雙北戰略地圖App_Claude) was **not reachable** from this session: the connected Desktop folder, `.codex` and `/Volumes` contain no matching folder, and no Leaflet/MapKit/MapLibre usage was found there. Code reuse is therefore **not assessed**; behaviours (marker↔list, full screen, state kept on return) were re-implemented to the described operation.
- Licence note for any future reuse: the owner has said that app depends on Google lookups for map/phone data and that storing such data may conflict with Google's terms. Its data path (Google lookups/cached results) must **not** be reused for this public site; only UI patterns could be reused, and only after the folder is shared and its map engine and data sources are listed.

## 8. District filter (V1.3.1)
`district` is accepted only together with a city and only as a Chinese district name (`…區/鄉/鎮/市`). It narrows results by matching the record's address text; it is never sent to the server and never widens a search. Records whose address does not name the district are excluded, and the form says so. No district boundary data or geocoding is used.
