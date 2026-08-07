# Guardian OS Stability Sprint V1 Report

> 日期：2026-08-07
> Repository：`kevin00415-stack/pet-life-center-web`
> 工作分支：`agent/mobile-photo-crop-fix`（本機標示為目前 RC6 正式開發工作樹；遠端追蹤分支已不存在）
> 範圍：穩定性、效能與可維護性；不新增功能、不改 UI／Design／CSS、不改 Architecture／Platform

## 1. Stability Report

### Service 與共用邏輯

- 檢查 `device-store.ts`、`notifications.ts`、`audio-coordination.ts` 與照片處理流程。
- 通知排程函式各自處理不同業務情境，未強行合併，以免改變通知 ID、內容或排程行為。
- 回憶照片原本另有一套圖片解碼、縮放與壓縮程式；已改為共用既有 `prepareLocalPhoto`，統一檔案類型、10 MB 上限、1600 px 與壓縮失敗處理。

### Memory Leak／資源生命週期

- IndexedDB 每次操作完成後會關閉資料庫連線；版本變更時也會關閉舊連線。
- IndexedDB 開啟被阻擋後若稍後成功，不會遺留未使用連線。
- 錄音的 MediaStream、MediaRecorder、30 秒 Timer 在停止、失敗與元件卸載時完整清理。
- 音訊試聽的 Timer、Object URL、AudioContext 及播放失敗路徑完整清理。
- App Toast 改為單一 Timer；新訊息會取消舊 Timer，避免舊 Timer 提前清除新訊息。
- 通知音訊協調初始化部分失敗時，已建立的 Native Listener 會移除並允許重試。
- 既有 Event Listener、Interval 與 Object URL 經檢查均有對應清理。

### Async／Promise 錯誤處理

- Service Worker 註冊／更新、Native 音訊協調、通知診斷、儲存空間估算與 Audio 播放均補上 rejection handling。
- 核心新增、更新、刪除、通知、備份操作統一透過既有 Toast 回報失敗，並保留 Promise rejection 供呼叫端停止成功流程。
- 表單保存失敗後會解除 saving 狀態，且不會錯誤關閉仍含輸入內容的編輯畫面。
- 背景事件呼叫補上終端 catch，避免產生 unhandled rejection。

### Local Storage／IndexedDB

- Local Storage 讀取現在會拒絕 `null`、陣列及非物件內容並安全回復為空狀態。
- Local Storage 寫入遇到容量或權限錯誤時，會使用既有 Toast 提示，不產生未捕捉例外。
- IndexedDB request、transaction error、abort、blocked 與 unavailable 均有明確拒絕路徑。
- 單筆寫入會等待 transaction 真正完成，不再只等待 request success。
- 刪除毛孩及其 IndexedDB 關聯資料改為同一 read-write transaction，避免部分刪除。
- 備份會先完成 JSON、集合與所有 Data URL 驗證，再開始任何寫入。
- 備份恢復改為單一跨 store transaction；任一寫入失敗時整批回滾，避免部分恢復。
- Backup Format、`format: maohai-care-backup`、版本內容、DB 名稱、`DB_VERSION = 3` 與 Object Store Schema 均未修改。
- 保留舊備份只含 `reminders`、缺少其他選用集合時的相容性。

## 2. Performance Improvements

- 回憶照片與影片預覽元件使用 `React.memo`，編輯狀態變動時不再重建未變更媒體的 Object URL。
- App 的 `notify` callback 改為穩定參照，避免依賴它的 Settings effect 無謂重跑。
- 照片處理共用同一實作，移除重複 bitmap／canvas 流程。
- IndexedDB 連線生命週期縮短，降低長時間使用與資料庫升級時的資源占用。
- 大型衍生列表已使用 `useMemo`；體重歷史只渲染最近 5 筆、圖表只使用最近 12 筆、照片卡只顯示前 3 張。
- 本輪未導入 virtualization／新 lazy-loading UI：目前沒有分頁資料來源或核准的列表互動，導入會改變 UI／Architecture 並需要新依賴或產品決策。建議先以 1,000 筆測試資料量測後另案處理。

## 3. Bugs Fixed

