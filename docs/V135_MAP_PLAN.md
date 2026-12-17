# V1.3.5 地圖開發方案（本機開發；未部署、未推送、未合併 main、未啟用任何付費 API、未建立任何雲端資源）

分支 `claude/official-site-map-v135`，基準 `431645a`（V1.3.4 round 2）。

## 1. 已實作（本機，已測）
| 項目 | 狀態 |
|---|---|
| 底圖：台灣與國際共用 OpenFreeMap（向量，MapLibre 嵌入 Leaflet，延遲載入） | 完成；`map-config.ts` `OPENFREEMAP`；NLSC 點陣圖層保留，仍須 `NLSC_APPROVED=true` 才啟用（不阻擋本案） |
| 進搜尋頁即顯示地圖，預設台灣全景 | 完成；無結果、載入中、無座標皆顯示 |
| 定位 | 使用者點「我的位置」才請求；瀏覽器已授權時自動移動；位置只用於移動地圖，不存、不送、不寫入網址或記錄 |
| 版面順序 搜尋→地圖→清單 | 順序已符合（既有測試守住）；手機上搜尋面板偏高，見 §5 |
| 地圖↔清單雙向連動 | 沿用既有機制（點標記捲到清單項、點清單「在地圖上顯示」移動地圖）；既有測試通過 |
| 無可靠座標 | 不畫標記，顯示說明；清單與外部導航連結照舊；`plottable()` 規則未動（座標來源須為 government / merchant-confirmed / approved-geocoder，台灣範圍內） |
| 圖磚失敗退場 | 連續錯誤達上限或 WebGL 失敗，移除底圖並顯示說明，清單與導航不受影響 |
| 淺紫暖色系、首頁廣告、Guardian 介紹 | 未更動 |

## 2. OpenFreeMap 評估
- 來源：openfreemap.org 首頁寫明公開實例「不限地圖瀏覽與請求數、免註冊、免金鑰、無 cookie」；服務條款頁（2025-02-26 版）寫明「as-is、無保證、隨時可能停止」，並禁止自動化收集資料（離線下載有上限）。**更正（依 Codex 取得的 2026-12-14 官方頁面）：** 首頁 FAQ 明寫「Is commercial usage allowed? Yes.」；服務條款為 2026-11-24 版（整合方須滿 18 歲或有權代表組織、禁止自動化收集資料、離線下載每次 ≤3,000 圖磚／≤50 MB／≤4 並行並帶可辨識 User-Agent）；首頁寫明「Attribution is required」（用 MapLibre 時會自動加入署名）。先前「商業使用未明講、2025-02-26 版」的敘述已過時，以此為準。寄信確認仍列為**選擇性**（非阻擋），由你決定是否寄出。
- 署名：已在地圖角落標示 OpenFreeMap／OpenMapTiles／OpenStreetMap（OSM 資料為 ODbL，須署名）。
- 中文街道標示：**NOT TESTED**。沙盒連不到圖磚主機，未能實際看到台灣中文街名；須在可連網的瀏覽器驗證。
- 手機效能：**NOT TESTED（真機）**。已確認 maplibre 為延遲載入、首頁不載入（建置後獨立 chunk）；真機 FPS、記憶體、流量未測。
- 可用性風險：無保證；已有退場機制。長期可評估自架 PMTiles（會產生費用，本案不做）。

