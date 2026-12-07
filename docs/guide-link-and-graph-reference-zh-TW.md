# OpenFoundry 繁中指南連結與示範物件關聯索引

本索引收錄繁中完整指南相關的 **39 筆本機 Markdown 連結**，以及病媒防治（`pest-control`）示範資料的 **47 個物件節點與 32 條物件連線**。

## 本機文件連結與章節錨點

盤點範圍涵蓋 `docs/guide-zh-TW.md` 內的所有本機連結，以及 README、繁中使用手冊、繁中技術文件中指向該指南的連結。每次出現各算一筆。39 筆連結指向 **31 個不同目的地**，其中 **20 筆**帶有章節錨點，涵蓋 **15 個不同錨點**。其餘 **18 筆**開啟檔案，**1 筆**開啟目錄。

「原始目標」保留來源 Markdown 中的寫法，相對於來源檔所在的資料夾。`#` 後方是頁面片段，用來定位標題。只有 `#...` 時會在同一份文件內跳轉，`檔案.md#...` 則會先開啟另一份文件。沒有片段的連結會開啟整份檔案或目錄。來源行號依本次盤點的版本標示，表內的目的地連結可直接開啟。

### README 和繁中指南的開頭

第 1 筆出自根目錄 `README.md`。第 2 至 3 筆出自 `docs/guide-zh-TW.md`。

| 編號與來源 | 連結文字與原始目標 | 目的地與用途 |
| --- | --- | --- |
| 01 · What is OpenFoundry? · 16 行 | 完整指南 · `docs/guide-zh-TW.md` | 從 README 的繁中資源入口開啟完整指南首頁，可在此找到 Console 操作、正式部署和 API 等章節。[OpenFoundry 完整指南](guide-zh-TW.md) |
| 02 · 指南開頭 · 5 行 | 繁體中文使用手冊 · `user-manual-zh-TW.md` | 從完整指南開啟偏重初次使用的手冊。手冊提供 Windows、macOS 和 Linux 的 Docker 示範啟動方式、第一次登入、資料探索及日常排錯。[OpenFoundry 使用手冊](user-manual-zh-TW.md) |
| 03 · 指南開頭 · 5 行 | 印尼文原文 · `../GUIDE.md` | 此項為盤點時的舊連結，原文已移除。操作程序、API 與已知限制請參閱現有的[繁中完整指南](guide-zh-TW.md)。 |

### 繁中指南的目錄

第 4 至 14 筆均出自 `docs/guide-zh-TW.md` 的「目錄」，並跳至同一份指南的二級標題。

