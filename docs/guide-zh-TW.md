# OpenFoundry 完整指南（繁體中文）

OpenFoundry 提供一部分 Foundry 相容 API，可用於本機開發、測試與營運資料展示。Console 預設在 `http://localhost:3000`，Gateway 預設在 `http://localhost:8080`。

本指南介紹 Console 操作、Sanocare／Kelava、正式部署、API 與已知限制。使用手冊提供各平台的 Docker 安裝及第一次登入流程。[繁體中文使用手冊](user-manual-zh-TW.md)

## 目錄

- [快速啟動與服務](#快速啟動與服務)
- [登入、權杖與授權](#登入權杖與授權)
- [首頁與導覽](#首頁與導覽)
- [Sanocare 儀表板與 Kelava 同步](#sanocare-儀表板與-kelava-同步)
- [資料分析與應用建置](#資料分析與應用建置)
- [自動化與管理](#自動化與管理)
- [AIP Chat](#aip-chat)
- [切換產業示範資料](#切換產業示範資料)
- [正式部署](#正式部署)
- [API 參考](#api-參考)
- [已知限制](#已知限制)

## 快速啟動與服務

如果在主機上以 Bash 執行開發環境，請先在專案根目錄安裝依賴並建置工作區。啟動腳本會終止占用 `8080–8088`、`8092` 和 `3000` 的程序，請先確認這些連接埠可由 OpenFoundry 使用。

```bash
pnpm install
pnpm build
bash start.sh
```

開啟 Console 後，預設的病媒防治（`pest-control`）示範包含 1 個 Ontology、7 種物件類型、8 種連結類型、4 種 Action 類型、47 筆物件、5 條 Pipeline、5 個資料集及 3 個函式。這 47 筆物件包括 8 個客戶、5 位技師、8 張工單、8 項產品、6 張發票、4 輛車和 8 筆排程。沒有設定 `DATABASE_URL` 時，服務依自身實作使用記憶體或 `/tmp/openfoundry-data` 下的檔案。多個 checkout 共用同一個檔案路徑，可能互相覆寫。

| 元件 | 預設連接埠 | `start.sh` | 根目錄 Compose |
| --- | --- | --- | --- |
| Console（React／Vite） | 3000 | 啟動 | 啟動 |
| Gateway、Ontology、Objects、Actions、Multipass、Datasets | 8080–8085，按所列順序 | 啟動 | 啟動 |
| Compass | 8086 | 需列入 `OPENFOUNDRY_SERVICES` | 啟動，採用記憶體儲存 |
| Admin、Functions | 8087、8088 | 啟動 | 啟動 |
| Webhooks | 8089 | 需列入 `OPENFOUNDRY_SERVICES` | 啟動 |
| Media | 8090 | 需列入 `OPENFOUNDRY_SERVICES` | 另外啟動 |
| Sentinel | 8091 | 啟動 | 啟動，採用記憶體儲存 |
| AIP | 8092 | 啟動 | 啟動 |
| PostgreSQL | 容器 5432，主機預設 5434 | Docker 可用時嘗試啟動 | 啟動 |

根目錄 Compose 的每個服務約佔 100 MB。在 `.env` 設定 `OPENFOUNDRY_SERVICES` 可只啟動列出的服務，例如 `OPENFOUNDRY_SERVICES=gateway ontology objects actions multipass admin`。初始化資料需要 `ontology`，Console 登入需要 `multipass`，未列出的服務經 Gateway 存取時回傳 `502`。`start.sh` 也讀取 `OPENFOUNDRY_SERVICES`。它預設不監看原始碼，需要熱重載的服務請列在 `OPENFOUNDRY_WATCH`，例如 `OPENFOUNDRY_WATCH="ontology objects"`；設為 `all` 會監看全部服務，每個服務約多佔 50 MB。

`start.sh` 預設不啟動 Compass、Webhooks 和 Media。需要時請在 `OPENFOUNDRY_SERVICES` 列出全部要啟動的服務。服務未啟動時，Gateway 的 `/api/v2/compass/*`、`/api/v2/webhooks*` 或 `/api/v2/media*` 請求會回傳 `502`。`start.sh` 不會終止占用 `8089–8091` 的舊程序，重新啟動前請自行確認這些埠已釋放。

```bash
OPENFOUNDRY_SERVICES="gateway ontology objects actions multipass datasets compass admin functions webhooks media sentinel aip" bash start.sh
```

Console 透過 Gateway 存取後端。根目錄 Compose 的 Vite 開發伺服器代理 `/api` 和 `/multipass`，並可透過 `GATEWAY_HOST_PORT` 和 `POSTGRES_HOST_PORT` 調整主機埠。服務的責任、儲存方式及查詢範例見[技術文件](technical-guide-zh-TW.md#執行架構)。

## 登入、權杖與授權

- **開發環境**。開發帳號由 Multipass 的 `DEV_USERS` 提供。當 `NODE_ENV` 為 `production`，這些帳號會停用。Docker 示範的登入流程見[使用手冊](user-manual-zh-TW.md#2-登入-console)。
- **正式環境**。Console 的 **Login with OAuth** 會開啟 Multipass 登入頁。Multipass 需連線至儲存帳號的 PostgreSQL，並在 `OAUTH_CLIENTS` 登記 Console client 及精確的回呼網址（Console 的實際來源加上 `/login`）。Console 使用 Authorization Code 與 PKCE S256。
- **程式或服務**。在 `OAUTH_CLIENTS` 登記含 `clientSecret` 的 client，視需要設定 `roles`。用 `client_credentials` 換取 ES256 JWT。回應的 `access_token` 可包含 `sub`、`org`、`scope` 及選填的 `roles`。無效的 client 憑證會收到 `400`。

```bash
curl -fsS http://localhost:8080/multipass/api/oauth2/token \
  --data-urlencode 'grant_type=client_credentials' \
  --data-urlencode "client_id=$OPENFOUNDRY_CLIENT_ID" \
  --data-urlencode "client_secret=$OPENFOUNDRY_CLIENT_SECRET"
```

Gateway 設定 `AUTH_PUBLIC_KEY` 後會驗證 Bearer Token。這把公鑰必須與 Multipass 的 `JWT_PRIVATE_KEY` 配對，簽發者與 audience 設定也要一致。命令列呼叫端可透過 `OPENFOUNDRY_TOKEN`，或 `OPENFOUNDRY_CLIENT_ID` 與 `OPENFOUNDRY_CLIENT_SECRET` 提供身分。正式環境的 client 需事先登記。金鑰與環境變數範例見 [.env.example](../.env.example)。

Gateway 會移除客戶端送來的 `x-user-*` 標頭，並透過已驗證的 Token 傳遞使用者、Organization、群組、Marking 及平台管理員身分。服務連接埠 `8081–8092` 應限於內部網路，因為初始化及同步腳本可能直接呼叫後端。

資源授權依序檢查 Organization、Marking 和角色。平台根節點 `ri.platform.main.root.root` 的授權會向下繼承。Ontology、Dataset 和 Pipeline 的建立者取得該資源的 Owner 權限。平台管理員的一般資源操作也受 Organization 與 Marking 約束，可透過讀取或替換資源政策處理資源鎖定。全域搜尋會依資源可發現權限篩選，重建搜尋索引需要平台根節點的 Owner 權限。[Foundry 權限模型對照](foundry-fidelity-zh-TW.md)

## 首頁與導覽

首頁（`/`）的統計卡片可開啟 Ontologies、Object Types、Objects、Users、Groups、Datasets、Functions 或 Actions。**Recent Activity** 列出時間、使用者、動作及資源。**Quick Actions** 提供建立 Ontology、上傳 Dataset、管理使用者、管理群組和查看稽核紀錄的捷徑。病媒防治示範含四種 Action 類型，群組數為零。若後端查詢失敗，首頁會標明無法取得的統計。

頂端列提供快速導覽、深色模式與 **Search everything...**。全域搜尋需要 PostgreSQL。側欄頁面如下。

| 分區 | 功能入口 |
| --- | --- |
| Platform | Dashboard（`/`）、Sanocare (Live)（`/sanocare`）、AIP Chat（`/aip`）、Compass（`/compass`）、Notifications（`/notifications`） |
| Data | Ontology（`/ontology`）、Object Explorer（`/objects`）、Network Graph（`/graph`）、Contour（`/contour`）、Data Lineage（`/lineage`）、Data Health（`/data-health`）、Datasets（`/datasets`）、Data Connection（`/data-connection`）、Pipelines（`/pipelines`） |
| Build | Workshop（`/workshop`）、Code Workbook（`/workbook`）、Scenarios（`/scenarios`）、Actions（`/actions`）、Functions（`/functions`） |
| Automation | Monitors（`/monitors`）、Webhooks（`/webhooks`） |
| Admin | Users（`/admin/users`）、Groups（`/admin/groups`）、Audit Log（`/admin/audit`） |

可從 Ontology 開啟特定類型的 Object Browser（`/ontology/:ontologyRid/objects/:objectType`），也可從 Workshop 進入編輯器（`/workshop/edit`）。

## Sanocare 儀表板與 Kelava 同步

**Sanocare (Live)**（`/sanocare`）使用匯入 `sanocare-kelava` Ontology 的 Safe and Care（Kelava ERP）營運資料，每 5 分鐘重新整理。找不到 Ontology 時，頁面會顯示 `Sanocare Kelava ontology not found. Run sync-kelava.sh first.`。原有的病媒防治儀表板程式仍在專案中，`/pest-control` 路由已移除。

| 卡片 | 指標 |
| --- | --- |
| Customers | `KelavaCustomer` 物件數 |
| Road Plans | `KelavaRoadPlan` 物件數 |
| Visits | `KelavaVisit` 物件數 |
| Avg Completion | 本月技師的平均 `completionRate` |
| Critical Flags | 尚未處理且嚴重程度為 `critical` 的 `KelavaFlag` 數量 |

**Technician Performance** 依本月已完成的訪視數列出前 10 位技師，並顯示區隔、完成與計畫數、完成率和 A／B／C／D 評等分布。**Unresolved Flags** 最多顯示 15 筆待處理驗證事件，包含類型、嚴重程度、詳情和以公尺計的偏移量。**Recent Road Plans** 顯示最近 15 筆訪視計畫的日期、標題、類型和狀態。

### 資料同步

完整同步會建立 8 種物件類型（`KelavaCustomer`、`KelavaTechnician`、`KelavaRoadPlan`、`KelavaVisit`、`KelavaKPI`、`KelavaSchedule`、`KelavaFlag`、`KelavaServiceArea`）和 8 種連結類型。依 [.env.example](../.env.example) 在受 Git 忽略的 `.env` 設定 `KELAVA_HOST`、`KELAVA_PORT`、`KELAVA_DB`、`KELAVA_USER`、`KELAVA_PASS`、`TUNNEL_DB_HOST` 及 `TUNNEL_JUMP_HOST`。缺少 `KELAVA_PASS` 時，完整同步會立即結束。

請在具備 Kelava 資料庫與跳板主機存取權的環境操作。若 `KELAVA_PORT`、`TUNNEL_DB_HOST` 和 `TUNNEL_JUMP_HOST` 已載入目前的 shell，可用下列命令開啟 SSH 本機轉送，再選擇完整同步或近 30 天同步。將 `<ssh-user>` 換成已授權的 SSH 帳號。

```bash
ssh -f -N -L "127.0.0.1:${KELAVA_PORT}:${TUNNEL_DB_HOST}:5432" "<ssh-user>@${TUNNEL_JUMP_HOST}"
bash scripts/sync-kelava.sh
# 只同步近 30 天時，改用下列命令
bash scripts/sync-kelava.sh --recent
```

SSH 轉送中斷時，同步腳本會顯示連線錯誤。增量腳本只擷取新增或變更的資料，支援 `--install-cron` 建立每 15 分鐘執行的排程。[完整同步腳本](../scripts/sync-kelava.sh) · [增量同步腳本](../scripts/sync-kelava-incremental.sh)

`bash scripts/seed-kelava-alerts.sh` 會經 Gateway 建立五個帶有 effect 的監控：Technician Low Performance、GPS Drift Alert、Technician Over-Quota、Low Active Days、Missing Photo Evidence。建立監控只需要 OpenFoundry 端的存取權。原指南驗證了監控建立及缺少 `KELAVA_PASS` 時的錯誤處理，正式 Kelava 資料同步需在實際環境驗證。

## 資料分析與應用建置

### Object Explorer 與分析工具

**Object Explorer** 頂端可選擇 Ontology，左側依物件類型分頁顯示筆數。右側的 **Quick filter** 篩選目前畫面上的資料，**Server search** 則發送全文搜尋請求。可用 **Sort by** 和 **ASC／DESC** 依單一屬性排序，以 **Add Filter** 加入規則後點 **Apply Filters**，或用 **Export JSON** 下載目前顯示的資料。

篩選器提供 `eq`、`neq`、`gt`、`gte`、`lt`、`lte`、`contains`、`startsWith`、`endsWith`、`isNull`。點選任一資料列即可查看 **Properties** 和依連結類型分組的 **Linked Objects**。表格上方顯示筆數，以及選定數值屬性的平均與加總。自訂聚合可使用 Contour 或 ObjectSet 聚合 API。

| 頁面 | 操作與結果 |
| --- | --- |
| Network Graph | 節點依物件類型上色，左側顯示各類型筆數。每種類型最多讀取 100 筆，連線的兩端都必須已載入。 |
| Contour | 先選 Ontology 和物件類型，再依序加入 **Table**、**Filter**、**Group By**、**Aggregate** 或 **Chart**。每個步驟接續前一步的輸出。 |
| Data Lineage | 用 **Source**、**Transform**、**Object Type** 和 **Application** 節點呈現病媒防治範例。頁面顯示圖例及各類節點數，可從 `pest-control` Ontology 載入筆數，載入失敗時會顯示訊息。 |
| Data Health | 檢視整體與各物件類型的品質。三個面向為屬性完整性、物件參照一致性與主鍵唯一性，各有通過、警告或失敗狀態。 |
| Datasets | 查看名稱、RID 和上層資料夾。分支可用 `/api/v2/datasets/:rid/branches` 管理。 |
| Pipelines | 查看 ETL 步驟與相依關係。示範包含五條 Pipeline。 |

**Data Connection** 的 **Connector Gallery** 提供八種連線入口。標為 **Functional** 的 CSV 和 JSON 檔案上傳可依序上傳、預覽、對應欄位與物件屬性、匯入及查看結果。REST API、PostgreSQL 和 MySQL 顯示 **Available**，目前尚無實際匯入功能。Google Sheets、Salesforce 和 SAP 顯示 **Coming Soon**。

### Workshop、Code Workbook 與 Scenarios

- **Workshop** 提供 KPI Card、Data Table、Bar Chart、Pie Chart、Status List、Action Button、Filter Bar 和 Text / Header 八種元件。四種範本使用病媒防治 Ontology。**Search service jobs** 可篩選工單，**Schedule New Job** 會開啟對應的 Actions 表單。**Widget Builder** 可在目前瀏覽器儲存及載入配置。
- **Code Workbook** 提供 Markdown、SQL 和 JavaScript 儲存格。SQL 和 JavaScript 會逐頁讀取選定 Ontology 的物件資料，並在儲存格顯示執行結果或錯誤。
- **Scenarios** 可在頁面內試算並並排比較結果，提供 Expand to Surabaya、Price Increase 15%、Peak Season Prep 和 Custom Scenario 四種範本。頁面優先讀取 `pest-control` Ontology，其次查找名稱或 API 名稱含 `pest` 的 Ontology。找不到 Ontology 或物件查詢失敗時會顯示對應狀態。既有情境以建立時的基準比較，離開頁面即失去試算結果。分支與交易功能屬於 Dataset。

### Actions

Actions 頁面列出各類型的狀態、參數及說明，也提供執行表單。病媒防治示範包含四種動作。

| Action | 必填參數 | 選填參數 |
| --- | --- | --- |
| `complete-service-job` | `jobId`、`treatmentUsed`、`technicianNotes`、`customerRating` | `productId`、`quantityUsed` |
| `schedule-new-job` | `customerId`、`technicianId`、`serviceType`、`pestType`、`scheduledDate`、`priority`、`address` | — |
| `assign-technician` | `jobId`、`technicianId` | `vehicleId` |
| `reorder-product` | `productId`、`quantity` | `supplier` |

`complete-service-job` 會將工單標記為完成，依參數扣除產品庫存，減少技師的進行中工單數，以及開立稅率為 11% 的發票。原指南在新匯入的示範資料中驗證到，只有 `JOB-2026-008` 能避開既有發票編號衝突。呼叫 `apply` 時，缺少必填參數會收到 `400` 和 `REQUIRED_PARAMETER_MISSING` 清單。可先呼叫 `validate`，此時會以 `200` 回傳 `valid: false` 及驗證錯誤。

## 自動化與管理

### Monitors、Notifications 與 Webhooks

**Create Monitor** 需填名稱、物件類型的 API 名稱（例如 `Customer`）及觸發類型。說明與 Ontology RID 可選填。排程觸發需填有效的 cron 運算式，Sentinel 以 UTC 每 60 秒檢查一次。**Event** 和 **Condition** 可透過 API 手動觸發。清單支援分頁，**Last run** 顯示最近觸發時間。暫停中的監控會略過手動觸發並保留原時間。透過 Console 建立的監控不含 effect，詳情會顯示 **No effects configured**。可參考腳本透過 API 建立含 effect 的監控。[Kelava 監控初始化腳本](../scripts/seed-kelava-alerts.sh)

監控以其 `ontologyRid` 定位要讀取的物件。如果省略該欄位，必須恰有一個 Ontology 定義指定的 `objectType`，否則評估會報錯。讀取物件類型的 Pipeline 步驟同樣透過 `ontologyRid` 指定範圍。既有 PostgreSQL Sentinel 部署需套用 [017 遷移](../db/migrations/017_sentinel_monitor_ontology.sql)。

**Webhooks** 顯示設定、可分頁的 **Delivery History** 及 **ACTIVE／PAUSED** 狀態。目的地使用 HTTP 或 HTTPS。可暫停或重新啟用 Webhook，操作失敗時會顯示錯誤。根目錄 Compose 會啟動 `svc-webhooks`。若使用主機啟動方式，可透過 `GET /api/v2/webhooks` 檢查，`502` 時先查 Webhooks 服務。

### Users、Groups 與 Audit Log

- **Users** 可分頁查看及編輯使用者資料和狀態。電子郵件可選填。此頁建立的是使用者資料，登入憑證由 Multipass 另行管理。Docker 示範的清單讀取 PostgreSQL 的 `users` 資料表，記憶體中的開發登入帳號可能未列在其中。
- **Groups** 可建立群組及增刪成員，群組名稱不可空白。群組清單和成員清單都支援分頁。新增成員時使用既有使用者的識別碼。示範資料沒有預先建立群組，使用者和群組路由在有 `DATABASE_URL` 時讀寫 PostgreSQL。
- **Audit Log** 可按動作、使用者及 UTC 日期範圍篩選並分頁查看。缺少操作者的紀錄會標示 **Not recorded**。結果為空、沒有符合篩選的紀錄和 API 讀取失敗各有提示。稽核紀錄需要 `DATABASE_URL`，未配置資料庫時 API 回傳 `{"data":[],"available":false}`。

## AIP Chat

開啟 `/aip` 並選擇 Ontology，可就物件類型、屬性、關聯及 Action 類型提問，回答可能以摘要或表格呈現。可先問「有哪些物件類型？」並與 Ontology 頁面核對。

自動選擇供應商時依序檢查 `GLM_API_KEY`、`OPENAI_API_KEY`、`ANTHROPIC_API_KEY` 和 `OLLAMA_URL`。根目錄 Compose 可從 `.env` 傳入 OpenAI 或 Anthropic 的金鑰，再用 `docker compose up -d` 套用。未配置外部供應商時，內建 `mock` 模式會直接從 Ontology 資料計算常見問答，回應標示 `"model": "mock-smart"`。

## 切換產業示範資料

`start.sh --industry` 支援 `pest-control`、`healthcare`、`logistics`、`manufacturing` 和 `all`。例如要選擇醫療示範，可在 Bash 執行：

```bash
bash start.sh --industry healthcare
```

四個產業的初始化腳本會沿用第一個已存在的 Ontology。`--industry all` 也依此行為將四組資料匯到同一個 Ontology。記錄的產業改變或指定 `--reseed` 時，`start.sh` 會刪除 `ontology-store.json`、`object-store.json` 和 `link-store.json`。目前腳本在啟動後端之後才執行這段清理，切換時服務可能已載入舊資料。要確定取得單一產業的全新示範，請先備份資料，在服務停止時移走這三個檔案，再啟動指定的產業。上述檔案清理只適用於主機檔案模式。

各 Ontology 可有同名物件類型，物件與連結資料仍依 Ontology 區分。服務直接讀到缺少 Ontology 範圍的舊版儲存檔時，會將它移為 `*.unscoped-<ms>`。啟動腳本發現舊版物件儲存檔時會在啟動服務前清掉三個舊檔，以便重新初始化。四個產業腳本均忽略 `ORG_RID`。[啟動腳本](../start.sh) · [產業資料腳本](../scripts/demo/)

## 正式部署

正式環境使用 `deploy/docker-compose.yml` 與自己的部署環境檔。正式環境範例包含 PostgreSQL、Redis、MinIO、Gateway 和 Console 設定。請依實際主機來源填寫 Console OAuth 回呼、Gateway CORS 設定、資料庫密碼及簽章金鑰。Console 設成同源代理時，建置環境需提供空字串的 `VITE_API_URL`，讓請求使用 Nginx 的 `/api` 與 `/multipass` 路徑。現有正式 Console Dockerfile 的變數名稱差異見[已知限制](#已知限制)。[正式 Compose](../deploy/docker-compose.yml) · [環境設定範例](../deploy/.env.production)

```bash
docker compose -f deploy/docker-compose.yml --env-file deploy/.env.production up --build -d
```

空 PostgreSQL 資料卷會執行 `db/migrations/` 的 SQL。既有環境應先對照已執行的遷移並補齊缺漏。Multipass 帳號需有 `011_user_platform_roles.sql` 的 `users.platform_roles` 欄位，以及 `015_user_groups_markings.sql` 的群組及 Marking 欄位。缺少欄位時，登入或帳號 CLI 可能收到 PostgreSQL `42703`。可從具備資料庫連線的 checkout 執行 `pnpm db:migrate`，或由操作人員對既有資料庫套用所需 SQL。

### 建立第一個管理員

在已配置 `DATABASE_URL` 的 checkout，可執行第一組命令。使用正式 Compose 時，可在已配置連線的 Multipass 容器內執行第二組。先將 `<username>` 換成實際帳號。

```bash
bash scripts/bootstrap-admin.sh --username '<username>' --display-name '管理員姓名'

docker compose -f deploy/docker-compose.yml --env-file deploy/.env.production exec svc-multipass \
  node services/svc-multipass/dist/cli/users.js create --username '<username>' --roles ADMIN
```

CLI 會提示輸入兩次密碼，也可讀取 `OPENFOUNDRY_USER_PASSWORD`。後續可用 `set-password`、`set-roles`、`set-groups` 和 `set-markings` 管理帳號。在 Users 頁面建立的使用者還需設定密碼才能登入。群組和 Marking 在密碼登入、授權碼交換與更新 Token 時簽入 JWT。採 `client_credentials` 的 client 不帶這兩個 claims。

平台角色為 `ADMIN` 和 `SERVICE_ACCOUNT`。舊值 `EDITOR` 和 `VIEWER` 會轉成平台根節點的資源授權。移除舊值後，CLI 操作或 Multipass 重新載入 client 宣告會撤銷該映射的授權。透過資源角色 API 新增的授權由該 API 管理。

### 初始資料、備份與租戶

只有需要展示資料時，才匯入產業示範。初始化腳本會直接呼叫部分內部服務。使用正式 Compose 時，應從可連到這些服務的環境執行，維持後端服務連接埠僅供內部存取。

在可連線至資料庫並安裝 `pg_dump` 的 Bash 主機上，先匯出環境變數 `DATABASE_URL`，再用 `bash scripts/backup.sh` 產生備份。腳本也支援 `--install-cron`，每天 02:00 執行。此選項會把連線字串寫入執行帳號的 crontab。[備份腳本](../scripts/backup.sh)

多租戶資料隔離的設計使用 `org_rid` 與 PostgreSQL row-level security（RLS）。示範腳本忽略 `ORG_RID`，檔案模式沒有資料庫層的 RLS。實際承載多租戶資料之前，須驗證部署的 RLS 及跨 Organization 存取限制。[多租戶遷移](../db/migrations/009_multi_tenancy.sql)

## API 參考

以下路徑以 Gateway 為基準。以 PowerShell 或 Bash 查詢示範資料的完整範例見[技術文件](technical-guide-zh-TW.md#查詢-api)。若 Gateway 已啟用權杖驗證，呼叫受保護的路徑時請附上 `Authorization: Bearer <token>`。

### 驗證與帳號

| 方法與路徑 | 用途 |
| --- | --- |
| `POST /api/v2/auth/signup` | 註冊使用者並建立 Organization。Gateway 和 Multipass 都要啟用 `OPENFOUNDRY_ALLOW_OPEN_SIGNUP`，否則回傳 `403`。 |
| `POST /multipass/api/auth/login` | 開發模式登入。 |
| `POST /multipass/api/oauth2/token` | 交換或更新 OAuth 2.0 權杖。 |
| `GET /multipass/api/oauth2/authorize` | 開啟 OAuth 登入頁。 |
| `POST /multipass/api/oauth2/authorize` | 提交登入表單，成功後帶著授權碼重導。 |
| `GET /multipass/api/auth/me`、`GET /api/v2/admin/users/getCurrent` | 取得目前登入者。缺少 Bearer 權杖時，`getCurrent` 由 Multipass 回傳 `401 Missing bearer token`。 |

### Ontology、物件與 Action

下表路徑皆接在 `/api/v2/ontologies` 之後。`:rid` 代表 Ontology RID，`:type` 代表物件類型的 API 名稱，`:pk` 代表物件主鍵。

| 方法與相對路徑 | 用途 |
| --- | --- |
| `GET`（集合）、`GET /:rid` | 列出 Ontology 或取得單一 Ontology。 |
| `GET /:rid/fullMetadata` | 一次取得物件類型和連結類型等中繼資料。 |
| `GET /:rid/objectTypes`、`GET /:rid/objectTypes/:name` | 列出物件類型或取得單一類型。 |
| `GET /:rid/objectTypes/:name/outgoingLinkTypes`、`GET /:rid/linkTypes` | 查物件類型的外連類型或列出 Ontology 的連結類型。 |
| `GET /:rid/objects/:type`、`GET /:rid/objects/:type/:pk` | 列出物件或依主鍵讀取單一物件。 |
| `POST /:rid/objects/:type`、`PUT /:rid/objects/:type/:pk` | 新增或更新物件。新增成功回傳 `201`。 |
| `POST /:rid/objectSets/loadObjects`、`POST /:rid/objectSets/aggregate` | 查詢或聚合 ObjectSet。 |
| `GET /:rid/objects/:type/:pk/links/:lt` | 依連結類型取得另一端的完整物件。 |
| `GET /:rid/actionTypes` | 列出 Action 類型。 |
| `POST /:rid/actions/:action/validate`、`POST /:rid/actions/:action/apply` | 驗證參數或執行 Action。 |

### 資料集、函式、AIP、管理與狀態

| 方法與路徑 | 用途 |
| --- | --- |
| `GET /api/v2/datasets`、`POST /api/v2/datasets` | 列出或建立資料集。 |
| `GET /api/v2/datasets/:rid`、`GET /api/v2/datasets/:rid/branches` | 查資料集或其分支。 |
| `GET /api/v2/functions`、`POST /api/v2/functions/:functionRid/execute` | 列出或依 RID 執行函式。執行時可傳入 `{ "args": {...} }`。 |
| `POST /api/v2/aip/chat`、`GET /api/v2/aip/agents` | 進行多輪對話或列出 AI 代理。 |
| `GET /api/v2/admin/stats` | 取得首頁統計。 |
| `GET /api/v2/admin/users`、`POST /api/v2/admin/users`、`PUT /api/v2/admin/users/:id` | 列出、新增或更新使用者。 |
| `GET /api/v2/admin/groups`、`POST /api/v2/admin/groups` | 列出或建立群組。 |
| `GET /api/v2/admin/groups/:id/groupMembers` | 列出群組成員。 |
| `POST /api/v2/admin/groups/:id/groupMembers/add`、`POST /api/v2/admin/groups/:id/groupMembers/remove` | 以 `principalIds` 批次新增或移除成員。 |
| `GET /api/v2/admin/audit` | 查詢稽核紀錄，需要 `DATABASE_URL`。 |
| `GET /api/v2/admin/roles` | 列出平台定義的角色。 |
| `GET /api/v2/admin/resources/:rid/roles`、`POST /api/v2/admin/resources/:rid/roles/add`、`POST /api/v2/admin/resources/:rid/roles/remove` | 查詢、新增或移除資源角色授權，需要該資源的 Owner 權限。 |
| `GET /api/v2/admin/resources/:rid/policy`、`PUT /api/v2/admin/resources/:rid/policy` | 讀取或替換資源政策。平台管理員可藉此復原被 Organization 或 Marking 限制鎖住的資源。 |
| `GET /api/v2/search` | 搜尋多種平台資源，需要 PostgreSQL。 |
| `POST /api/v2/search/reindex` | 重建搜尋索引，需要平台根節點的 Owner 權限。 |
| `GET /status/health`、`GET /status/liveness`、`GET /status/readiness` | 檢查服務健康、存活或就緒狀態。 |
| `GET /status/alerts`、`POST /status/alerts/heartbeat` | 檢查告警系統或回報排程的 heartbeat。 |

### Models API

Gateway 將 Models API 轉送至 AIP。記憶體與 PostgreSQL 模式皆可用，後者使用 `ml_resources` 和 `ml_model_versions`。每次呼叫都必須帶 `?preview=true`，否則回傳 `400 ApiFeaturePreviewUsageOnly`。下表路徑皆接在 `/api/v2/models` 之後。

| 方法與相對路徑 | 用途 |
| --- | --- |
| `POST`（集合） | 建立模型，提供 `name`、`parentFolderRid`。 |
| `GET /:modelRid` | 取得模型。 |
| `POST /:modelRid/versions` | 建立版本，新版本預設進入 `master`。 |
| `GET /:modelRid/versions` | 列出版本，可傳 `branch`、`pageSize` 和 `pageToken`。 |
| `GET /:modelRid/versions/:versionRid` | 取得單一版本。 |
| `POST /:modelRid/promoteVersion` | 用 `sourceModelVersionRid` 將版本複製到此模型，可指定目標 `branch`。 |
| `POST /modelStudios`、`GET /modelStudios/:studioRid` | 建立或取得 Model Studio。 |

Model 與 Model Studio 共用資料夾內的顯示名稱，同名回傳 `409 ResourceNameAlreadyExists`。系統檢查 `parentFolderRid` 是否為 `ri.compass.<instance>.folder.<id>` 格式，尚未確認資料夾存在。`condaRequirements` 原樣保存與回傳，環境相依套件要由外部處理。PostgreSQL 的模型資料表具備 `org_rid` 和 RLS，目前 AIP 將所有模型寫入 `org:default`。

目前支援 32 項操作中的 8 項。其餘操作回傳 `404`，包括即時部署與推論（含 `transformJson`）、Model Function、Experiment、Model Studio 的 Trainer 和設定版本，以及啟動和查詢訓練執行紀錄。

### Connectivity API

Gateway 將 Connectivity API 轉送至 Datasets。可用記憶體或 PostgreSQL 保存連線、憑證、JDBC 驅動程式、匯入設定和虛擬資料表。每次呼叫都必須帶 `?preview=true`，否則回傳 `400 ApiFeaturePreviewUsageOnly`。下表路徑皆接在 `/api/v2/connectivity/connections` 之後。

| 方法與相對路徑 | 用途 |
| --- | --- |
| `POST`（集合） | 建立連線，提供 `parentFolderRid`、`displayName`、`worker`、`configuration`。 |
| `GET /:connectionRid`、`GET /:connectionRid/getConfiguration` | 讀取連線或僅讀取其設定。 |
| `POST /getConfigurationBatch` | 批次讀取設定，最多 200 筆。 |
| `POST /:connectionRid/updateExportSettings` | 更新匯出設定，需要 Owner。 |
| `POST /:connectionRid/updateSecrets` | 替換已存在的憑證值。 |
| `POST /:connectionRid/uploadCustomJdbcDrivers` | 上傳 JDBC 驅動程式，必須在查詢字串帶入 JAR 檔名 `fileName`。 |
| `POST /:connectionRid/fileImports`、`GET /:connectionRid/fileImports` | 建立或列出檔案匯入設定。 |
| `GET`、`PUT`、`DELETE /:connectionRid/fileImports/:rid` | 讀取、替換或刪除檔案匯入設定。 |
| `POST /:connectionRid/tableImports`、`GET /:connectionRid/tableImports` | 建立或列出資料表匯入設定。 |
| `GET`、`PUT`、`DELETE /:connectionRid/tableImports/:rid` | 讀取、替換或刪除資料表匯入設定。 |
| `POST /:connectionRid/virtualTables` | 登記虛擬資料表。 |

- **連線設定**支援 `s3`、`rest`、`snowflake`、`databricks`、`smb` 和 `jdbc`。Snowflake 的 `externalOauth` 與 Databricks 的 `workflowIdentityFederation` 依賴平台尚未提供的 OIDC 發行者 URL，會回傳 `400`。
- **憑證**以 `asPlaintextValue` 傳入，使用 AES-256-GCM 加密保存。讀取時只會取得 `asSecretName`，值為 `credentials.password` 等設定屬性路徑。請提供以 Base64 編碼的 32 位元組 `CONNECTIVITY_SECRETS_KEY`。未設定時，記憶體模式使用暫時金鑰，PostgreSQL 模式拒絕寫入並回傳 `500 SecretsKeyNotConfigured`。
- **JDBC 驅動程式**使用 `application/octet-stream` 上傳。檔名須以 `.jar` 結尾，內容開頭須符合 ZIP 簽章。名稱會出現在 `uploadedJdbcDrivers`，同一連線上傳同名檔案會收到 `409 DriverJarAlreadyExists`。
- **匯入設定**要求目標資料集及指定分支存在，呼叫者要同時具備連線和資料集的寫入權限。資料表匯入設定須符合連線類型。JDBC 接受通用的 `jdbcImportConfig`，也能依 URL 前綴 `jdbc:postgresql:`、`jdbc:sqlserver:`、`jdbc:oracle:`、`jdbc:ucanaccess:` 識別具體類型。檔案和資料表匯入的 `execute` 路由皆回傳 `404`，目前缺少執行外部匯入的建置系統與連接器執行環境。
- **虛擬資料表**可從 Snowflake（`snowflake`）、Databricks（`unity`、`delta`、`iceberg`、`files`）或 S3（`glue`、`delta`、`iceberg`、`files`）登記。連線繼承上層資料夾的 Organization、Marking 與角色。登記時需要對連線和 `parentRid` 都有 `datasets:write`。除平台管理員外，呼叫者須持有要加上的全部 Marking。系統會檢查 `parentFolderRid` 與 `parentRid` 的資料夾 RID 格式，尚未檢查資料夾存在。

### API v1 相容性

v1 的物件明細包含 `rid` 與巢狀 `properties`。同一條物件明細在 OpenFoundry v2 還會回傳 `objectType`、`primaryKey`、`createdAt` 與 `updatedAt`。v1 的資料集分支使用 `branchId`，v2 使用 `name`。v1 的 `ObjectType.primaryKey` 是陣列。

v1 的物件搜尋使用 `{"type":"<variant>","field":"<property>","value":...}` 描述篩選條件。v1 的 `contains` 檢查陣列是否包含指定元素，v2 的 `contains` 比對字串的子字串。以下是 v1 搜尋請求的 JSON 本文。

```json
{"query":{"type":"eq","field":"city","value":"Jakarta"},"pageSize":3}
```

[README 的 v1 路由清單](../README.md#foundry-v1-api)列出 Ontology、物件搜尋與聚合、Action、資料集分支、交易，以及檔案操作。使用檔案端點時請留意以下行為。

- v1 和 v2 的 `File` 中繼資料都有 `path`、`transactionRid`、`sizeBytes` 和 `updatedTime`。檔案的媒體類型會隨下載的 `Content-Type` 標頭傳送。
- v1 檔案端點會拒絕 `branchId`、`startTransactionRid`、`endTransactionRid` 和 `transactionRid`，因為每條路徑只保存一份檔案記錄。
- `POST /api/v1/datasets/:rid/files:upload` 與 `/api/v1/attachments` 目前回傳路由層的 `404 Route not found`。`DELETE /api/v1/datasets/:rid/files/*` 已支援，指定檔案不存在時回傳 `404 FileNotFound`。

## 已知限制

以下整理 Console、API 與部署的已知限制。執行環境的差異以各項說明為準。

### 驗證、權限與流量限制

- 啟用 `ENFORCE_PERMISSIONS=true` 時，Gateway 也需要設定 `AUTH_PUBLIC_KEY` 才能注入已驗證的身分。受資源權限保護的路由會拒絕缺少身分的請求，回傳 `403`。
- Gateway 預設每 60 秒最多 100 次請求，可用 `RATE_LIMIT_MAX_REQUESTS`、`RATE_LIMIT_WINDOW_MS` 或 `RATE_LIMIT_ENABLED` 調整。限流先於權杖驗證，計數會以權杖或 IP 為單位。Network Graph 發出許多查詢，遇到 `429` 時會保留已載入的連線並顯示提示。

### Console

- **Network Graph** 每組來源物件和連結類型只讀取第一頁關聯，因此圖上可能只顯示部分連線。
- **Pipelines** 部分病媒防治範例使用 `invoices` 等別名。執行物件型 Pipeline 時，第一個來源須使用物件類型的 API 名稱，例如 `Invoice`。
- **Search everything...** 需要 PostgreSQL。未設定 `DATABASE_URL` 時，`GET /api/v2/search` 回傳 `500`。
- **Compass** 顯示已在 Compass 登記的資源。示範目錄從空清單開始，登記的項目會在服務重啟時清空。使用 `start.sh` 時需在 `OPENFOUNDRY_SERVICES` 列入 `compass`。
- **Monitors** 由 Console 建立的監控不含 effect，可透過 API 新增 effect。Sentinel 自動檢查排程監控，Event 和 Condition 需透過 API 觸發。
- 未知路徑會顯示空白頁面，例如已移除的 `/pest-control`。
- **Scenarios** 需要病媒防治 Ontology。試算結果只保留在目前頁面。
- **Webhooks** 在 `start.sh` 模式需在 `OPENFOUNDRY_SERVICES` 列入 `webhooks`。根目錄 Compose 已包含該服務。

### 資料與部署

- 四個產業初始化腳本會重用第一個現存的 Ontology，且忽略 `ORG_RID`。切換方式與清理時機見[切換產業示範資料](#切換產業示範資料)。
- PostgreSQL 只會對空資料卷執行 Compose 初始化 SQL。根目錄 Compose 載入的 `scripts/migrate.sql` 和 `pnpm db:migrate` 套用的完整遷移系列之間存在 schema 差異。Models 使用的 `ml_resources` 和 `ml_model_versions` 結構在兩處保持一致。
- RLS 的端到端隔離仍待驗證。多租戶政策讀取 `app.org_rid`，而 PostgreSQL 物件儲存設定的是 `app.current_org_rid`。[RLS 遷移](../db/migrations/009_multi_tenancy.sql) · [PostgreSQL 物件儲存](../services/svc-objects/src/store/pg-object-store.ts)
- Console 讀取 `VITE_API_URL`。未設定時預設為 `http://localhost:8080`，空字串則使用同源路徑。`.env.example` 與正式 Console Dockerfile 使用的變數名稱為 `VITE_API_BASE_URL`，正式部署時需留意這項差異。
- `pnpm db:seed` 指向目前不存在的 `scripts/seed.js`。產業示範資料可透過 `scripts/demo/` 下的腳本匯入。
- 病媒防治示範的 `complete-service-job` 會用工單編號衍生發票編號。大多數工單會撞到既有發票，API 目前回傳包著 `409` 的 `500`。原指南在全新示範資料中只驗證到 `JOB-2026-008` 成功。
- Docker 示範的 Multipass 開發帳號保存在記憶體。**Users** 頁面讀取 PostgreSQL 的 `users` 表，建立資料庫使用者前會顯示空清單。
- OpenFoundry 的 `GET /api/v2/datasets/:rid/files/:filePath` 直接下載內容。Foundry 在相同路徑回傳 `File` 中繼資料，另以 `/content` 子路徑下載。OpenFoundry 尚未支援該下載子路徑。