## 3. 政府座標資料核對（data.gov.tw）
| 資料集 | 內容 | 座標 | 授權 | 更新 |
|---|---|---|---|---|
| 170207 | 臺南市寵物友善店家名冊（臺南市農業局），JSON／CSV | 有 經度、緯度 | 政府資料開放授權條款-第1版，免費 | 不定期（中繼資料 2025-05-29） |
| 162714 | 嘉義市寵物友善店家（嘉義市政府），CSV | 有 經度、緯度 | 政府資料開放授權條款-第1版，免費 | 每年（中繼資料 2026-05-08） |
- 依據：data.gov.tw 資料集頁面。**原始資料列未能下載**（沙盒不允許連到臺南／嘉義開放資料主機），所以筆數、座標是否在台灣範圍、有無空白座標**未驗證**，須由 Codex 或本機網路下載後逐列檢查。
- 重要：這兩份是「寵物友善店家」（餐廳、旅宿等），**不是**動物醫院／寵物業登記名單，且只涵蓋臺南、嘉義兩市。全國動物醫院（MOA 97070 等）仍無座標。
- 若要接入：屬新增資料類別與新來源，須走既有快照流程（驗證後才發布）、座標來源記為 `government`、保留授權標示；本案**未接入**，等你確認要不要新增「寵物友善店家」類別。
- 之前 Codex 取得的座標資料包我沒有收到，無法「重新核對」其內容；上述是對這兩個網址的獨立查證。

## 4. 預覽環境隔離評估（未建立任何資源）
現況（讀 `wrangler.jsonc`）：頂層設定即預覽用，綁定 MERCHANT_DB、PLACES_GUARD、PROVIDER_DB、SITE_ADS_DB 的資料庫 ID，且 `ADS_PREVIEW_WRITE_ENABLED`、`PROVIDER_WRITES_ENABLED` 為 true；`PLACES_GUARD` 的 ID 與 production 區段相同。我無法從 Cloudflare 後台確認這些是否為正式庫。
建議方案：
1. 預覽專用 D1：為上述四個綁定各建預覽用資料庫（命名 `*_PREVIEW`），預覽設定改綁新 ID；R2 圖片桶本來就是 `homepage-ads-images-preview`。
2. 預覽預設關寫入：`ADS_PREVIEW_WRITE_ENABLED=false`、`PROVIDER_WRITES_ENABLED=false`，需要測寫入時才臨時開啟。
3. PLACES_GUARD 預覽獨立 ID，避免預覽流量消耗正式限流額度。
4. 預覽網址不公開。
費用：我預期仍在 Cloudflare 免費額度內（D1 免費方案資料庫數量與讀寫額度的具體數字我沒有重新查證，須以你帳號方案為準）。建立資料庫會建立雲端資源，**須你同意後才做**。

## 5. 未解決／需要你決定
1. 手機上搜尋面板約 700px 高，地圖在首屏下方。要讓地圖更早出現，需壓縮表單（如縣市／行政區並排、說明文字移到地圖下），會動到已核定的 UI，須你同意。
2. 是否新增「寵物友善店家」類別接入臺南、嘉義座標（見 §3）。
3. OpenFreeMap 商業使用須向營運方書面確認；是否由你寄出。
4. 預覽隔離是否由我建立預覽資料庫。
5. NLSC 詢問信：全文見 `docs/NLSC_INQUIRY_DRAFT.md`，未寄出，待你確認寄件人資料。

---
# 第二階段（基準 0bf6f92）

## A. 手機搜尋表單簡化
- 搜尋頁表單改為精簡版：服務分類、搜尋範圍（縣市；選縣市後行政區並排）、「定位附近」＋「搜尋」同一列；關鍵字、定位說明、資料說明收進「進階條件與資料說明」（關鍵字有值時預設展開）。表單欄位與送出行為不變，收合不影響送出。
- 390×844 實測：表單高度 240px（行政區選定時 240px），地圖在第一屏（地圖頂端 y≈492px，可見約 350px）；360×740：238px，地圖可見約 250px；無橫向捲動。
- 淺紫暖色系、首頁、廣告、Guardian 介紹未更動。桌面版（≥700px）為四欄並排。

