# Foundry 相容性對照：權限模型

本文說明 OpenFoundry 實作了 Foundry 安全模型的哪些部分、各部分的程式碼位置，以及兩者的設計差異。[英文原文](foundry-fidelity.md)

## 參考來源

以下沿用英文原文的來源編號。原文引用的 Palantir 資料存放於此儲存庫之外。

- **S1** — Palantir Foundry 安全文件的擷取本位於 `Web-Grabber/palantir/PALANTIR_SECURITY_CONNECTORS_DOCS.md`。第 1 節為安全性概覽，第 2 節為 Markings，第 3 節為專案、角色與權限。原文列出的文件路徑是 `/docs/foundry/security/overview/`、`/security/markings/` 和 `/security/projects-and-roles/`。
- **S2** — 官方 Python SDK `foundry-platform-python`。其中 `docs/v2/Core/models/RoleId.md` 記載 Owner、Editor、Viewer、Discoverer 四種預設角色，`filesystem` 另提供資源角色操作，例如 `POST /v2/filesystem/resources/{resourceRid}/roles/add`。
- **S3** — 同一 SDK 的 `admin` 功能提供 `GET /v2/admin/roles/{roleId}` 和 `getBatch` 角色查詢操作。角色定義為唯讀。

## Foundry 規則與 OpenFoundry 實作

| Foundry 規則與來源 | OpenFoundry 的實作 |
| --- | --- |
| Organization 和 Marking 是強制限制，角色負責授予權限。任何角色都必須符合強制限制。（S1 第 1、3 節） | [授權判斷](../packages/permissions/src/authorizer.ts)依序檢查 Organization、Marking 和角色。平台管理員的一般資料操作也受前兩項限制。 |
| 角色授予在個別資源上，並由該資源包含的項目繼承。（S1 第 3 節、S2） | `RoleGrant` 記錄資源、授權對象和角色。路由指定要檢查的資源，`defaultResourceChain` 將平台根節點加到鏈的最後。鏈上符合要求的角色授權都可採用。 |
| 預設角色依權限由高到低為 Owner、Editor、Viewer、Discoverer。（S1 第 3 節、S2） | [角色定義](../packages/permissions/src/roles.ts)中的 `OPERATION_ROLES` 指定各操作所需的最低角色。 |
| 角色由平台定義，API 提供唯讀查詢。（S3） | 使用 `GET /admin/roles` 和 `GET /admin/roles/:roleId` 查詢平台定義的角色。資源角色授權另行儲存。 |
| 授權對象可以是使用者或群組。（S1 第 3 節、S2） | `principalType` 在內部模型為 `user` 或 `group`。呼叫者的群組來自驗證過的 Token。 |
| Marking 會向下繼承，使用者必須符合所有要求的 Marking。（S1 第 2 節） | 呼叫者必須具備資源和每一層上層容器要求的所有 Marking。 |
| 跨 Organization 存取需要分享設定。（S1 第 1 節） | 若資源或容器設定了允許清單，呼叫者的 Organization 必須出現在每一層設有清單的位置。OpenFoundry 尚未實作跨 Organization 分享。 |
| 加上或移除 Marking 是敏感操作，會立即影響資源及其中的項目。（S1 第 2 節） | `PUT /admin/resources/:rid/policy` 要求資源的 Owner 權限。 |
| 移除 Marking 的權限與讀取受保護資料的權限分開。（S1 第 2 節） | 平台管理員可讀取及替換資源政策，即使不符合政策的 Organization 或 Marking 要求。這項例外只適用於政策操作，可用來修復無人符合的政策。 |
| 建立者可以使用自己建立的資源。 | 新建 Ontology、Dataset 或 Pipeline 時，`grantCreatorOwner` 會授予建立者 Owner。 |
| 使用者只能看到至少有權發現的資源。（S1 第 2 節的發現權限） | Ontology、Dataset 和 Pipeline 的清單使用 `filterDiscoverable` 過濾。 |

