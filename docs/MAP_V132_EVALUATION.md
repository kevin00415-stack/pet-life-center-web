# V1.3.2 Map integration — evaluation and feasibility (read-only; nothing built, nothing deployed)

Branch `claude/official-site-ui-v13`. Scope: evaluation only. No paid service, no key, no deploy, no App change, no code change to search/map behaviour. Evidence level is marked on each finding: **[source]** read from the cited page, **[repo]** read from this repository, **[not verified]** could not be checked from this sandbox (it cannot reach `*.nlsc.gov.tw`, `data.moa.gov.tw`, or the preview site).

## 1. NLSC (內政部國土測繪中心) no-application WMTS basemap — recommended primary for zh-TW

| Question | Finding |
|---|---|
| Is application needed? | No. The centre states WMS/WMTS/Web-Map-API are usable "無需申請即可免費使用", and lists 臺灣通用電子地圖 (incl. orthophoto), land-use survey, parcel-section and admin-boundary layers as open WMS/WMTS **[source: maps.nlsc.gov.tw 系統簡介]**. |
| Open-data licence | The open-data map datasets (EMAP5_OPENDATA contours, EMAP6_OPENDATA no contours; WMTS EPSG:3857) are listed on data.gov.tw under 政府資料開放授權條款-第1版, charge "免費". The open-data WMTS only covers tiles **to level 15** (scale > 1/18,000) **[source: data.gov.tw/dataset/17214, 25108]** — enough for city/district browsing, too coarse for street-level pins. The portal's other layers (e.g. `EMAP`, `EMAP01` grey) appear in the WMTS capabilities **[source: community copy of capabilities]**; their zoom range and terms were **[not verified]**. |
| Commercial display | Terms (使用條款) **[source: maps.nlsc.gov.tw/pro/use_clause.jsp]**: free for all sites **except** those that charge and require login to see the map; may be shown publicly online/print/papers for lawful purposes **provided the source is credited**; marks/copyright notices on maps must not be altered or hidden; no mass downloading; service not transferable; used in good faith. Our public search page is not login-gated, so it falls inside the free use. A directory with sponsored ads elsewhere on the site is **not addressed** by the terms — get a written confirmation from NLSC before launch (cheap, one email). |
| Attribution | Credit the source (suggested text: 「底圖：內政部國土測繪中心 臺灣通用電子地圖」) in the Leaflet attribution control, plus the existing licence line. Exact required wording is not stated on the terms page. |
| Request limits | Terms: the centre may limit usage count, volume or bandwidth **at any time without notice**. An older government bulletin says traffic is monitored per IP via HTTP headers and over-limit IPs are blocked **[source: NDC 資訊通報 328, dated]** — no numeric limit published. Because tiles are fetched by each visitor's browser (not by our server), the limit applies per visitor IP, not to our site as a whole. No bulk prefetch/caching of tiles (forbidden by the "no mass downloading" clause). |
| Service guarantees | None. The centre may modify, suspend, end, make the service paid, or add ads to maps without notice, and disclaims availability/timeliness. → must have the fallback in §6. |
| Leaflet compatibility | Tiles are standard `GoogleMapsCompatible` (EPSG:3857, 256 px) with a REST template `https://wmts.nlsc.gov.tw/wmts/{Layer}/{Style}/{TileMatrixSet}/{TileMatrix}/{TileRow}/{TileCol}` **[source: capabilities copy]** → in Leaflet this is a plain `L.tileLayer('…/{Layer}/default/GoogleMapsCompatible/{z}/{y}/{x}')` (row = y, col = x). No extra library; our lazy Leaflet chunk is reused unchanged. CORS is not needed for plain `<img>` tiles. **[Live tile fetch not verified from this sandbox — must be tested from a real browser/CI with network.]** |
| CSP / privacy | Needs `img-src https://wmts.nlsc.gov.tw`. Visitors' IPs reach a government server (no cookies/keys). Mention in privacy notice. |
| Cost | USD 0. No key, no account. |

**Verdict: feasible, fits Taiwan, lowest cost.** Condition: written confirmation of commercial-site use, a fixed attribution line, tile-error fallback (§6). Use the open-data layer (level ≤15) first; evaluate a street-level layer only after NLSC confirms its terms.

