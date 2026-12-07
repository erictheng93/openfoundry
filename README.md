# OpenFoundry

**A local-first Palantir Foundry emulator for development and testing.**

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg)](https://www.typescriptlang.org/)

---

## What is OpenFoundry?

OpenFoundry implements a subset of Palantir Foundry's APIs for local development, testing, and demos. It includes a Vite console and a pest control demo ontology.

See the Traditional Chinese [user guide](docs/guide-zh-TW.md) for workflows and [known limitations](docs/guide-zh-TW.md#已知限制).

繁體中文文件：[完整指南](docs/guide-zh-TW.md) · [使用手冊](docs/user-manual-zh-TW.md) · [技術文件](docs/technical-guide-zh-TW.md) · [Foundry 權限模型對照](docs/foundry-fidelity-zh-TW.md)

---

## Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/erictheng93/openfoundry.git
cd openfoundry

# 2. Install dependencies
pnpm install

# 3. Build workspace packages and start the host demo
pnpm build
bash start.sh

# Console:  http://localhost:3000
# Gateway:  http://localhost:8080
# Login:    admin / admin123
```

For a host-based demo, leave `DATABASE_URL` unset. Services then use in-memory or local file storage, depending on the service. When Docker is available, `start.sh` attempts to start PostgreSQL. Services that support PostgreSQL use it when `DATABASE_URL` is configured.

`start.sh` stops processes listening on its startup ports. Check for other applications using those ports before running it.

To re-seed data from scratch:

```bash
bash start.sh --reseed
```

---

## Local Docker Demo

Docker Compose starts the console and twelve backend services in one container and PostgreSQL in a second container. Docker Desktop or Docker Engine with the Compose plugin is sufficient.

Add these settings to `.env` in the repository root. If the file already exists, edit it in place.

```dotenv
OPENFOUNDRY_BIND_HOST=127.0.0.1
OPENFOUNDRY_NODE_ENV=development
```

Compose publishes the console on port `3000`, the gateway on `8080`, and PostgreSQL on `5434`. If Windows reserves `5434` or another service uses `8080`, set the affected host ports in `.env` to available alternatives, for example `POSTGRES_HOST_PORT=15434` and `GATEWAY_HOST_PORT=18080`. The console proxies API and OAuth requests to the gateway inside its container.

```bash
docker compose up --build -d
docker compose ps
docker compose logs -f openfoundry
```

When the console is ready, open [http://localhost:3000](http://localhost:3000), select **Login with OAuth**, and sign in with `admin` / `admin123`. Use `localhost` in the browser because the demo OAuth client registers the exact callback `http://localhost:3000/login`.

An **Unknown application** error means Multipass could not find the OAuth client. Check the demo settings above and rerun Compose to apply them. For production sign-in, follow the [deployment guide](docs/guide-zh-TW.md#正式部署) to register the OAuth client and create an administrator account.

For AIP Chat with an external model, set `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` in `.env` and rerun Compose.

To stop the demo and keep its data:

```bash
docker compose down
```

Compose stores data in `pgdata` and `openfoundry-data`. The following commands delete both volumes and seed a fresh demo:

```bash
docker compose down -v
docker compose up --build -d
```

---

## Working Features

| Category | What Works |
|----------|-----------|
| **Backend Services** | 12 services in the root Compose demo, including Compass, Sentinel, and Webhooks. |
| **Pest Control Ontology** | 47 objects across 7 types, including Customer, Technician, and ServiceJob |
| **SearchJsonQueryV2** | 13 filter operators (eq, gt, lt, gte, lte, isNull, contains, startsWith, and, or, not, prefix, anyTerm) |
| **ObjectSet loadObjects** | 7 ObjectSet types (base, filter, union, intersect, subtract, searchAround, staticSet) |
| **Aggregations** | 6 metrics (min, max, avg, sum, count, approximateDistinct) |
| **Authentication** | OAuth2 PKCE + client_credentials flows; JWT tokens |
| **Business Actions** | 4 action types with real side effects (create, modify, delete objects) |
| **Linked Objects** | 8 link types with linked object navigation via searchAround |
| **AIP Chat** | Multi-turn chat with smart mock LLM that understands the ontology |
| **Workshop** | Operational dashboard with live object counts and status |
| **Compass** | Browse and manage resources registered in Compass. Demo entries are held in memory until the service restarts. |
| **Pipeline Builder** | 5 pre-built pipelines with DAG visualization |
| **Datasets** | 5 seeded datasets with branch and file management |
| **Connectivity** | API routes for connections, JDBC drivers, and imports |
| **Functions** | 3 seeded TypeScript functions with execute endpoint |

---

## Architecture

```
                          +------------------+
                          |   app-console    |  Vite frontend
                          |     :3000        |
                          +--------+---------+
                                   |
                          +--------+---------+
                          |   svc-gateway    |  API gateway / routing
                          |     :8080        |
                          +--------+---------+
                                   |
         +----------+---------+----+----+---------+----------+
         |          |         |         |         |          |
   +-----+--+ +----+---+ +---+----+ +--+-----+ +-+------+ +-+--------+
   |multipass| |ontology| |objects | |actions | |datasets| |   admin  |
   |  :8084  | | :8081  | | :8082  | | :8083  | | :8085  | |  :8087   |
   +---------+ +--------+ +--------+ +--------+ +--------+ +----------+
                     |               |               |
              +------+-----+  +------+-----+  +------+-----+
              | functions  |  |  sentinel  |  |    aip     |
              |   :8088    |  |   :8091    |  |   :8092    |
              +------------+  +------------+  +------------+

   The root Compose demo uses Sentinel's in-memory stores.
   Services with PostgreSQL stores use them when DATABASE_URL is set.
```

---

## Running Services

| Service | Port | Description |
|---------|------|-------------|
| `svc-gateway` | 8080 | API gateway -- routes requests, handles auth |
| `svc-ontology` | 8081 | Ontology CRUD -- object types, link types, action types |
| `svc-objects` | 8082 | Object storage -- CRUD, ObjectSet queries, aggregations |
| `svc-actions` | 8083 | Action execution -- validation, side effects |
| `svc-multipass` | 8084 | Authentication -- users, groups, tokens, OAuth2 |
| `svc-datasets` | 8085 | Dataset management -- files, schemas, branches |
| `svc-admin` | 8087 | Platform admin -- configuration, user management |
| `svc-functions` | 8088 | Functions -- user-defined TypeScript functions |
| `svc-sentinel` | 8091 | Monitors -- scheduler, data fetcher, email digest effects |
| `svc-aip` | 8092 | AI Platform -- mock LLM chat, embeddings |

> Services not currently started by `start.sh`: svc-compass (:8086), svc-webhooks (:8089), svc-media (:8090). These exist in the codebase but are not wired into the startup script.

---

## API Compatibility

The gateway listens at `http://localhost:8080` by default. Use the published `GATEWAY_HOST_PORT` when customized in Docker. Routes require their corresponding backend service.
Most follow Palantir's `/api/v2` prefix convention; a subset of the ontology, object, action and dataset
operations is also served under Palantir's older `/api/v1` prefix, listed at the end of this section.

### Ontologies

```
GET    /api/v2/ontologies                              List ontologies
GET    /api/v2/ontologies/:rid                         Get ontology
```

### Object Types

```
GET    /api/v2/ontologies/:rid/objectTypes             List object types
GET    /api/v2/ontologies/:rid/objectTypes/:apiName    Get object type
```

### Objects

```
GET    /api/v2/ontologies/:rid/objects/:type           List objects
GET    /api/v2/ontologies/:rid/objects/:type/:pk       Get object
POST   /api/v2/ontologies/:rid/objectSets/loadObjects  Query via ObjectSet
POST   /api/v2/ontologies/:rid/objectSets/aggregate    Aggregate objects
```

### Linked Objects

```
GET    /api/v2/ontologies/:rid/objects/:type/:pk/links/:linkType
                                                        List linked objects
```

### Actions

```
GET    /api/v2/ontologies/:rid/actionTypes             List action types
POST   /api/v2/ontologies/:rid/actions/:action/apply   Apply action
POST   /api/v2/ontologies/:rid/actions/:action/validate  Validate action
```

### Datasets

```
GET    /api/v2/datasets                                List datasets
GET    /api/v2/datasets/:rid                           Get dataset
GET    /api/v2/datasets/:rid/branches                  List branches
```

### Functions

```
GET    /api/v2/functions                               List functions
POST   /api/v2/functions/:functionRid/execute          Execute function with optional JSON arguments
```

### Compass (Resource Navigation)

```
GET    /api/v2/compass/resources                       List root resources
GET    /api/v2/compass/resources/:rid/children         List children
```

### AIP (AI Platform)

```
POST   /api/v2/aip/chat                               Multi-turn chat
GET    /api/v2/aip/agents                              List agents
```

### Foundry v1 API

`/api/v1` is a separate API, not the same one behind another prefix: it serves Foundry's v1 models,
which differ from v2 in shape (`ObjectType.primaryKey` is a list, an object nests its values under
`properties`, a branch is keyed `branchId`), so responses are not interchangeable between the two.

```
GET    /api/v1/ontologies                                       List ontologies (unpaginated)
GET    /api/v1/ontologies/:rid                                  Get ontology
GET    /api/v1/ontologies/:rid/objectTypes                      List object types
GET    /api/v1/ontologies/:rid/objectTypes/:type                Get object type
GET    /api/v1/ontologies/:rid/objectTypes/:type/outgoingLinkTypes
                                                                List outgoing link types
GET    /api/v1/ontologies/:rid/actionTypes                      List action types
GET    /api/v1/ontologies/:rid/actionTypes/:apiName             Get action type
GET    /api/v1/ontologies/:rid/queryTypes                       List query types
GET    /api/v1/ontologies/:rid/objects/:type                    List objects
GET    /api/v1/ontologies/:rid/objects/:type/:pk                Get object
GET    /api/v1/ontologies/:rid/objects/:type/:pk/links/:linkType
                                                                List linked objects
POST   /api/v1/ontologies/:rid/objects/:type/search             Search objects
POST   /api/v1/ontologies/:rid/objects/:type/aggregate          Aggregate objects
POST   /api/v1/ontologies/:rid/actions/:action/apply            Apply action
POST   /api/v1/ontologies/:rid/actions/:action/applyBatch       Apply action in batch
POST   /api/v1/ontologies/:rid/actions/:action/validate         Validate action
POST   /api/v1/datasets                                         Create dataset
GET    /api/v1/datasets/:rid                                    Get dataset
GET    /api/v1/datasets/:rid/branches                           List branches
POST   /api/v1/datasets/:rid/branches                           Create branch
GET    /api/v1/datasets/:rid/branches/:branchId                 Get branch
DELETE /api/v1/datasets/:rid/branches/:branchId                 Delete branch
POST   /api/v1/datasets/:rid/transactions                       Create transaction
POST   /api/v1/datasets/:rid/transactions/:txRid/commit         Commit transaction
POST   /api/v1/datasets/:rid/transactions/:txRid/abort          Abort transaction
GET    /api/v1/datasets/:rid/files                              List files
GET    /api/v1/datasets/:rid/files/*                            Get file metadata
DELETE /api/v1/datasets/:rid/files/*                            Delete file
```

Operations v1 declares that OpenFoundry does not serve -- the file upload and the whole
`attachments` namespace -- answer 404 rather than a wrong shape; the source records why where each
would have gone.

### Authentication

```
GET    /multipass/api/auth/me                         Get current user
POST   /multipass/api/oauth2/token                     OAuth2 token endpoint
GET    /multipass/api/oauth2/authorize                 OAuth2 authorize: sign-in page
POST   /multipass/api/oauth2/authorize                 Sign-in form submission (redirects with a code)
```

---

## Demo Login Credentials

| Username | Password | Role |
|----------|----------|------|
| `admin` | `admin123` | Administrator |

These credentials are available in development mode.

---

## Project Structure

```
openfoundry/
+-- apps/
|   +-- app-console/          Vite frontend console
|   +-- app-docs/             Documentation site
|   +-- app-workshop/         Low-code page builder
+-- conjure/                  Conjure YAML service definitions
+-- db/                       PostgreSQL migrations
+-- deploy/                   Docker and Helm deployment configs
+-- packages/                 Shared libraries and SDKs
+-- scripts/                  Build, migration, and seed scripts
+-- services/                 Backend service implementations
+-- tests/                    Integration and end-to-end tests
+-- start.sh                  One-command startup script
+-- turbo.json                Turborepo pipeline config
+-- pnpm-workspace.yaml       pnpm workspace definition
```

---

## Development

### Commands

```bash
# Start everything
bash start.sh

# Build all packages and services
pnpm build

# Run unit tests
pnpm test

# Lint all packages
pnpm lint

# Type-check all packages
pnpm typecheck
```

### Prerequisites

- **Node.js** >= 20.0.0
- **pnpm** >= 10.27.0
- **Docker** with Compose for the Docker demo, or optionally for PostgreSQL when running services on the host

---

## Contributing

We welcome contributions of all kinds.

1. **Fork** the repository and create a feature branch.
2. **Install** dependencies with `pnpm install`.
3. **Make your changes** -- add tests for new functionality.
4. **Run checks**: `pnpm build && pnpm test && pnpm lint && pnpm typecheck`.
5. **Submit a pull request** with a clear description of the change.

---

## License

Licensed under the [Apache License 2.0](LICENSE).

```
Copyright 2024 OpenFoundry Contributors

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```
