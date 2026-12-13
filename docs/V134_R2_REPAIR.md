# Guardian V1.3.4 第二輪修復 — 逐項修正與驗證

固定基準：`7484d5fff2fc937f95527edc65a1c869518f629c`（Codex 驗收 FAIL）　分支：`claude/v134-gov-snapshot`
範圍：僅本機／隔離環境。未部署、未建立任何雲端資源、未連正式 D1、未啟用付費服務、未合併 main；未改 UI／App／廣告／商家安全機制。

## 1. 逐項修正
| 編號 | 問題 | 修正 | 證據（新增測試：`gov-snapshot-v134-r2.test.ts`；Codex 案例見 §3） |
|---|---|---|---|
| F01 | 失敗切換破壞 previous | 發布改為「不可變世代檔 `store/<cat>/<sha256>.json` ＋ 單一指標 `state/<cat>.json`」。指標一次 rename 同時決定 current 與 previous；current/previous 目錄只是由指標衍生的檢視，每次執行開頭自動修復。提交後檢視更新失敗 → 指標回滾。檔案與指標寫入後 `fsync`。 | 40 個故障注入點逐點檢查：兩檢視永遠是完整有效快照、失敗時位元組不變；Codex 的 `rename→current` 重現 PASS；舊版（僅檢視）資料自動接管 |
| F02 | producer／reader 容量不一致 | 單一規則：序列化後 **UTF-8 bytes ≤ 8,000,000**，同時用於 producer 自檢、發布器、build 閘門、reader；producer 超限 → `snapshot_too_large` 且保留 current；reader 以串流讀取，超限即中止（不再先讀完）。 | 位元組／字元差異案例、串流不超讀案例 |
| F03 | 額外私有欄位可公開 | 共用驗證改為**欄位白名單**（頂層、`name/address/source/location/registration`、manifest 全層級；多一個鍵即拒絕；`services` 必為空；來源 URL／名稱、國別、電話無標記／控制字元）。 | 11 種竄改案例（驗證時已重算 hash 與 digest，避免假通過） |
| F04 | 不可能日期 | `isCalendarDate` 往返驗證（2027-02-30、2027-13-01、閏日等）；醫院不得帶到期日。 | 7 種非法日期＋閏日 |
| F05 | license 未驗證 | 必須等於 `governmentLicense`；`rawRows ≥ records`、非負、≤20000；`publishedAt ≥ upstreamFetchedAt`；manifest 新增 `manifestDigest`（涵蓋整個 manifest；**不是簽章**，不證明發布者身分）。 | manifest 竄改案例 |
| F06 (Medium) | 無 secret 時各 isolate 不同 salt → 跨實例限流失效 | 有共用 D1 但無 secret：改用固定標籤（所有實例共用同一個桶），並在冷啟動記錄設定錯誤 `GOV_RATE_LIMIT_SECRET_missing`；無共用儲存才用隨機 salt。**上線清單：必須設定 `GOV_RATE_LIMIT_SECRET`**（未設時 IP 雜湊可被有 D1 讀取權者反推）。 | 12 個「換 isolate」請求只接受 6 次；Codex 案例 PASS |
| F07 (Medium) | 被拒絕仍寫 D1、舊列不清 | 已被拒絕的 IP／已達全域上限，於該視窗內在 isolate 記憶（以 D1 綁定為範圍、上限 5000）直接拒絕，**零 D1 語句**；每 isolate 每視窗一次、只刪 `gov-search:%` 且 `window < 現在−2`、每批 ≤200 列，並用 `waitUntil` 註冊。計數呼叫加 1.5 s 逾時（逾時＝失敗 → 較嚴格的 isolate 限流）。 | 500 次被拒請求 0 語句；全域上限後 360 次 0 語句；清理不碰他功能列；掛起計數器 1.5 s 內降級 |
| F08 | 到期 cache 隱藏新資產 | 到期的 cache 項目不採用；改讀資產／發布儲存，新鮮資料取代 cache；到期資料不寫入 cache。 | 2 案 |
| F09 | 合法 district 被 400 | API 白名單接回 `district`（即時路徑與快照路徑一致；仍須搭配城市，其餘未知參數仍 400）。 | 4 案；Codex 案例 PASS |
| — | 預設 build 缺快照仍成功 | `GOV_SNAPSHOT_REQUIRED=1`（發布建置）時缺檔／過期／無效一律中止；一般建置仍只警告。 | 3 種模式實測 |
| — | 缺 env 物件會 TypeError | `snapshotSearch(request, undefined)` 回 503 `snapshot_missing`。 | 1 案 |
| — | 真實資料暴露驗證過嚴 | 真實電話含「、」；改為「無標記／控制字元」規則（Codex 真實資料重播抓到）。 | `v134-realdata` PASS |