## 2. OpenFreeMap — international (en-US) candidate

- Public instance: no limits on views/requests, no key, no registration, no cookies; MIT software; data OpenStreetMap (ODbL) **[source: openfreemap.org, github hyperknot/openfreemap]**. Terms: "completely free … as-is, no warranties" **[source: openfreemap.org/tos]**; commercial use is not prohibited, but there is no SLA and the terms can change.
- Attribution **required**: `OpenFreeMap © OpenMapTiles Data from OpenStreetMap` (added automatically by MapLibre; manual when using other clients) **[source: openfreemap GitHub/API note]**.
- Format is **vector** tiles (style `https://tiles.openfreemap.org/styles/liberty`). Leaflet needs the `@maplibre/maplibre-gl-leaflet` bridge **plus `maplibre-gl`** (WebGL). Integration cost: +2 dependencies, a second lazy chunk (maplibre-gl is large; **size not measured here** — measure with `vite build` before adopting), WebGL fallback needed (some devices/in-app browsers), CSP additions for `tiles.openfreemap.org` (styles, sprites, glyphs, tiles), and Chinese label coverage must be checked for Taiwan at our zoom levels **[not verified]**.
- Effort estimate: ~1–2 days incl. tests; risk moderate (bundle, WebGL, label language). Self-hosting (PMTiles on R2) is a later option if availability matters; it would create paid-service exposure and is **not** proposed now.

**Verdict:** keep as the en-US/outside-Taiwan candidate and as Taiwan fallback layer only if NLSC refuses/fails. Do not make it the zh-TW default (no street-level Chinese label verification, heavier bundle).

## 3. Government data: is there a coordinate-bearing version, and reusable address→coordinate data?

Read-only review of data.gov.tw metadata **[source]**:
- 合法特定寵物業名單 (MOA, dataset 97070): fields are id, county code, name, address, items, pet type, permit no./expiry, owner, staff, evaluation, state — **no longitude/latitude**. Same for the city-level datasets seen (Taipei 特定寵物業分區名冊 / 夜間急診動物醫院, New Taipei 動物醫院一覽 `tel, name, zip, address, licence…`, Taichung, Taoyuan, 南投, 苗栗): name/address/phone/licence only. 經濟部 公司/商業登記 (特定寵物服務業 A401031) lists tax ID, name, address, status — also **no coordinates**.
- I found **no** open dataset in this pass that gives coordinates for these businesses. The MOA portal (`data.moa.gov.tw`) could not be reached from the sandbox, so a coordinate column in the raw JSON beyond the published field list is **[not verified]** — the earlier measured live samples (2,078 hospital / 6,001 boarding rows) already showed no coordinates.
- Address → coordinate (geocoding) legal options: (a) NLSC/TGOS address-locating services — terms, quota and whether results may be stored/redistributed were **not found/verified**; they are the natural Taiwan source and need a written answer from the operator; (b) public Nominatim — bulk geocoding banned (1 req/s, no systematic use) → not allowed for 8,000+ rows; (c) Google/Apple geocoding → excluded (paid / storage terms); (d) self-hosted Nominatim/Pelias with Taiwan OSM data → legal (ODbL) but costs a server and OSM address precision in Taiwan is uneven; (e) merchant-supplied coordinates (§5) → clean and free but only for merchants who register.
- **No** coordinate is created from district/city centroids; rows without a reliable point stay list-only (existing behaviour, tested).

**Verdict:** government rows stay list-only until the owner decides on (a) or (d). Ask NLSC/TGOS in the same email as §1.

## 4. Reusing the 營業戰略衛星 map module
The project folder (雙北戰略地圖App_Claude) was not among the folders connected to this session (Desktop, .codex, /Volumes), so its code could not be inspected; project notes say its location data relies on Google lookups, which the owner has ruled out for this site. **Not reusable as data/logic; UI behaviours already re-implemented.** If reuse is still wanted, the owner must connect that folder read-only; a 30-minute review would list its map engine, licence and data origin. No duplicate map development is planned: the existing Leaflet module is provider-independent and accepts any basemap config.