1. IndexedDB connection 未關閉造成的長時間資源占用。
2. IndexedDB 寫入只等待 request、未等待 transaction commit。
3. 壞損備份可能在解析完所有媒體前開始部分寫入。
4. 備份恢復或毛孩刪除中途失敗可能留下跨 Store 不一致。
5. 錄音自動停止 Timer 在卸載後仍可能執行。
6. MediaRecorder 建立失敗後可能遺留麥克風 MediaStream。
7. AudioContext close、音檔播放與 Service Worker 更新可能產生 unhandled rejection。
8. Native Notification Listener 第二段初始化失敗時，第一個 Listener 可能遺留。
9. 連續 Toast 的舊 Timer 可能提前清除新訊息。
10. Local Storage 內容為合法 JSON 但非物件時，後續展開可能拋出例外。
11. 儲存失敗時部分表單可能永遠停留在 saving 狀態或錯誤進入成功流程。
12. 回憶照片處理與正式照片限制不一致，且 bitmap 失敗路徑可能未完整釋放。

## 4. Test Results

| 檢查 | 結果 | 證據 |
|---|---|---|
| Lint | PASS | `oxlint .`：0 error、0 warning；暫存完整工具鏈執行 `npm run lint -- src` 通過 |
| Unit Test | PASS | 7 test files、42 tests 全部通過；新增 5 個備份驗證／相容性測試 |
| Playwright | PASS（暫存 Smoke） | 1/1 通過，12.1 秒；首頁、設定導航、page error、Console Error |
| Diff Check | PASS | `git diff --check` 無 whitespace error |

Playwright 在受限網路第一次執行時只捕捉到 Google Fonts 請求的 `ERR_NETWORK_ACCESS_DENIED`。因本 Sprint 明確禁止修改 CSS／Design，正式碼未移除或替換字型；最終 Smoke 在測試層隔離該外部字型請求後，應用本身沒有 page error 或其他 Console Error。

Repository 目前沒有 Playwright dependency、config 或 npm script。本次使用另一個既有同 Repository Worktree 的鎖定工具鏈，在系統暫存副本執行 Smoke；若要讓 CI／每位開發者可重現，必須另案核准新增 Playwright 測試基礎設施。

## 5. Build Result

- **PASS** — `npm run build`
- TypeScript project build 通過。
- Vite production build 通過：4596 modules transformed。
- 主要輸出：JS 398.67 kB（gzip 120.22 kB）、CSS 76.13 kB（gzip 15.69 kB）。
- 正式工作樹的 `node_modules` 原先不完整；依規範未執行安裝。驗證改在系統暫存副本連接既有完整工具鏈完成，未修改 `package.json` 或 `package-lock.json`。

## 6. Files Changed

本 Sprint 修改：

- `src/App.tsx`
- `src/CareCalendar.tsx`
- `src/GrowthTracker.tsx`
- `src/MemoriesPage.tsx`
- `src/PetEditor.tsx`
- `src/RelaxPage.tsx`
- `src/ReminderEditor.tsx`
- `src/SettingsPage.tsx`
- `src/VetVisitPanel.tsx`
- `src/audio-coordination.ts`
- `src/device-store.ts`
- `src/local-photo.ts`
- `src/main.tsx`
- `src/device-store.test.ts`（新增）
- `docs/GUARDIAN_OS_STABILITY_REPORT_V1.md`（新增）

工作開始前已存在、非本 Sprint 建立的未提交修改包括 `src/App.css`、Legal Terms／i18n 檔案、`GUARDIAN_AI_TEAM.md` 與其他 `docs/` 內容；本 Sprint 未覆寫或清除它們。

## 7. Breaking Changes

- **無已知 Breaking Change。**
- 無新增功能、UI、CSS、Design、Architecture 或 Platform 修改。
- 無 API、資料格式、Backup Format、Storage Schema、DB version 或套件依賴修改。
- 備份恢復只增加先驗證與 transaction rollback；既有有效備份仍相容。

## Merge Readiness Notes

- 本 Sprint Diff 通過 Build、Lint、Unit Test 與暫存 Playwright Smoke。
- 目前工作樹包含 Sprint 前既有未提交修改，且目前分支的遠端追蹤已不存在；合併前必須由專案擁有者確認 RC6 目標分支與既有修改的歸屬。
- Repository 缺少可提交的 Playwright 基礎設施；依「不得新增依賴」規則，本 Sprint 未自行補建。若 Merge Rules 要求 Repository 內可直接執行 Playwright，這仍是合併前治理阻塞項目。
