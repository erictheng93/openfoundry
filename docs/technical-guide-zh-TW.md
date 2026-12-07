# OpenFoundry 技術文件

OpenFoundry 提供一部分 Foundry 相容 API，供本機開發、測試與展示。本文介紹元件、資料儲存、API、身分驗證與權限。首次啟動與介面操作請參閱[繁體中文使用手冊](user-manual-zh-TW.md)。

## 各平台開發與維運

依使用的環境前往 [Windows](#windows--powershell-與-wsl-2)、[macOS](#macos--終端機與-docker-desktop) 或 [Linux](#linux--docker-engine-與無桌面環境)。以下命令除另有說明外，均在專案根目錄執行。

### Windows — PowerShell 與 WSL 2

從 PowerShell 檢查 Docker context、引擎種類、Compose 設定與主機監聽埠。`OSType` 應顯示 `linux`，因為專案使用 Alpine 容器映像。最後一條命令會列出 Windows 即使沒有程式監聽也可能拒絕綁定的 TCP 保留範圍。

```powershell
docker context show
docker info --format '{{.OSType}}/{{.Architecture}}'
docker compose config --quiet
Get-NetTCPConnection -State Listen -LocalPort 3000,8080,5434 -ErrorAction SilentlyContinue |
  Select-Object LocalAddress, LocalPort, OwningProcess
netsh interface ipv4 show excludedportrange protocol=tcp
```

碰到保留埠或衝突時，改用 `POSTGRES_HOST_PORT` 或 `GATEWAY_HOST_PORT`，再執行 `docker compose up -d` 套用設定。下方的 [PowerShell API 範例](#windowspowershell)可直接驗證資料。若在 WSL 裡開發，先確認 Docker Desktop 已為該發行版啟用 WSL 整合，然後使用下方的 shell 版範例。

### macOS — 終端機與 Docker Desktop

`uname -m` 顯示終端機環境的架構，`docker info` 顯示實際引擎的架構。當原生依賴安裝失敗或訊息出現 `exec format error`，先確認建置使用的是預期引擎與架構。若用 Rosetta 啟動終端機，另可在「關於這台 Mac」確認實體處理器。

```bash
uname -m
docker context ls
docker info --format '{{.OSType}}/{{.Architecture}}'
docker compose config --quiet
for port in 3000 8080 5434; do
  lsof -nP -iTCP:"$port" -sTCP:LISTEN
done
```

在建置時找不到 Docker daemon，先從「應用程式」啟動 Docker Desktop，並用 `docker context ls` 確認當前連到預期引擎。檢查連接埠後，可用[終端機 API 範例](#macos-與-linuxzsh--bash)驗證。

### Linux — Docker Engine 與無桌面環境

檢查 Docker context 及 daemon 是否可用，再確認主機埠占用。若使用採 systemd 的系統層級 Docker Engine，可用 `systemctl status docker` 查服務。若採 rootless 或 Docker Desktop，應依所用引擎的方式確認服務和權限。

```bash
docker context ls
docker version
docker compose config --quiet
ss -ltn '( sport = :3000 or sport = :8080 or sport = :5434 )'
```

若 `docker version` 已顯示 Client 卻在 Server 區段回報 `permission denied`，請確認目前帳號對所選引擎的存取權。Docker Engine 的 Docker 群組具有主機系統層級的權限，應依該主機的管理方式授權。驗證 API 時，使用[終端機範例](#macos-與-linuxzsh--bash)。[Docker Engine 的 Linux 權限說明](https://docs.docker.com/engine/install/linux-postinstall/)

#### 從工作站開啟遠端 Linux 的 Console

若服務在沒有桌面的 Linux 主機上，以 `OPENFOUNDRY_BIND_HOST=127.0.0.1` 啟動。在有瀏覽器的工作站執行以下命令，將 `user@linux-host` 換成可登入的帳號與主機。保留 SSH 工作階段，再於工作站瀏覽器開啟 [http://localhost:3000/login](http://localhost:3000/login)，以符合示範 OAuth 的回呼網址。

```bash
ssh -N -L 127.0.0.1:3000:127.0.0.1:3000 user@linux-host
```

## 執行架構

根目錄 [Compose 設定](../docker-compose.yml) 啟動兩個容器。`openfoundry` 容器執行 Vite Console 和十二個後端服務，`postgres` 容器執行 PostgreSQL 16。瀏覽器存取 Console 時，Vite 將 `/api` 和 `/multipass` 請求轉送到同一容器的 Gateway。Gateway 再依路徑轉送至相應服務。

| 服務 | 內部埠 | 責任 |
| --- | --- | --- |
| Console | 3000 | 使用者介面和同源 Proxy |
| Gateway | 8080 | API 路由、Token 驗證和身分轉送 |
| Ontology | 8081 | Ontology、物件類型、連結類型和 Action 類型定義 |
| Objects | 8082 | 物件、關聯、ObjectSet 查詢和聚合 |
| Actions | 8083 | 驗證參數及執行業務動作 |
| Multipass | 8084 | OAuth、登入和 Token 簽發 |
| Datasets | 8085 | 資料集、分支、檔案、Pipeline 和資料連線 |
| Compass | 8086 | 已登記資源的目錄、階層及搜尋 |
| Admin | 8087 | 使用者、群組、資源政策和角色授權 |
| Functions | 8088 | 函式清單和執行 |
| Webhooks | 8089 | Webhook 設定及投遞紀錄 |
| Sentinel | 8091 | 通知、監控和排程 |
| AIP | 8092 | 對話、AI 代理和模型資源 |
| PostgreSQL | 5432 | 結構化資料與持久化 |

根目錄 Compose 發布 Console、Gateway 和 PostgreSQL 的主機埠。服務透過內部埠互通。Media 需要另外啟動。

## 資料模型與儲存

| 概念 | 說明 |
| --- | --- |
| Ontology | 結構化定義的容器。物件類型的 API 名稱只需在同一 Ontology 內唯一。 |
| 物件類型與物件 | 類型定義欄位與主鍵。物件是具體資料，通常以 Ontology、類型和主鍵定位。 |
| 連結類型與連結 | 類型定義關係兩端。物件連結 API 回傳另一端的物件。 |
| Action | 有參數的業務操作，可建立或更新資料。先透過 `validate` 檢查參數，再視需求呼叫 `apply`。 |
| Dataset | 可管理分支、交易和檔案的資料資源。分支和交易屬於 Dataset。 |
| Pipeline | 定義資料處理步驟和相依關係，並可記錄執行結果。 |
| RID | 資源識別碼。用 API 回傳的 RID 呼叫後續路徑，尤其是同名資源可能出現在不同 Ontology 時。 |

根目錄 Compose 的 `DATABASE_URL` 指向容器內部的 `postgres:5432`。調整 `POSTGRES_HOST_PORT` 只會改變主機端入口。支援 PostgreSQL 的服務會在有連線字串時使用 PostgreSQL，其他資料依服務實作使用記憶體或檔案。

- `pgdata` 保存 PostgreSQL 資料。初始化時載入 [基礎 schema](../scripts/migrate.sql) 及 Compose 指定的 Pipeline migrations。
- `openfoundry-data` 掛載到 `/tmp/openfoundry-data`，供採用本機檔案儲存的元件使用。
- 根目錄 Compose 中的 Sentinel 採用記憶體儲存。通知、監控設定和執行紀錄會在 Sentinel 程序重啟時清空。
- Compass 的資源目錄採用記憶體儲存，服務重啟後會清空。
- 使用 PostgreSQL 儲存 Sentinel 監控設定的既有部署，需先套用 [017 遷移](../db/migrations/017_sentinel_monitor_ontology.sql)，讓監控條件能保存 Ontology RID。
- Compose 初始化 SQL 只會在空的 `pgdata` 執行。既有資料庫需先確認已套用哪些 migration，再升級。Compose schema 與 [完整遷移系列](../db/migrations/) 有差異，例如後者包含多租戶 RLS。
- 儲存資料連線憑證需要在 Datasets 服務環境配置 `CONNECTIVITY_SECRETS_KEY`。其值是 Base64 編碼的 32 位元組金鑰，根目錄 Compose 目前未轉入該變數。

## 查詢 API

下列範例透過 Console 的同源 Proxy 查詢本機示範資料，可沿用已設定的 Gateway 主機埠。請先依[使用手冊](user-manual-zh-TW.md)啟動示範。

### Windows（PowerShell）

```powershell
$base = 'http://localhost:3000'
$ontologies = Invoke-RestMethod "$base/api/v2/ontologies"
$ontology = $ontologies.data | Where-Object apiName -eq 'pest-control' | Select-Object -First 1
if (-not $ontology) { throw '找不到 pest-control 示範 Ontology' }

$rid = $ontology.rid
(Invoke-RestMethod "$base/api/v2/ontologies/$rid/objectTypes").data |
  Select-Object apiName, displayName
(Invoke-RestMethod "$base/api/v2/ontologies/$rid/objects/Customer").data |
  Select-Object -First 3
(Invoke-RestMethod "$base/api/v2/pipelines").data | Select-Object name, rid
```

直接查 Gateway 健康狀態時，使用實際發布的主機埠。以下 PowerShell 可自動取得目前的埠號。

```powershell
$mapping = docker compose port openfoundry 8080
$gatewayPort = ($mapping -split ':')[-1]
Invoke-RestMethod "http://localhost:${gatewayPort}/status/health"
```

### macOS 與 Linux（zsh / Bash）

使用 `curl` 發送請求，以 `jq` 擷取 RID 和顯示 JSON。請先確認 `curl` 和 `jq` 已安裝。使用 SSH 轉送時，可從工作站執行前三個查詢。直接檢查 Gateway 健康狀態的命令請在執行 Compose 的主機上操作。

```bash
base='http://localhost:3000'
rid=$(curl -fsS "$base/api/v2/ontologies" |
  jq -er '.data[] | select(.apiName == "pest-control") | .rid') || exit 1

curl -fsS "$base/api/v2/ontologies/$rid/objectTypes" |
  jq '.data[] | {apiName, displayName}'
curl -fsS "$base/api/v2/ontologies/$rid/objects/Customer" | jq '.data[0:3]'
curl -fsS "$base/api/v2/pipelines" | jq '.data[] | {name, rid}'

mapping=$(docker compose port openfoundry 8080) || exit 1
curl -fsS "http://localhost:${mapping##*:}/status/health"
```

| 操作 | 路徑 |
| --- | --- |
| 讀取 Ontology 詳細資訊 | `GET /api/v2/ontologies/{ontologyRid}` |
| 列出物件 | `GET /api/v2/ontologies/{ontologyRid}/objects/{objectType}` |
| 依主鍵查物件 | `GET /api/v2/ontologies/{ontologyRid}/objects/{objectType}/{primaryKey}` |
| 查關聯物件 | `GET /api/v2/ontologies/{ontologyRid}/objects/{objectType}/{primaryKey}/links/{linkType}` |
| 載入 ObjectSet | `POST /api/v2/ontologies/{ontologyRid}/objectSets/loadObjects` |
| 驗證或執行 Action | `POST /api/v2/ontologies/{ontologyRid}/actions/{action}/validate` 或 `/apply` |
| 查資料集分支 | `GET /api/v2/datasets/{datasetRid}/branches` |
| 查 Pipeline 清單 | `GET /api/v2/pipelines` |
| 查通知清單 | `GET /api/v2/notifications` |
| 取得 OAuth Token | `POST /multipass/api/oauth2/token` |
| 查目前登入的使用者 | `GET /multipass/api/auth/me` |

`/api/v1` 和 `/api/v2` 各自有資料格式與支援範圍。以資料集分支為例，v1 使用 `branchId`，v2 使用 `name`。遷移客戶端時，應同時檢查路徑、請求和回應結構。[繁中 API 參考](guide-zh-TW.md#api-參考) · [README 的 v1 路由清單](../README.md#foundry-v1-api)

## 身分驗證與授權

### OAuth 與服務身分

Console 採用 OAuth Authorization Code 加上 PKCE S256。Multipass 驗證已登記的 client、精確回呼網址、PKCE 參數及使用者密碼，成功後把瀏覽器導回 Console，再由 Console 用授權碼交換 Token。程式之間可使用已註冊的機密 client 執行 `client_credentials` 流程。

正式環境需以實際 Console 的來源註冊 `OAUTH_CLIENTS`，例如指定其 HTTPS 來源加上 `/login` 作為回呼，並使用 Multipass 的帳號 CLI 建立管理員。Gateway 要以與 Multipass 簽章金鑰配對的公鑰設定 `AUTH_PUBLIC_KEY`，簽發者需與 Multipass 一致。服務端啟用 `ENFORCE_PERMISSIONS` 時，也要啟用 Gateway 的 Token 驗證，才能把已驗證的身分傳入服務。[繁中正式部署步驟](guide-zh-TW.md#正式部署)

Gateway 會移除外部請求自帶的 `x-user-*` 標頭，並從驗證過的 Token 產生服務信任的身分標頭。登入、Token 驗證與資源授權是各自獨立的檢查。本機示範的預設設定允許直接呼叫上方查詢範例。

### 資源權限的判斷順序

1. **Organization**。資源或上層容器如果指定允許的 Organizations，呼叫者在每個有設限的層級都要符合。
2. **Marking**。呼叫者必須具備資源及各層容器要求的所有標記。
3. **角色**。依操作檢查最低角色。角色可授予使用者或群組，也可由容器向下繼承。

| 角色 | 典型權限 |
| --- | --- |
| Discoverer | 發現資源的存在 |
| Viewer | 讀取資源內容 |
| Editor | 編輯資源或執行 Action |
| Owner | 管理資源及角色授權 |

角色定義由平台固定。新建 Ontology、Dataset 或 Pipeline 的建立者會取得該資源的 Owner。資源清單會依可發現權限過濾。`ADMIN` 和 `SERVICE_ACCOUNT` 的平台管理權限以平台根節點的 Owner 表示，因此一般資源操作仍受 Organization 和 Marking 管制。平台管理員可讀取及替換資源政策，以便處理無人符合的限制。

OpenFoundry 的主要資源直接位於平台根節點下。與 Foundry 的 Project 權限邊界、角色授權委派及群組成員管理相比，實作範圍較小。完整比較與原始碼索引見 [Foundry 權限模型對照（繁體中文）](foundry-fidelity-zh-TW.md)。

## 開發與故障定位

| 範圍 | 檔案或命令 |
| --- | --- |
| 啟動順序、服務日誌和示範資料 | [docker-entrypoint.sh](../docker-entrypoint.sh) |
| 瀏覽器路由 | [Console routes](../apps/app-console/src/routes.tsx) |
| Vite Proxy 和前端 API 基底 | [Vite 設定](../apps/app-console/vite.config.ts)、[Console 設定](../apps/app-console/src/config.ts) |
| 授權判斷與角色 | [authorizer.ts](../packages/permissions/src/authorizer.ts)、[roles.ts](../packages/permissions/src/roles.ts) |
| 角色與政策管理 API | [permissions.ts](../services/svc-admin/src/routes/v2/permissions.ts) |
| 型別、建置、測試、Lint | `pnpm typecheck`、`pnpm build`、`pnpm test`、`pnpm lint` |

排查問題時，先以 `docker compose ps -a` 確認容器狀態，接著檢查 Gateway 健康狀態和實際失敗的 API。根目錄 Compose 的各後端將日誌寫到應用容器內的 `/tmp/svc-*.log`。例如查 Pipeline 時，可執行 `docker compose exec -T openfoundry tail -50 /tmp/svc-datasets.log`。當 Gateway 回傳 `502`，確認路由對應的服務是否啟動。當 API 回傳 `500`，用回應的錯誤識別碼或請求時間對照服務日誌。
