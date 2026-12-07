import { readFileSync } from "node:fs";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { createPgConfig } from "@electric-sql/pglite/node-postgres";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { FileAuthorizationStore } from "@openfoundry/permissions";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createServer } from "../src/server.js";
import { PgDatasetStore } from "../src/store/pg-dataset-store.js";
import { PgFileStore } from "../src/store/pg-file-store.js";
import { PgPipelineStore } from "../src/store/pg-pipeline-store.js";

let db: PGlite;
let pool: pg.Pool;
let app: Awaited<ReturnType<typeof createServer>>;
let datasetRid: string;
let pipelineRid: string;

beforeAll(async () => {
  db = await PGlite.create({ extensions: { citext, pgcrypto } });
  for (const file of [
    "scripts/migrate.sql",
    "db/migrations/006_phase2_pipelines.sql",
    "db/migrations/013_pipeline_source_ontology.sql",
  ]) {
    await db.exec(readFileSync(new URL(`../../../${file}`, import.meta.url), "utf8"));
  }
  pool = new pg.Pool(createPgConfig(db));
  const datasetStore = new PgDatasetStore(pool);
  const pipelineStore = new PgPipelineStore(pool);
  ({ rid: datasetRid } = await datasetStore.createDataset({ name: "Postgres dataset" }));
  ({ rid: pipelineRid } = await pipelineStore.createPipeline({
    name: "Postgres pipeline",
    ontologyRid: "ri.ontology.main.ontology.test",
    inputDatasets: ["Customer"],
    outputDataset: "Sorted customers",
    steps: [{
      id: "sort", name: "Sort", type: "SORT",
      config: { fields: [{ field: "name", direction: "asc" }] },
    }],
  }));
  app = await createServer({
    config: { port: 0, host: "127.0.0.1", logLevel: "silent", nodeEnv: "test" },
    authorizationStore: new FileAuthorizationStore(null),
    datasetStore,
    fileStore: new PgFileStore(pool),
    pipelineStore,
  });
});

afterAll(async () => {
  await app?.close();
  await pool?.end();
  await db?.close();
});

it("lists datasets, reads the default branch, and commits a transaction", async () => {
  const list = await app.inject("/api/v2/datasets");
  expect(list.statusCode).toBe(200);
  expect(list.json().data).toMatchObject([{ rid: datasetRid, name: "Postgres dataset" }]);
  const branches = await app.inject(`/api/v2/datasets/${datasetRid}/branches`);
  expect(branches.statusCode).toBe(200);
  expect(branches.json().data).toMatchObject([{ name: "main" }]);
  const transactions = `/api/v2/datasets/${datasetRid}/transactions`;
  const opened = await app.inject({
    method: "POST", url: `${transactions}?branchName=main`, payload: { transactionType: "UPDATE" },
  });
  expect(opened.statusCode).toBe(201);
  const commit = await app.inject({ method: "POST", url: `${transactions}/${opened.json().rid}/commit` });
  expect(commit.statusCode).toBe(200);
  expect(commit.json()).toMatchObject({ status: "COMMITTED", committedAt: expect.any(String) });
});

it("loads a pipeline definition and records executions in its run history", async () => {
  const path = `/api/v2/pipelines/${pipelineRid}`;
  const definition = await app.inject(path);
  expect(definition.statusCode).toBe(200);
  expect(definition.json()).toMatchObject({ name: "Postgres pipeline" });
  const initialRuns = await app.inject(`${path}/runs`);
  expect(initialRuns.statusCode).toBe(200);
  expect(initialRuns.json().data).toEqual([]);

  const mockFetch = vi.fn(async () => Response.json({
    data: [{
      rid: "object-rid", primaryKey: "customer-1", objectType: "Customer", properties: { name: "Alex" },
    }],
  }));
  vi.stubGlobal("fetch", mockFetch);
  try {
    const execution = await app.inject({ method: "POST", url: `${path}/execute` });
    expect(execution.statusCode).toBe(200);
    expect(execution.json()).toMatchObject({ status: "SUCCEEDED", resultData: [{ name: "Alex" }] });
    const runs = await app.inject(`${path}/runs`);
    expect(runs.statusCode).toBe(200);
    expect(runs.json().data).toMatchObject([{ rid: execution.json().rid, status: "SUCCEEDED" }]);
  } finally {
    vi.unstubAllGlobals();
  }
});
