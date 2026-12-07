# OpenFoundry 使用手冊

本手冊以本機 Docker Compose 示範環境為例，帶你登入 Console、探索病媒防治（`pest-control`）資料，以及排查常見問題。服務架構、API 和權限設定請參閱[繁體中文技術文件](technical-guide-zh-TW.md)。

## 1. 安裝與啟動

依使用的系統前往 [Windows](#windows)、[macOS](#macos) 或 [Linux](#linux) 小節。各平台都使用根目錄的 `docker-compose.yml`，所以登入後的 Console 操作相同。

### 三個平台共用的設定

在專案根目錄編輯 `.env`，保留檔案中已有的其他設定。以下設定會啟用示範帳號，並將發布的連接埠綁定在本機。

```dotenv
OPENFOUNDRY_BIND_HOST=127.0.0.1
OPENFOUNDRY_NODE_ENV=development
```

| 用途 | 預設主機入口 | 發生衝突時 |
| --- | --- | --- |
| Console | `http://localhost:3000` | 先確認哪個程式占用 `3000`。示範 OAuth 登記的回呼網址固定使用此埠。 |
| Gateway API | `http://localhost:8080` | 可在 `.env` 設定 `GATEWAY_HOST_PORT=18080`。 |
| PostgreSQL | `localhost:5434` | 可在 `.env` 設定 `POSTGRES_HOST_PORT=15434`。 |

主機埠可用時，可保留預設值。修改 Gateway 或 PostgreSQL 的主機埠後，Console 仍透過容器內部的 Vite Proxy 呼叫 Gateway。

### Windows

1. 安裝並開啟 Docker Desktop，使用 Linux 容器。若使用 WSL 2 後端，可在 PowerShell 執行 `wsl --status` 確認 WSL 狀態。[Docker Desktop for Windows 安裝說明](https://docs.docker.com/desktop/setup/install/windows-install/)
2. 在 PowerShell 進入專案根目錄。下列指令會保留已有的 `.env`，並用記事本開啟。

```powershell
Set-Location D:\Code\openfoundry   # 請替換為實際目錄
docker version
docker compose version
if (-not (Test-Path .env)) { New-Item -ItemType File -Path .env | Out-Null }
notepad .env
```

3. 加入上方共用的設定，儲存後啟動。

```powershell
docker compose up --build -d
docker compose ps
docker compose logs -f openfoundry
```

4. 等待 PostgreSQL 顯示 `healthy`，且 OpenFoundry 日誌顯示 `OpenFoundry ready!`，再開啟 [Console 登入頁](http://localhost:3000/login)。若 `5434` 被 Windows 保留，依[排錯表](#5-日常操作與排錯)改用其他主機埠。

### macOS

1. 依 Mac 的處理器選擇 Apple silicon 或 Intel 版 Docker Desktop。安裝後從「應用程式」開啟 Docker，等引擎啟動。[Docker Desktop for Mac 安裝說明](https://docs.docker.com/desktop/setup/install/mac-install/)
2. 在「終端機」進入專案根目錄，建立或編輯 `.env`。下列指令適用於 zsh 和 Bash。

```bash
cd /path/to/openfoundry            # 請替換為實際目錄
docker version
docker compose version
touch .env
open -e .env
```

3. 加入上方共用的設定，儲存後啟動。

```bash
docker compose up --build -d
docker compose ps
docker compose logs -f openfoundry
```

4. 看到 `OpenFoundry ready!` 後，按 `Ctrl+C` 離開日誌追蹤，再以 `open http://localhost:3000/login` 開啟預設瀏覽器。埠占用可用 `lsof -nP -iTCP:8080 -sTCP:LISTEN` 查詢，將 `8080` 換成出錯的埠。

### Linux

1. 依發行版安裝 Docker Engine 和 Compose 外掛。已有 Docker Desktop for Linux 時，可使用 Docker Desktop 提供的 Compose。[Docker Engine 安裝說明](https://docs.docker.com/engine/install/) · [Compose 外掛安裝說明](https://docs.docker.com/compose/install/linux/)
2. 在終端機進入專案根目錄並檢查 Docker。若 `docker version` 只顯示 Client 或無法連線，先依[Linux 技術指引](technical-guide-zh-TW.md#linux--docker-engine-與無桌面環境)確認 Docker 引擎和存取權限。

```bash
cd /path/to/openfoundry            # 請替換為實際目錄
docker version
docker compose version
touch .env
```

3. 使用文字編輯器修改 `.env`，加入上方共用的設定，再啟動容器。

```bash
docker compose up --build -d
docker compose ps
docker compose logs -f openfoundry
```

4. 看到 `OpenFoundry ready!` 後，在 Linux 桌面開啟 [Console 登入頁](http://localhost:3000/login)。若伺服器沒有桌面，依[SSH 本機轉送步驟](technical-guide-zh-TW.md#從工作站開啟遠端-linux-的-console)在工作站瀏覽器開啟。埠占用可用 `ss -ltn 'sport = :8080'` 查詢。

三個平台都可以按 `Ctrl+C` 離開日誌追蹤，背景容器會繼續執行。

## 2. 登入 Console

1. 開啟 [http://localhost:3000/login](http://localhost:3000/login)。
2. 點選 **Login with OAuth**。畫面會轉到 Multipass 的登入表單。
3. 輸入示範帳號 `admin` 和密碼 `admin123`。
4. 登入成功後，瀏覽器會回到 Console 首頁。

示範 OAuth client 登記的回呼網址是 `http://localhost:3000/login`。請用 `localhost` 開啟 Console，以符合 OAuth 的精確比對。示範帳密只適用於本機開發模式。

## 3. 第一次探索示範資料

### 從 Ontology 找到物件

1. 開啟側欄 **Ontology**（`/ontology`），找到 **Pest Control Management**，其 API 名稱為 `pest-control`。
2. 查看 `Customer`、`Technician` 和 `ServiceJob`。物件類型定義欄位與主鍵，個別物件對應一筆客戶、技師或服務工單。
3. 轉到 **Object Explorer**（`/objects`），選擇 `Customer`，使用頁面提供的篩選功能縮小範圍，再點選物件查看屬性。
4. 要查看關聯，先在 Ontology 確認關聯類型，再開啟 **Network Graph**（`/graph`）查看已載入物件之間的連線。要查單一物件的關聯，可透過[物件連結 API](technical-guide-zh-TW.md#查詢-api)取得另一端的物件。

### 閱讀 Pipeline 與 Workshop

1. 開啟 **Pipelines**（`/pipelines`）。示範資料包含五條 Pipeline。
2. 選取 **Revenue by Customer Type**，沿著步驟查看已付款發票的篩選、客戶資料的連接、分組彙總及排序。這個練習只需要查看定義。
3. 開啟 **Workshop**（`/workshop`），選用 **Pest Control Operations Center** 或 **Customer 360 View** 範本查看 KPI 與資料表。範本依賴病媒防治 Ontology 的物件類型。

### 使用 Action 與 AIP Chat

- **Actions**（`/actions`）會列出可用動作和參數。先核對參數與目標物件再執行。Action 可能更新物件，或建立如發票等新資料。`complete-service-job` 在現有示範資料可能遇到發票編號衝突。
- **AIP Chat**（`/aip`）可用來探索資料。可從「有哪些物件類型？」開始，並在 Ontology 頁面核對答案。如需使用外部模型，在 `.env` 設定 `OPENAI_API_KEY` 或 `ANTHROPIC_API_KEY` 後重新執行 `docker compose up -d`。

## 4. 功能入口與目前限制

| 頁面 | 用途與狀態 |
| --- | --- |
| Dashboard（`/`） | 檢視平台摘要並進入其他工作區。後端查詢失敗時，受影響的統計會顯示無法取得。 |
| Sanocare (Live)（`/sanocare`） | 檢視已同步的 Kelava 資料，可手動重新整理。未同步時會顯示提示。如果重新整理失敗，頁面會標明上一次成功載入的資料。 |
| Datasets（`/datasets`） | 瀏覽或建立資料集。病媒防治示範環境有五個預載資料集。 |
| Workshop（`/workshop`） | 瀏覽病媒防治儀表板，搜尋工單，或進入 Widget Builder 編輯配置。 |
| Code Workbook（`/workbook`） | 用 Markdown 撰寫筆記，並執行 SQL 或 JavaScript 儲存格。 |
| Scenarios（`/scenarios`） | 從病媒防治資料建立頁面內的試算情境，並與建立當時的基準比較。 |
| Functions（`/functions`） | 瀏覽並執行函式，可輸入 JSON 參數。病媒防治示範環境有三個預載函式。 |
| Data Connection（`/data-connection`） | 查看連線與檔案匯入功能。儲存連線密鑰需要獨立配置，請見技術文件。 |
| Data Lineage（`/lineage`） | 展示病媒防治的範例血緣圖。載入成功時會疊加 `pest-control` Ontology 的即時筆數。 |
| Pipeline Builder（`/pipelines`） | 查看 Pipeline 定義及執行紀錄。執行物件型 Pipeline 時，第一個來源須填物件類型的 API 名稱，例如 `Invoice`。部分預載範例使用 `invoices` 等別名。 |
| Network Graph（`/graph`） | 每種物件類型最多載入 100 筆，並查詢每個物件與連結類型的第一頁關聯。若 Gateway 回傳 `429`，畫面會保留已載入的連線並顯示提示。 |
| Scenarios（`/scenarios`） | 試算情境僅保留在當前頁面。非病媒防治環境可能顯示內建範例資料。 |
| Notifications（`/notifications`）、Monitors（`/monitors`） | 由 Sentinel 提供。通知可依嚴重程度和已讀狀態篩選、分頁瀏覽，並標為已讀。示範環境的通知和監控設定會在服務重啟時清空。 |
| Webhooks（`/webhooks`） | 管理 Webhook，展開項目可查詢投遞紀錄。根目錄 Compose 使用 PostgreSQL 保存設定及投遞紀錄。 |
| Compass（`/compass`） | 瀏覽、搜尋及管理已登記的資源。示範目錄從空清單開始，建立的目錄項目會在服務重啟時清空。 |
| Users、Groups | 分頁查看或編輯使用者資料、建立群組及管理成員。登入憑證由 Multipass 管理。 |
| Audit Log（`/admin/audit`） | 逐頁查看 PostgreSQL 已記錄的稽核事件，可依動作、使用者及 UTC 日期範圍篩選。 |

更多 Console 操作與排查資訊請參閱[繁體中文完整指南](guide-zh-TW.md)及其[已知限制](guide-zh-TW.md#已知限制)。

## 5. 日常操作與排錯

| 症狀 | 檢查與處理 |
| --- | --- |
| PostgreSQL 啟動時出現 `ports are not available` | 用 `netsh interface ipv4 show excludedportrange protocol=tcp` 檢查 Windows 保留範圍，以 `netstat -ano` 確認埠占用。若 `5434` 不可用，更新 `POSTGRES_HOST_PORT` 後重跑 Compose。 |
| Gateway 無法發布到主機 `8080` | 設定其他主機埠，例如 `GATEWAY_HOST_PORT=18080`。用 `docker compose port openfoundry 8080` 查目前的映射。 |
| 登入出現 `Unknown application` | 檢查根目錄 `.env` 的 `OPENFOUNDRY_NODE_ENV=development`，執行 `docker compose up -d`，再由 Console 重新點擊登入。 |
| OAuth 回呼被拒絕 | 確認起始網址是 `http://localhost:3000`，並從 `/login` 重走流程。 |
| 網頁開不了或 API 回傳 `502` | 先查 `docker compose ps -a` 和 `docker compose logs --tail=80 openfoundry`。Gateway 已啟動時，仍需確認實際處理該路由的後端。 |
| 單一頁面回傳 `500` | 紀錄頁面、API 路徑與回應中的錯誤識別碼，再查對應服務日誌。例如 `docker compose exec -T openfoundry tail -50 /tmp/svc-datasets.log`。 |

關閉示範環境並保留資料卷：

```powershell
docker compose down
```

要清空示範環境時，先匯出要保留的資料。`docker compose down -v` 會刪除 PostgreSQL 和應用程式的 Compose 資料卷，再次執行 `docker compose up --build -d` 會初始化空資料庫並匯入示範資料。