## 5. Merchant self-registration — what the repo already supports **[repo]**
- Table `owned_providers` (migrations/provider-data) has `latitude`/`longitude` REAL with range CHECKs; the contract requires both-or-neither and finite, in-range numbers; the owner form (`ProviderData.tsx`) already has optional 緯度/經度 inputs; public reads expose these columns. So **a place for merchant-entered coordinates exists**; no new feature is needed to start.
- Gaps (listed, **not built**): no `coordinate_source`/`verified` flag; no Taiwan-bounds check in the contract (the map applies it when plotting); I did not verify whether published provider rows are already merged into `/search` results — to confirm during implementation. No expansion beyond this note.

## 6. Failure behaviour (basemap down → list + external navigation)
Already true today **[repo]**: with no basemap or no coordinates the map shows an explanatory notice; the list and per-row navigation links (Google/Apple deep links built from a precise point or a street address; area-only searches marked approximate) remain. Navigation links are plain external URLs — no paid API.
Required for any real basemap (design, to be built in the implementation phase with tests): count Leaflet `tileerror` events; after N consecutive failures (e.g. 6) remove the tile layer, keep markers on a neutral background, show the notice 「底圖暫時無法載入，請使用清單與導航連結」; if Leaflet itself fails to load, render the list only. Never swap silently to an unapproved provider.

## 7. Why the homepage ads are not displayed **[repo; live state not verified]**
Not a rendering bug. By design:
1. `defaultAds` = 3 slots (`hero-2`, `hero-3`, `product-1`), all `enabled:false` with empty image/title/CTA/link. A slot is public only when it is complete (`ready()`: title + image URL + https target + CTA) **and** enabled **and** inside its schedule/region.
2. `/api/homepage-ads` returns `[]` when the D1 binding `SITE_ADS_DB` is absent, or when no row is enabled for the locale; any API failure also yields `[]` (page renders without the carousel). `wrangler.jsonc` binds `SITE_ADS_DB` and the preview R2 bucket `homepage-ads-images-preview`.
3. Region targeting columns need an unapproved optional DB migration; rows with region targets are refused until then.
4. When there are no active ads the section is intentionally not rendered (no empty placeholder); the brand hero (hero-1) is fixed and unaffected.
The preview API (`/api/homepage-ads`) could not be queried from this sandbox, so which of 1–2 applies on the live preview is **not verified**: Owner should open `/api/homepage-ads?locale=zh-TW&country=TW&city=` — `{"ads":[]}` = nothing enabled/complete; 503 = binding/DB problem. Official slots and Owner-admin wiring are unchanged and tested; my screenshots used mocked ad data, not real ads.

## 8. Data-source notice
Already delivered in V1.3.1: one visible credit line + expandable block holding every source link, the licence link and all original paragraphs (tests assert order and presence in both locales). A basemap credit line will be added next to it when a basemap is approved.

## 9. Recommendation and owner decisions
1. Approve contacting NLSC (one email): commercial/sponsored-site use of EMAP WMTS, exact attribution wording, request limits, and TGOS/NLSC address-locating terms (storage/redistribution).
2. After a written yes: implement NLSC open-data layer + attribution + tile-error fallback (≈1 day incl. tests), no new cost.
3. Defer OpenFreeMap to en-US/second phase after bundle size and label checks.
4. Government rows stay list-only; coordinates only from merchants (existing fields) or an approved geocoder. No centroids, no fake points.
5. Owner checks the ads API response (§7).
Unverified in this pass: live WMTS tile fetch, NLSC layer zoom range for non-open-data layers, MOA raw JSON columns, OpenFreeMap bundle size/Chinese labels, preview ads state, 營業戰略衛星 source.

Sources: maps.nlsc.gov.tw/MbIndex_qryPage.action?fun=2 · maps.nlsc.gov.tw/pro/use_clause.jsp · data.nat.gov.tw/dataset/17214 · data.nat.gov.tw/dataset/25108 · ws.ndc.gov.tw 資訊通報 328 · openfreemap.org · openfreemap.org/tos/ · github.com/hyperknot/openfreemap · data.gov.tw/dataset/97070 · data.gov.tw/en/datasets/126160, 83762, 25953, 94280, 121717 · data.gov.tw/dataset/41450, 82581.