## B. 寵物友善店家（台南、嘉義）
- 已完成：離線驗證器（`scripts/lib/friendly-shops.mjs`、CLI `scripts/friendly-shops-verify.mjs`、17 個測試）。檢查：名稱／地址必填、地址須屬該縣市、座標必須是有限數字、非 0、台灣範圍內、落在該市範圍內；經緯度對調一律拒絕（不自動修正）；電話不含標記；去重（正規化後名稱＋地址相同，或同名且 30 公尺內）；統計每個拒絕原因，原始筆數＝通過＋拒絕＋重複。
- **尚未完成（BLOCKED）：原始資料驗證。** 兩份原始檔我的沙盒無法下載（臺南、嘉義開放資料主機不在允許清單）。下載屬需你同意的動作，請擇一：(a) 你在本機下載兩份檔後交給我或 Codex 跑 `node scripts/friendly-shops-verify.mjs --tainan <檔> --chiayi <檔>`；(b) 你授權我從 Mac 本機下載（我會先列出檔名、來源、大小再請你確認）。
- **未接入搜尋、未新增分類、未產生任何快照。** 原因：現有政府快照合約要求「登記字號與狀態」欄位，友善店家名冊沒有；需要新的快照種類與合約，且必須在原始資料驗證通過後才能做。

## C. OpenFreeMap 實測
- 已實測（真實 Chromium，圖磚主機以假樣式取代）：縮放控制、拖曳、標記點選與清單連動、定位按鈕（授權時移動並畫出位置點、位置不進網址）、底圖失敗退場。
- 修正：向量底圖的 worker 檔原本不會被輸出（會讓底圖永遠載不起來），已改為明確指定 worker 檔網址。
- 修正：瀏覽器已授權定位時，只有「沒有標記」才自動移到使用者附近；有搜尋結果時顯示結果範圍，使用者點按鈕才移動。
- **NOT TESTED：** 真實 OpenFreeMap 圖磚與台灣中文街名（沙盒無法連線）、真機縮放流暢度與流量。退場門檻（連續 6 次錯誤）在真實樣式下是否過於敏感，須連網驗證。

## D. 預覽與正式環境隔離
現況（讀 `wrangler.jsonc`）：預覽綁 MERCHANT_DB、PLACES_GUARD、PROVIDER_DB、SITE_ADS_DB 四個 D1；`PLACES_GUARD` 的資料庫 ID 與 production 區段相同（預覽流量會消耗正式限流資料）。我無法從 Cloudflare 後台確認這些是不是正式庫。
**已做（僅設定，未建立任何資源）：** 預覽預設 `ADS_PREVIEW_WRITE_ENABLED=false`、`PROVIDER_WRITES_ENABLED=false`；`PLACES_ENABLED=false`（Google 付費搜尋）維持關閉並有測試守住；設定檔不含任何 Google 地圖／Places 金鑰（有測試）。
**需要你核定才做（會建立資源）：** 為四個綁定各建一個預覽專用 D1，預覽設定改綁新 ID，`PLACES_GUARD` 預覽獨立。
免費額度（Cloudflare 文件）：Workers 免費方案每帳號最多 10 個 D1、每庫 500 MB、帳號總儲存 5 GB、每日讀 500 萬列、寫 10 萬列。你帳號目前已有的 D1 數量與方案我看不到；若已有 ≥7 個，新增 4 個會超過免費方案的 10 個上限，需改付費方案（Workers Paid 起 $5/月）——這是潛在額外費用，所以建立前須先在後台確認數量。


