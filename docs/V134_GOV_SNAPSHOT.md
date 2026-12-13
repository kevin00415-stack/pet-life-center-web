# Guardian V1.3.4 — 政府搜尋穩定性：快照架構 成本評估／測試證據／回滾方案

基準：`5f3083a0953d0a8bcc76f5b00bfaaf66be199db9`　分支：`claude/v134-gov-snapshot`
狀態：**僅本機實作。未部署、未建立任何雲端資源、未啟用付費服務、未合併 main。** 交由 Codex 獨立驗收。

## 1. 架構（對應 9 項要求）
Mac 每日同步 → 驗證 → 完整快照（含 manifest）→ 隨網站建置發佈為靜態資產 → API 只讀快照。

| # | 要求 | 實作 |
|---|---|---|
| 1 | Mac 每日同步 | `scripts/gov-snapshot-sync.mjs`（launchd 範本為提案，未安裝；建議 03:23 Asia/Taipei） |
| 2 | 驗證成功才更新、保留上一版 | staging → 自檢 `validateSnapshot` → current→previous → 原子 rename；失敗保持 current 位元組不變；筆數下降 >30% 需人工 `--accept-shrink` |
| 3 | 官網只讀快照 | `onRequest` = `snapshotSearch`；公開路徑不再對政府來源發請求（舊 live 路徑僅留作診斷／參考 `resourceSearch`） |
| 4 | Mac 關機不影響 | 快照是部署內靜態檔；24h 後標示 `delayed`，仍可搜尋 |
| 5 | >7 天停用並提示 | 503 `{error:'government_source_unavailable', stage:'snapshot_expired'}`，絕不回空 200 |
| 6 | 快取／獨立限流／失敗保護 | isolate 記憶體 60 分＋in-flight 合併＋Cache API（key 與使用者輸入無關）；`gov-rate-limit.ts`（每 IP 6／全域 30 每分鐘，HMAC key，不存 IP／關鍵字）；計數器故障 → 更嚴格的本機降級限流，絕不無限制 |
| 7 | 憑證不進 GitHub | 同步程式不讀環境變數、不送授權標頭；`.gitignore` 加入 `.dev.vars`、`*.pem/*.key/*.token`、`.gov-snapshots-out/`；測試掃描所有追蹤檔 |
| 8 | 保留既有測試 | 既有 1000 項全數保留；其中 1 項斷言依需求 #3 改寫（見 §4） |
| 9 | 成本／證據／回滾 | 本文件 |

## 2. 成本評估（以真實 MOA 資料實測，本機）
| 項目 | hospital | pet-boarding |
|---|---|---|
| 上游原始 | 453,229 B／2,078 列 | 2,643,878 B／6,002 列 |
| 快照（正規化公開欄位） | 1,699,501 B／2,066 筆 | 2,502,444 B／2,686 筆 |
| gzip | 114,561 B | 194,384 B |

- 同步 2 個來源本機 175 ms（含驗證與寫檔）；搜尋冷啟 39 ms、熱 5.4 ms／次（記憶體，Node）。
- 真實資料下，快照路徑與舊 live 路徑結果逐筆相同（臺北／新北、關鍵字，排除 fetchedAt）。快照不含「負責獸醫」等個資欄位。
- 兩份快照共 ≈4.2 MB，遠低於 Pages 單檔 25 MiB 上限；每日一次重建佈署 ≈30 builds／月（Free 額度 500／月；帳號實際額度**未驗證**）。
- 每次搜尋 0 次政府請求；靜態資產讀取不計 Workers 請求費用的額外項目；Free 的 Workers 100k req/day、10 ms CPU 為文件值，**帳號未驗證**。
- 預估新增費用：0（不使用 R2／KV／付費 D1；D1 計數器綁定需另行核准，未核准前使用 isolate 記憶體限流，行為已測）。