## 2. Mac → 雲端發布介面（隔離模擬）
`scripts/lib/gov-snapshot-publish.ts`：只發布「已提交且重新驗證」的世代；順序 blob → 讀回比對 SHA-256 → 指標 → 讀回比對；任何一步失敗，指標不變，訪客看到的不變。目標為介面：`directoryTarget`（資料夾模擬雲端，CLI `--publish-dir`）與 `kvRestTarget`（Cloudflare KV REST；僅以注入的 fetch 驗證請求形狀，**未連真實 Cloudflare、未接 CLI**，token 由呼叫端注入、不寫檔不入 log）。reader 在 `GOV_SNAPSHOTS`（KV 綁定，選用）與部署資產之間選「最新且有效」者；KV 空／壞／故障 → 部署資產保底。排程：`docs/launchd/*.example`（每小時＋登入觸發＋`--min-interval-hours 20`，補上「03:23 關機漏跑」；僅範本，未安裝）。

## 3. 測試結果（全部在 `claude/v134-gov-snapshot` 工作樹，隔離環境）
| 項目 | 結果 |
|---|---|
| 站內全套 `npm test` | 50 檔 **1122／1122**（既有 1066 全保留＋第二輪新增 56） |
| `tsc -p tsconfig.app.json`（現含 functions／scripts 的新檔） | PASS |
| `npm run build`：真實大小快照＋`GOV_SNAPSHOT_REQUIRED=1`；缺檔＋required；缺檔預設 | 通過／正確中止／警告 |
| `wrangler pages functions build` | 編譯成功（不等於邊緣執行成功） |
| Codex 交接包 新規格對應 221 案（含 9 案 jsdom DOM） | **221／221 PASS** |
| Codex 交接包 原始 221 案 | 219／221；2 案為**規格衝突**（假定公開路由即時抓政府；與需求 #3 相反）——與 Codex 第一輪結果相同，未改原檔 |
| Codex 新增 17 案 ＋ 真實資料重播 | 16／17＋1／1。唯一不過：`100 legitimate simultaneous users` 斷言「counter SQL 恰為 200」，那是 F07 的**舊成本**；修復後為 62（30×2 ＋ 第 31 個請求 2；其餘 0），30 通過／70 拒絕不變。已如實保留原檔，未放寬。 |
| 原始 SQL 50 案重播 | 47 PASS／2 歷史負向對照（刻意 FAIL）／1 BLOCKED（座標法律權利），與 Codex 分類一致 |
| 本機 workerd | 未執行（本沙箱無法啟動；Codex 端同樣 BLOCKED） |

## 4. 尚未解決的風險（誠實清單）
1. **容量**：預設 global=30/min、每 IP=6/min 只是示範值；100 人同時只有 30 人成功。需營運依真實流量核准（共享 NAT 亦受限）。
2. **未在真實 Cloudflare 驗證**：`ASSETS`、`caches.default`（TTL／PoP）、KV 一致性（最長約 60 秒）、D1 原子計數、CPU 10 ms（Free）。Node 本機 14–75 ms 不能換算。
3. **`GOV_RATE_LIMIT_SECRET` 必須設定**（見 F06），否則 IP 雜湊無金鑰。
4. **manifestDigest 不是簽章**：發布者信任來自受控部署／發布路徑與 KV 權杖保管。
5. **Mac 營運**：launchd 未安裝、未實機驗證；關機／睡眠／斷網復原、失敗**提醒**（告警）未實作；Mac 關機超過 7 天網站會明確 503。
6. **前端**對 503 仍是通用錯誤；來源說明文字仍寫「查詢時取得」，與快照機制不符（需 UI／文案核准，未改）。
7. `fsync` 與 rename 提供正常情況的耐久，**未做斷電／SIGKILL 實測**（只有檔案介面錯誤注入）。
8. F09 的 district 缺陷是基準既有缺陷，此輪一併修。
9. 後端 strict tsc 於 `_service.ts:178` 的既有型別問題（基準既有）未動。

## 5. 回滾
- 未部署；回滾 = 不合併／還原本分支提交。
- 部署後若需退回第一輪行為：還原本輪提交即可（資料格式 `manifestDigest` 為新增欄位，舊 reader 會拒絕新檔、新 reader 會拒絕舊檔 → **兩者需同時回滾，並以對應版本重新產生快照**）。
- 資料層：`state/<cat>.json` 指標＋`store/` 保留 current＋previous 兩個世代；KV 指標內含 `previous`；發布端可把指標改回前一世代而不需重新同步。