| 編號與來源 | 連結文字與原始目標 | 目的地與用途 |
| --- | --- | --- |
| 04 · 9 行 | 快速啟動與服務 · `#快速啟動與服務` | 介紹 Bash 啟動步驟與示範內容，表列預設連接埠，以及 `start.sh` 和根目錄 Compose 各自啟動哪些服務。[快速啟動與服務](guide-zh-TW.md#快速啟動與服務) |
| 05 · 10 行 | 登入、權杖與授權 · `#登入權杖與授權` | 說明開發登入、正式 OAuth、機器帳號交換權杖，以及 Gateway 如何轉送經驗證的身分。標題中的頓號在錨點中省略。[登入、權杖與授權](guide-zh-TW.md#登入權杖與授權) |
| 06 · 11 行 | 首頁與導覽 · `#首頁與導覽` | 說明 Dashboard 統計、近期活動、快捷動作、全域搜尋和各側欄頁面的路徑。[首頁與導覽](guide-zh-TW.md#首頁與導覽) |
| 07 · 12 行 | Sanocare 儀表板與 Kelava 同步 · `#sanocare-儀表板與-kelava-同步` | 說明 `/sanocare` 的資料來源、KPI 和資料同步流程。錨點將英文字轉為小寫，空白轉成連字號。[Sanocare 儀表板與 Kelava 同步](guide-zh-TW.md#sanocare-儀表板與-kelava-同步) |
| 08 · 13 行 | 資料分析與應用建置 · `#資料分析與應用建置` | 集中介紹 Object Explorer、Network Graph、Contour、資料匯入、Workshop、Code Workbook、Scenarios 與 Actions。[資料分析與應用建置](guide-zh-TW.md#資料分析與應用建置) |
| 09 · 14 行 | 自動化與管理 · `#自動化與管理` | 說明 Monitors、Notifications、Webhooks，以及 Users、Groups 和 Audit Log 的操作與後端依賴。[自動化與管理](guide-zh-TW.md#自動化與管理) |
| 10 · 15 行 | AIP Chat · `#aip-chat` | 說明如何選取 Ontology 開始對話、環境變數決定供應商的順序，以及內建 `mock` 回覆的來源。[AIP Chat](guide-zh-TW.md#aip-chat) |
| 11 · 16 行 | 切換產業示範資料 · `#切換產業示範資料` | 說明可用的產業代號、`--industry` 與 `--reseed` 的行為，以及切換時既有 Ontology 和儲存檔如何影響結果。[切換產業示範資料](guide-zh-TW.md#切換產業示範資料) |
| 12 · 17 行 | 正式部署 · `#正式部署` | 導向正式 Compose 的啟動方式、資料庫遷移、第一個管理員、資料備份和隔離設定。[正式部署](guide-zh-TW.md#正式部署) |
| 13 · 18 行 | API 參考 · `#api-參考` | 導向以 Gateway 為基準的 API 路徑表，涵蓋驗證、Ontology、物件、管理、Models、Connectivity 和 v1 相容性。[API 參考](guide-zh-TW.md#api-參考) |
| 14 · 19 行 | 已知限制 · `#已知限制` | 導向驗證、權限、限流、Console、資料與部署方面的限制，可在遇到不完整結果或特定錯誤時查對。[已知限制](guide-zh-TW.md#已知限制) |

### 繁中指南正文中的參照

第 15 至 35 筆均出自 `docs/guide-zh-TW.md` 的正文。同一個檔案可能在不同操作步驟中被引用。

| 編號與來源 | 連結文字與原始目標 | 目的地與用途 |
| --- | --- | --- |
| 15 · 快速啟動與服務 · 53 行 | 技術文件 · `technical-guide-zh-TW.md#執行架構` | 跳至技術文件的「執行架構」，可查看 Vite、Gateway、後端服務與 PostgreSQL 的轉送關係、責任與連接埠。[執行架構](technical-guide-zh-TW.md#執行架構) |
| 16 · 登入、權杖與授權 · 57 行 | 使用手冊 · `user-manual-zh-TW.md#2-登入-console` | 跳至使用手冊的「2. 登入 Console」，查閱以瀏覽器完成本機示範登入的步驟。標題的序號保留，句點在錨點中省略。[登入 Console](user-manual-zh-TW.md#2-登入-console) |
| 17 · 登入、權杖與授權 · 68 行 | .env.example · `../.env.example` | 開啟環境變數範例，對照 OAuth、Gateway 驗證以及 Multipass 簽章金鑰相關設定名稱。[環境變數範例](../.env.example) |
| 18 · 登入、權杖與授權 · 72 行 | Foundry 權限模型對照 · `foundry-fidelity-zh-TW.md` | 開啟相容性文件全文，可核對 Organization、Marking、資源角色、角色繼承及平台管理員的政策例外。[Foundry 權限模型對照](foundry-fidelity-zh-TW.md) |
| 19 · 資料同步 · 106 行 | .env.example · `../.env.example` | 開啟與第 17 筆相同的範例。這裡用來查 Kelava PostgreSQL 和 SSH 轉送所需的環境變數名稱。[環境變數範例](../.env.example) |
| 20 · 資料同步 · 117 行 | 完整同步腳本 · `../scripts/sync-kelava.sh` | 開啟從 Kelava 匯入 `sanocare-kelava` Ontology 的腳本，可查看完整同步、`--recent` 和連線錯誤處理。[sync-kelava.sh](../scripts/sync-kelava.sh) |
| 21 · 資料同步 · 117 行 | 增量同步腳本 · `../scripts/sync-kelava-incremental.sh` | 開啟讀取上次同步時間並擷取新增或變更記錄的腳本，可查看時間戳記和每 15 分鐘排程的設定。[sync-kelava-incremental.sh](../scripts/sync-kelava-incremental.sh) |
| 22 · Monitors、Notifications 與 Webhooks · 163 行 | Kelava 監控初始化腳本 · `../scripts/seed-kelava-alerts.sh` | 開啟透過 API 建立五種 Kelava 營運監控的範例，可查觸發條件及監控觸發後執行的 effect。[seed-kelava-alerts.sh](../scripts/seed-kelava-alerts.sh) |
| 23 · Monitors、Notifications 與 Webhooks · 165 行 | 017 遷移 · `../db/migrations/017_sentinel_monitor_ontology.sql` | 開啟在 `sentinel_monitors` 新增 `ontology_rid` 欄位的 SQL。該欄位讓 PostgreSQL 部署可保存監控所屬的 Ontology。[017 遷移](../db/migrations/017_sentinel_monitor_ontology.sql) |
| 24 · 切換產業示範資料 · 191 行 | 啟動腳本 · `../start.sh` | 開啟主機啟動腳本，可查看 `--industry`、`--reseed`、產業切換偵測與儲存檔清理順序。[start.sh](../start.sh) |
| 25 · 切換產業示範資料 · 191 行 | 產業資料腳本 · `../scripts/demo/` | 開啟存放四套產業初始化腳本的目錄。病媒防治的節點和連線由其中的 `seed-pest-control.sh` 定義。[示範腳本目錄](../scripts/demo/) |
| 26 · 正式部署 · 195 行 | 已知限制 · `#已知限制` | 跳至指南內與第 14 筆相同的章節。此處用來查正式 Console 建置的 `VITE_API_URL` 變數名稱差異。[已知限制](guide-zh-TW.md#已知限制) |
| 27 · 正式部署 · 195 行 | 正式 Compose · `../deploy/docker-compose.yml` | 開啟正式部署的服務編排，可查 PostgreSQL、Redis、MinIO、Gateway 和 Console 的服務定義及資料卷設定。[正式 Compose](../deploy/docker-compose.yml) |
| 28 · 正式部署 · 195 行 | 環境設定範例 · `../deploy/.env.production` | 開啟與正式 Compose 配套的設定範例，可核對主機名、資料庫設定、OAuth 回呼和簽章金鑰相關變數。[正式環境設定範例](../deploy/.env.production) |
| 29 · 初始資料、備份與租戶 · 222 行 | 備份腳本 · `../scripts/backup.sh` | 開啟以 `pg_dump` 匯出並壓縮備份的腳本，可查 `DATABASE_URL`、備份目錄、保留天數和每日排程。[backup.sh](../scripts/backup.sh) |
| 30 · 初始資料、備份與租戶 · 224 行 | 多租戶遷移 · `../db/migrations/009_multi_tenancy.sql` | 開啟定義 `org_rid` 和 PostgreSQL 資料列級安全性（RLS）政策的 SQL，可查看政策如何讀取 `app.org_rid`。[多租戶遷移](../db/migrations/009_multi_tenancy.sql) |
| 31 · API 參考 · 228 行 | 技術文件 · `technical-guide-zh-TW.md#查詢-api` | 跳至技術文件的「查詢 API」，可用 PowerShell 或 Bash 範例實際查詢示範 Ontology、物件、Pipeline 和 Gateway 健康狀態。[查詢 API](technical-guide-zh-TW.md#查詢-api) |
| 32 · API v1 相容性 · 332 行 | README 的 v1 路由清單 · `../README.md#foundry-v1-api` | 跳至 README 的「Foundry v1 API」，可逐一查閱 v1 Ontology、物件、Action、資料集分支、交易及檔案操作的路徑。[Foundry v1 API](../README.md#foundry-v1-api) |
| 33 · 資料與部署 · 360 行 | 切換產業示範資料 · `#切換產業示範資料` | 跳至與第 11 筆相同的章節。讀者從「示範腳本重用首個 Ontology」的限制回到切換步驟。[切換產業示範資料](guide-zh-TW.md#切換產業示範資料) |
| 34 · 資料與部署 · 362 行 | RLS 遷移 · `../db/migrations/009_multi_tenancy.sql` | 開啟與第 30 筆相同的 SQL。此處用來直接對照第 35 筆的物件儲存程式，確認兩端使用的 PostgreSQL 工作階段設定。[RLS 遷移](../db/migrations/009_multi_tenancy.sql) |
| 35 · 資料與部署 · 362 行 | PostgreSQL 物件儲存 · `../services/svc-objects/src/store/pg-object-store.ts` | 開啟 PostgreSQL 物件儲存實作。這次盤點時，程式與第 34 筆的 SQL 均使用 `app.org_rid`。指南仍記載舊設定名稱 `app.current_org_rid`，實際隔離行為仍需以部署環境驗證。[PostgreSQL 物件儲存](../services/svc-objects/src/store/pg-object-store.ts) |

### 使用手冊與技術文件的回連

第 36 至 37 筆出自 `docs/user-manual-zh-TW.md`。第 38 至 39 筆出自 `docs/technical-guide-zh-TW.md`。

| 編號與來源 | 連結文字與原始目標 | 目的地與用途 |
| --- | --- | --- |
| 36 · 功能入口與目前限制 · 142 行 | 繁體中文完整指南 · `guide-zh-TW.md` | 從使用手冊的功能入口總表開啟完整指南首頁，接續查閱細部操作、部署和 API。[OpenFoundry 完整指南](guide-zh-TW.md) |
| 37 · 功能入口與目前限制 · 142 行 | 已知限制 · `guide-zh-TW.md#已知限制` | 從使用手冊的功能入口總表直接定位至完整指南的限制清單。與第 14、26 筆共用同一個錨點。[已知限制](guide-zh-TW.md#已知限制) |
| 38 · macOS 與 Linux（zsh / Bash） · 164 行 | 繁中 API 參考 · `guide-zh-TW.md#api-參考` | 從技術文件的查詢範例直接進入完整指南的 API 路徑表。與第 13 筆共用同一個錨點。[API 參考](guide-zh-TW.md#api-參考) |
| 39 · OAuth 與服務身分 · 172 行 | 繁中正式部署步驟 · `guide-zh-TW.md#正式部署` | 從技術文件的 OAuth 設定說明跳到指定部署檔、套用資料庫遷移和建立管理員的步驟。與第 12 筆共用同一個錨點。[正式部署](guide-zh-TW.md#正式部署) |

## 病媒防治示範的 47 個節點

每個節點是一筆由種子腳本建立的 Ontology 物件。以物件類型和主鍵辨識節點。「進入／出去」表示下節 32 條種子連線中，以該節點為終點或起點的筆數。物件屬性中的客戶、技師、工單等主鍵是資料欄位，只有腳本明確寫入的關聯才計入這兩欄。[病媒防治種子腳本](../scripts/demo/seed-pest-control.sh)

其中 29 個節點至少有一條種子連線，另有 18 個節點的進入與出去數皆為 0，包括一位客戶、一位技師、全部八項產品與八筆排程。清單以種子腳本為準。Console 的 Network Graph 實際顯示會受載入範圍、分頁和 Gateway 限流影響。[Network Graph 已知限制](guide-zh-TW.md#已知限制)

### 客戶 Customer（8 個）

| 主鍵 | 示範資料與識別資訊 | 進入／出去 |
| --- | --- | --- |
| `CUST-001` | PT Maju Jaya Food，Bekasi，商業客戶，使用中。 | 0／3 |
| `CUST-002` | Hotel Grand Mercure Kemayoran，Jakarta Pusat，商業客戶，使用中。 | 0／2 |
| `CUST-003` | Budi Hartono，Tangerang Selatan，住宅客戶，使用中。 | 0／1 |
| `CUST-004` | Restoran Padang Sederhana Sudirman，Jakarta Selatan，商業客戶，使用中。 | 0／2 |
| `CUST-005` | Siti Rahayu，Depok，住宅客戶，使用中。 | 0／2 |
| `CUST-006` | Gudang Tokopedia Cikupa，Tangerang，商業客戶，使用中。 | 0／2 |
| `CUST-007` | RS Pondok Indah，Jakarta Selatan，商業客戶，使用中。 | 0／2 |
| `CUST-008` | Ahmad Fauzi，Bogor，住宅客戶，停用。 | 0／0 |

### 技師 Technician（5 個）

| 主鍵 | 示範資料與識別資訊 | 進入／出去 |
| --- | --- | --- |
| `TECH-001` | Agus Prasetyo，負責 Jakarta Selatan，專長為白蟻，出勤中。 | 0／3 |
| `TECH-002` | Dedi Kurniawan，負責 Jakarta Pusat，專長為一般病媒，可派工。 | 0／4 |
| `TECH-003` | Rizky Ramadhan，負責 Tangerang，專長為燻蒸，可派工。 | 0／0 |
| `TECH-004` | Wahyu Setiawan，負責 Bekasi，專長為鼠類，出勤中。 | 0／4 |
| `TECH-005` | Fajar Nugroho，負責 Depok，專長為蚊蟲，可派工。 | 0／1 |

### 服務工單 ServiceJob（8 個）

| 主鍵 | 示範資料與識別資訊 | 進入／出去 |
| --- | --- | --- |
| `JOB-2026-001` | 2026-03-10，鼠類的防治處理，客戶 `CUST-001`，技師 `TECH-004`，已完成。 | 2／1 |
| `JOB-2026-002` | 2026-03-11，蟑螂的防治處理，客戶 `CUST-002`，技師 `TECH-002`，已完成。 | 2／1 |
| `JOB-2026-003` | 2026-03-12，白蟻的檢查，客戶 `CUST-003`，技師 `TECH-001`，進行中。 | 2／0 |
| `JOB-2026-004` | 2026-03-12，蟑螂的緊急服務，客戶 `CUST-005`，技師 `TECH-002`，已排定。 | 2／1 |
| `JOB-2026-005` | 2026-03-08，蟑螂的防治處理，客戶 `CUST-004`，技師 `TECH-002`，已完成。 | 2／1 |
| `JOB-2026-006` | 2026-03-13，鼠類的防治處理，客戶 `CUST-006`，技師 `TECH-004`，已排定。 | 2／1 |
| `JOB-2026-007` | 2026-03-15，一般病媒的檢查，客戶 `CUST-007`，技師 `TECH-001`，已排定。 | 2／1 |
| `JOB-2026-008` | 2026-03-24，鼠類的後續追蹤，客戶 `CUST-001`，技師 `TECH-004`，已排定。 | 2／0 |

### 防治產品 TreatmentProduct（8 個）

| 主鍵 | 示範資料與識別資訊 | 進入／出去 |
| --- | --- | --- |
| `PRD-001` | Advion Cockroach Gel Bait，目標為蟑螂，示範庫存 45。 | 0／0 |
| `PRD-002` | Brodifacoum Bait Block，目標為鼠類，示範庫存 200。 | 0／0 |
| `PRD-003` | Demand CS (Lambda-cyhalothrin)，目標為一般病媒，示範庫存 30。 | 0／0 |
| `PRD-004` | Termidor SC (Fipronil)，目標為白蟻，示範庫存 15。 | 0／0 |
| `PRD-005` | Maxforce FC Magnum，目標為蟑螂，示範庫存 38。 | 0／0 |
| `PRD-006` | Vikane Gas Fumigant，目標為白蟻，示範庫存 8。 | 0／0 |
| `PRD-007` | Mosquito Larvicide Granules (BTI)，目標為蚊蟲，示範庫存 60。 | 0／0 |
| `PRD-008` | Snap-E Mouse Trap，目標為鼠類，示範庫存 150。 | 0／0 |

### 發票 Invoice（6 個）

| 主鍵 | 示範資料與識別資訊 | 進入／出去 |
| --- | --- | --- |
| `INV-2026-001` | 發票日期 2026-03-10，客戶 `CUST-001`，對應工單 `JOB-2026-001`，含稅金額 3,885,000，已付款。 | 2／0 |
| `INV-2026-002` | 發票日期 2026-03-11，客戶 `CUST-002`，對應工單 `JOB-2026-002`，含稅金額 5,550,000，已寄送。 | 2／0 |
| `INV-2026-003` | 發票日期 2026-03-08，客戶 `CUST-004`，對應工單 `JOB-2026-005`，含稅金額 1,998,000，已付款。 | 2／0 |
| `INV-2026-004` | 發票日期 2026-03-12，客戶 `CUST-005`，對應工單 `JOB-2026-004`，含稅金額 832,500，草稿。 | 2／0 |
| `INV-2026-005` | 發票日期 2026-03-13，客戶 `CUST-006`，對應工單 `JOB-2026-006`，含稅金額 8,325,000，草稿。 | 2／0 |
| `INV-2026-006` | 發票日期 2026-03-15，客戶 `CUST-007`，對應工單 `JOB-2026-007`，含稅金額 9,435,000，草稿。 | 2／0 |

### 車輛 Vehicle（4 個）

| 主鍵 | 示範資料與識別資訊 | 進入／出去 |
| --- | --- | --- |
| `VHC-001` | Toyota HiAce，指派給 `TECH-001`，使用中。 | 1／0 |
| `VHC-002` | Mitsubishi L300，指派給 `TECH-004`，使用中。 | 1／0 |
| `VHC-003` | Honda PCX 160，指派給 `TECH-005`，使用中。 | 1／0 |
| `VHC-004` | Daihatsu Gran Max，指派給 `TECH-002`，維修中。 | 1／0 |

### 排程 Schedule（8 個）

| 主鍵 | 示範資料與識別資訊 | 進入／出去 |
| --- | --- | --- |
| `SCH-2026-001` | 2026-03-12 08:00-10:00，檢查，客戶 `CUST-003`，技師 `TECH-001`，車輛 `VHC-001`，工單 `JOB-2026-003`，已確認。 | 0／0 |
| `SCH-2026-002` | 2026-03-12 10:00-12:00，緊急服務，客戶 `CUST-005`，技師 `TECH-002`，車輛 `VHC-004`，工單 `JOB-2026-004`，已確認。 | 0／0 |
| `SCH-2026-003` | 2026-03-13 08:00-10:00，防治處理，客戶 `CUST-006`，技師 `TECH-004`，車輛 `VHC-002`，工單 `JOB-2026-006`，已確認。 | 0／0 |
| `SCH-2026-004` | 2026-03-13 19:00-21:00，防治處理，客戶 `CUST-002`，技師 `TECH-002`，車輛 `VHC-001`，工單欄位為空，待確認。 | 0／0 |
| `SCH-2026-005` | 2026-03-15 08:00-10:00，檢查，客戶 `CUST-007`，技師 `TECH-001`，車輛 `VHC-001`，工單 `JOB-2026-007`，已確認。 | 0／0 |
| `SCH-2026-006` | 2026-03-24 08:00-10:00，後續追蹤，客戶 `CUST-001`，技師 `TECH-004`，車輛 `VHC-002`，工單 `JOB-2026-008`，已確認。 | 0／0 |
| `SCH-2026-007` | 2026-03-14 21:00-23:00，防治處理，客戶 `CUST-004`，技師 `TECH-002`，車輛 `VHC-001`，工單欄位為空，待確認。 | 0／0 |
| `SCH-2026-008` | 2026-03-16 08:00-10:00，檢查，客戶 `CUST-009`，技師 `TECH-003`，車輛 `VHC-001`，工單欄位為空，待確認。 | 0／0 |

排程 `SCH-2026-008` 的 `customerId` 為 `CUST-009`。腳本只建立到 `CUST-008`，所以 `CUST-009` 不在 47 個節點或 32 條連線中。

## 病媒防治示範的 32 條連線

方向依種子腳本建立時的來源與目標。Ontology 定義了八種連結類型，這 32 條實際寫入的連線使用下列五種。每列代表一筆種子關聯，編號依腳本建立順序排列。[病媒防治種子腳本](../scripts/demo/seed-pest-control.sh)

### 客戶的服務工單 CustomerHasJobs（8 條）

方向為 `Customer` → `ServiceJob`。

| 編號 | 起點主鍵 | 終點主鍵 | 關聯含義 |
| --- | --- | --- | --- |
| 01 | `CUST-001` | `JOB-2026-001` | 客戶 `CUST-001` 的服務工單為 `JOB-2026-001`。 |
| 02 | `CUST-001` | `JOB-2026-008` | 客戶 `CUST-001` 的服務工單為 `JOB-2026-008`。 |
| 03 | `CUST-002` | `JOB-2026-002` | 客戶 `CUST-002` 的服務工單為 `JOB-2026-002`。 |
| 04 | `CUST-003` | `JOB-2026-003` | 客戶 `CUST-003` 的服務工單為 `JOB-2026-003`。 |
| 05 | `CUST-004` | `JOB-2026-005` | 客戶 `CUST-004` 的服務工單為 `JOB-2026-005`。 |
| 06 | `CUST-005` | `JOB-2026-004` | 客戶 `CUST-005` 的服務工單為 `JOB-2026-004`。 |
| 07 | `CUST-006` | `JOB-2026-006` | 客戶 `CUST-006` 的服務工單為 `JOB-2026-006`。 |
| 08 | `CUST-007` | `JOB-2026-007` | 客戶 `CUST-007` 的服務工單為 `JOB-2026-007`。 |

### 客戶的發票 CustomerHasInvoices（6 條）

方向為 `Customer` → `Invoice`。

| 編號 | 起點主鍵 | 終點主鍵 | 關聯含義 |
| --- | --- | --- | --- |
| 09 | `CUST-001` | `INV-2026-001` | 客戶 `CUST-001` 關聯至發票 `INV-2026-001`。 |
| 10 | `CUST-002` | `INV-2026-002` | 客戶 `CUST-002` 關聯至發票 `INV-2026-002`。 |
| 11 | `CUST-004` | `INV-2026-003` | 客戶 `CUST-004` 關聯至發票 `INV-2026-003`。 |
| 12 | `CUST-005` | `INV-2026-004` | 客戶 `CUST-005` 關聯至發票 `INV-2026-004`。 |
| 13 | `CUST-006` | `INV-2026-005` | 客戶 `CUST-006` 關聯至發票 `INV-2026-005`。 |
| 14 | `CUST-007` | `INV-2026-006` | 客戶 `CUST-007` 關聯至發票 `INV-2026-006`。 |

### 技師獲派的工單 TechnicianAssignedJobs（8 條）

方向為 `Technician` → `ServiceJob`。

| 編號 | 起點主鍵 | 終點主鍵 | 關聯含義 |
| --- | --- | --- | --- |
| 15 | `TECH-001` | `JOB-2026-003` | 技師 `TECH-001` 獲派工單 `JOB-2026-003`。 |
| 16 | `TECH-001` | `JOB-2026-007` | 技師 `TECH-001` 獲派工單 `JOB-2026-007`。 |
| 17 | `TECH-002` | `JOB-2026-002` | 技師 `TECH-002` 獲派工單 `JOB-2026-002`。 |
| 18 | `TECH-002` | `JOB-2026-004` | 技師 `TECH-002` 獲派工單 `JOB-2026-004`。 |
| 19 | `TECH-002` | `JOB-2026-005` | 技師 `TECH-002` 獲派工單 `JOB-2026-005`。 |
| 20 | `TECH-004` | `JOB-2026-001` | 技師 `TECH-004` 獲派工單 `JOB-2026-001`。 |
| 21 | `TECH-004` | `JOB-2026-006` | 技師 `TECH-004` 獲派工單 `JOB-2026-006`。 |
| 22 | `TECH-004` | `JOB-2026-008` | 技師 `TECH-004` 獲派工單 `JOB-2026-008`。 |

### 技師的指派車輛 TechnicianDrivesVehicle（4 條）

方向為 `Technician` → `Vehicle`。

| 編號 | 起點主鍵 | 終點主鍵 | 關聯含義 |
| --- | --- | --- | --- |
| 23 | `TECH-001` | `VHC-001` | 技師 `TECH-001` 獲派車輛 `VHC-001`。 |
| 24 | `TECH-002` | `VHC-004` | 技師 `TECH-002` 獲派車輛 `VHC-004`。 |
| 25 | `TECH-004` | `VHC-002` | 技師 `TECH-004` 獲派車輛 `VHC-002`。 |
| 26 | `TECH-005` | `VHC-003` | 技師 `TECH-005` 獲派車輛 `VHC-003`。 |

### 工單對應的發票 JobHasInvoice（6 條）

方向為 `ServiceJob` → `Invoice`。

| 編號 | 起點主鍵 | 終點主鍵 | 關聯含義 |
| --- | --- | --- | --- |
| 27 | `JOB-2026-001` | `INV-2026-001` | 工單 `JOB-2026-001` 對應發票 `INV-2026-001`。 |
| 28 | `JOB-2026-002` | `INV-2026-002` | 工單 `JOB-2026-002` 對應發票 `INV-2026-002`。 |
| 29 | `JOB-2026-004` | `INV-2026-004` | 工單 `JOB-2026-004` 對應發票 `INV-2026-004`。 |
| 30 | `JOB-2026-005` | `INV-2026-003` | 工單 `JOB-2026-005` 對應發票 `INV-2026-003`。 |
| 31 | `JOB-2026-006` | `INV-2026-005` | 工單 `JOB-2026-006` 對應發票 `INV-2026-005`。 |
| 32 | `JOB-2026-007` | `INV-2026-006` | 工單 `JOB-2026-007` 對應發票 `INV-2026-006`。 |