## E. V1.3.5 R2 最終缺陷修復（Codex 驗收 82aa178 = FAIL 之後）
| 項目 | 結果 |
|---|---|
| V135-F01（P1）底圖初始化 | 根因：`await import('leaflet')` 的 ESM namespace 沒有外掛註冊的 `maplibreGL`。新增 `maplibre-factory.ts` 依序從 namespace／`default`／`window.L` 取工廠，找不到就明確丟錯並走既有「底圖暫時無法載入」。**同時揭露第二個缺陷：**真正啟動後，樣式本身載入失敗（HTTP 500、主機被擋）只會產生 1 次 error，永遠到不了「連續 6 次」門檻，所以不會退場；已改為「樣式尚未載入就出錯＝立即退場」，圖磚錯誤仍維持連續 6 次。真實 build 檢查：canvas=1、worker=1、樣式請求已送出、無 page error。 |
| V135-F02（P2）預覽共用限流 DB | `PLACES_GUARD` 自預覽（頂層）綁定移除；僅當環境宣告 `PLACES_GUARD_SCOPE` 為 `production`／`isolated-preview` 才寫共用 D1。未宣告時**限流不關閉**，改走單一 isolate 內較嚴格限流（每 IP、全域各減半）並記錄 `shared_counter_not_declared_for_environment`。其他讀 `PLACES_GUARD` 的路徑（Guardian AI、_service）本來就在沒綁定時 fail-closed。**發布檢查清單：正式環境必須有 `PLACES_GUARD_SCOPE=production`（已寫入 `env.production.vars`），否則正式站會降級為 isolate 內限流。** 日後建立預覽專用 D1 時，綁定後把 scope 設為 `isolated-preview` 即可。 |
| 寵物友善店家 117 筆 | 臺南 77（原始 78，1 筆「喵森有限公司」經度 12.230155 在台灣範圍外，**未自動改成 120.230155**，排除並列於 `data/friendly-shops/EXCLUDED.json`）＋嘉義 40；重複 0；兩間共用座標的店保持兩筆。原始檔原樣放 `data/friendly-shops/raw/`（SHA-256 與 Codex 下載證據一致），`scripts/build-friendly-shops-data.mjs` 離線產生 `src/public-site/data/friendly-shops.json`。新分類 `pet-friendly-shop`，不經 D1、不寫任何資料庫；每筆結果卡顯示機關與資料集、擷取日期、授權連結（政府資料開放授權條款第 1 版）。 |
| 6 項工具鏈套件警告 | `npm audit`：vite 8.1.5、vitest 4.1.10、@vitest/mocker、postcss、nanoid、source-map-js 共 6 個節點（3 high / 3 moderate）。`npm audit --omit=dev` = **0**：全在開發／建置／測試鏈，不進入 Cloudflare Pages 執行環境。**未升級。** 本沙盒的 npm 在 `npm update`／`npm install --package-lock-only` 時出現 arborist 內部錯誤（`edgesOut`），無法產生可驗證的 lockfile 變更；不盲目 `npm audit fix`。建議：由你的環境執行定點升級 `vite@^8.4.3`（同主版）並重跑全部測試與 build 後再合併；vitest 5.x 屬跨主版，另案。 |
| 測試 | vitest 1162／1162（原 1142＋本輪新增 20）；e2e 40／40（原 32＋新增 8）；`tsc`、build 通過。 |
| NOT TESTED／BLOCKED | 真實 OpenFreeMap 圖磚、街道與中文地名畫面（沙盒連不到 tiles.openfreemap.org，截圖為無圖磚背景＋真實標記）→ **交 Codex 線上驗證，不宣告 PASS**；真實 GPS、真機；Cloudflare 帳號方案、D1 數量、實際綁定。 |

## F. R3 凍結與交接（Kevin 2026-12-16 核准開工後）
- 基準 1fe6272（V1.3.5 R2）→ 本版：只新增「預覽零寫入」執行期測試，並修正 gov-snapshot S3 恢復測試的時間炸彈（注入時鐘 T0+2d=2026-12-15 為絕對日期，真實時鐘過了該日後，殘留鎖永遠不會被判為過期；改為明確把殘留鎖的 mtime 設為過去，斷言不變）。搜尋器、地圖、資料、設定檔與 1fe6272 相同。
- 凍結範圍（Codex 不得修改）：搜尋邏輯、地圖引擎與底圖設定、定位、標記、導航、API（functions/）、資料與資料庫、wrangler.jsonc。Codex 只改 UI 視覺與排版（CSS／版面結構），不得觸及上述檔案；兩方不得同時修改同一頁面檔案。
- 已知給 Codex 的版面觀察：手機 390×844 時地圖可見約 261px（表單與地圖間有約 130px 說明區）；360×740 僅約 159px。若要更早露出地圖，屬版面調整。
- NOT TESTED（沙盒擋 tiles.openfreemap.org）：真實底圖圖磚、台灣中文街名、真機。Preview 網址由 Cloudflare 產生，沙盒無法查證。