資源角色管理採用 S2 的請求格式。使用 `POST /admin/resources/{resourceRid}/roles/add` 和 `POST /admin/resources/{resourceRid}/roles/remove` 新增或移除授權。請求主體的 `roles` 陣列中，每筆包含 `principalId`、`principalType`（`USER` 或 `GROUP`）和 `roleId`。透過 `GET /admin/resources/{resourceRid}/roles` 查看授權。

## 設計差異

- **資源層級。** Foundry 以 Project 作為主要安全邊界。OpenFoundry 的 Ontology、Dataset 和 Pipeline 各自作為容器，直接位於同一個平台根節點下。根節點的授權可達到類似整個 Space 範圍授權的效果。
- **角色委派。** Foundry 允許角色持有者授予相同或較低的角色，例如 Editor 可授予 Viewer。OpenFoundry 將角色管理權限限於 Owner。
- **資料夾與檔案授權。** Foundry 預設停用這類授權，並建議保持停用。OpenFoundry 尚未提供這類授權。
- **其他存取機制。** 限定範圍的工作階段（scoped sessions）、存取申請和跨 Organization 分享目前尚未實作。
- **平台管理員。** OpenFoundry 將 Token 中的 `ADMIN` 或 `SERVICE_ACCOUNT` 視為平台根節點的 Owner。Owner 權限會沿資源鏈向下繼承，日常資源存取仍受 Organization 和 Marking 約束。Foundry 採用各項權限控制來處理管理操作。
- **路徑中的資源識別碼。** Ontology 服務在授權前會把 API 名稱解析成 RID，因此設在 RID 上的 Marking 也會約束使用 API 名稱的請求。英文原文另指出，Objects 和 Actions 以路徑中的 `ontologyRid` 字串作為範圍，授權或 Marking 應與呼叫者使用的識別碼一致。
- **群組與 Marking 成員資格。** Foundry 把群組和 Marking 的成員資格當成獨立資源管理。OpenFoundry 由操作人員透過 Multipass 帳號 CLI 設定 `users.group_ids` 和 `users.marking_ids`。密碼登入、授權碼交換、更新 Token 時，Multipass 將它們簽入 `groups` 和 `markings` claims。採用 `client_credentials` 的 client 不帶這兩項 claims。

## 程式碼與測試位置

| 功能 | 位置 |
| --- | --- |
| 角色與操作所需的最低權限 | [roles.ts](../packages/permissions/src/roles.ts) |
| 權限判斷 | [authorizer.ts](../packages/permissions/src/authorizer.ts) |
| 授權與政策儲存 | [authorization-store.ts](../packages/permissions/src/authorization-store.ts)、[遷移 SQL](../db/migrations/014_resource_authorization.sql)、[Compose 初始化 SQL](../scripts/migrate.sql)。檔案模式由服務共用 `/tmp/openfoundry-data/authorization.json`，PostgreSQL 模式使用 `resource_role_grants` 和 `resource_policies`。 |
| 路由授權 | [middleware.ts](../packages/permissions/src/middleware.ts)中的 `requirePermission(operation)` 和 `registerAuthorization`。 |
| 已驗證身分 | [Gateway proxy](../services/svc-gateway/src/proxy.ts)寫入身分標頭，[identityFromHeaders](../packages/permissions/src/identity.ts)讀取。 |
| 帳號 CLI | [users.ts](../services/svc-multipass/src/cli/users.ts) |
| 角色與政策管理 API | [permissions.ts](../services/svc-admin/src/routes/v2/permissions.ts) |
| 驗證方式 | [共用授權測試](../packages/permissions/tests/authorization.test.ts)以相同案例測試記憶體、共用檔案和由兩種 schema 建立的 PostgreSQL。[Ontology 授權測試](../services/svc-ontology/tests/authorization.test.ts)及 [Admin 角色測試](../services/svc-admin/tests/resource-roles.test.ts)涵蓋路由行為。 |