## 3. 測試證據（`src/public-site/gov-snapshot-v134.test.ts`，66 項；全套 1066／1066 通過）
| 編號 | 情境 | 結果 |
|---|---|---|
| V01／S1 | Mac 關機 3 天仍可搜尋、零對外請求 | PASS |
| V02／S2 | 政府下載失敗（timeout／network／403／redirect／過大／非 JSON／schema／空）不覆蓋 | PASS（8 類） |
| V03／S3 | 同步任一步驟中斷無半成品（22 個注入點＋殘留清理、鎖競爭、過期鎖） | PASS |
| V04／S4 | >7 天 503 提示；7d−1ms 仍可用；缺檔／SPA 回 HTML／雜湊錯／類別錯／未來時間／空檔／來源 URL 異常 → 503 | PASS |
| C01／S5 | 100 種查詢 0 次政府請求、每類別 ≤1 次資產讀取；20 併發僅 1 次載入 | PASS |
| C02 | 冷快取、損毀快取、快取故障皆不失敗；key 與查詢無關 | PASS |
| C03 | 與舊 live 實作結果一致（含 SOS） | PASS（合成＋真實資料） |
| C05／C06／C07 | 時間戳為同步時間；許可證台北午夜失效不需重同步；24h 邊界 | PASS |
| A01 | 429＋Retry-After；每 IP／全域；視窗重置；429 不讀資產 | PASS |
| A02 | 非法方法／來源／參數先擋，不計數 | PASS |
| A03 | 計數器故障 → 降級限流，不放行、不下載 | PASS |
| S6 | 偽造 XFF／no-cache／參數花招／缺 IP 皆無法繞過 | PASS |
| S7 | 追蹤檔無 token／私鑰／secret；.gitignore；同步碼不碰 env | PASS |
| P01–P03、R01–R02 | 建置閘門（有效複製／無檔警告／無效中止／過期警告）、CLI 非法參數 exit 64、`npm run build` 於真實快照通過 | PASS |

**未能執行／證據缺口（BLOCKED／NOT TESTED）**
- 「221 項獨立回歸案例」：不在此儲存庫，無法本機執行，**未驗證**，請 Codex 以其案例集驗收。
- GitHub Actions 原始失敗紀錄：交接包標示「待補證據」，未補，不影響本機實作。
- 真正的 Cloudflare Pages／Workers 邊緣行為（`caches.default`、`ASSETS` 綁定、D1 計數器）：僅以本機替身測試，**未在真實環境驗證**（依限制不部署）。
- launchd 實機排程：僅提案。

## 4. 對既有測試的變更（誠實揭露）
`places.test.tsx`「old Google detail endpoint is gone…」原斷言「公開路由會即時請求政府端點」，與需求 #3 直接衝突；已改為：以有效快照回應 200、1 筆、且對上游 `fetch` **零次呼叫**，並保留「忽略 Google 設定」的原意。未刪除或降低其他斷言。另為使新測試納入型別檢查，將 `GovernmentSourceError` 改為非參數屬性寫法（行為不變）。

## 5. 需營運確認的決策
24h／7d 門檻、>30% 筆數下降門檻、限流數值（6／30 每分鐘）、限流故障策略、D1 計數器綁定核准、快照發佈機制（目前：本機產出 → 人工放入 `data/gov-snapshots/` → 建置閘門驗證 → 部署，部署需另行核准）。
前端對 503 僅顯示通用錯誤；專屬「服務暫停」文案屬 UI 變更，未動，待核准。

## 6. 回滾
- 未部署，回滾 = 不合併／刪除分支。
- 若日後部署後需回退：還原 `functions/api/places/search.ts` 的 `onRequest` 為 `({request}) => resourceSearch(request)`（舊 live 路徑完整保留），或 `git revert` 本分支提交；`data/gov-snapshots/` 與靜態資產可直接移除，其餘功能不受影響。
- 資料層回滾：`previous/<category>.json` 保留上一個有效版本。
