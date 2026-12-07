import type { FastifyInstance } from "fastify";
import type { DatasetReadWriteStore, StoredDataset } from "../../store/dataset-store.js";
import { filterDiscoverable, grantCreatorOwner, requireCaller, requirePermission } from "@openfoundry/permissions";
import { paginateArray } from "./pagination-helpers.js";

/** Serialize a StoredDataset to the wire format. */
function serializeDataset(ds: StoredDataset) {
  return {
    rid: ds.rid,
    name: ds.name,
    description: ds.description,
    parentFolderRid: ds.parentFolderRid,
    createdAt: ds.createdAt,
    updatedAt: ds.updatedAt,
  };
}

export async function datasetRoutes(
  app: FastifyInstance,
  opts: { datasetStore: DatasetReadWriteStore },
): Promise<void> {
  const { datasetStore } = opts;

  // -----------------------------------------------------------------------
  // Dataset CRUD
  // -----------------------------------------------------------------------

  // List datasets (paginated)
  app.get<{
    Querystring: { pageSize?: string; pageToken?: string };
  }>("/datasets", {
    preHandler: requireCaller,
  }, async (request) => {
    const datasets = await datasetStore.listDatasets();
    const visible = await filterDiscoverable(request, datasets, (d) => d.rid);
    const all = visible.map(serializeDataset);
    return paginateArray(all, request.query);
  });

  // Create dataset
  app.post<{
    Body: { name: string; description?: string; parentFolderRid?: string };
  }>("/datasets", {
    preHandler: requirePermission("datasets:write"),
  }, async (request, reply) => {
    const dataset = await datasetStore.createDataset(request.body);
    await grantCreatorOwner(request, dataset.rid);
    reply.status(201);
    return serializeDataset(dataset);
  });

  // Get dataset by RID
  app.get<{
    Params: { datasetRid: string };
  }>("/datasets/:datasetRid", {
    preHandler: requirePermission("datasets:read"),
  }, async (request) => {
    const dataset = await datasetStore.getDataset(request.params.datasetRid);
    return serializeDataset(dataset);
  });

  // Delete dataset
  app.delete<{
    Params: { datasetRid: string };
  }>("/datasets/:datasetRid", {
    preHandler: requirePermission("datasets:delete"),
  }, async (request, reply) => {
    await datasetStore.deleteDataset(request.params.datasetRid);
    reply.status(204);
    return;
  });

  // -----------------------------------------------------------------------
  // Branches
  // -----------------------------------------------------------------------

  // List branches
  app.get<{
    Params: { datasetRid: string };
    Querystring: { pageSize?: string; pageToken?: string };
  }>("/datasets/:datasetRid/branches", {
    preHandler: requirePermission("datasets:read"),
  }, async (request) => {
    const branches = await datasetStore.listBranches(request.params.datasetRid);
    return paginateArray(branches, request.query);
  });

  // Create branch
  app.post<{
    Params: { datasetRid: string };
    Body: { name: string };
  }>("/datasets/:datasetRid/branches", {
    preHandler: requirePermission("datasets:write"),
  }, async (request, reply) => {
    const branch = await datasetStore.createBranch(
      request.params.datasetRid,
      request.body,
    );
    reply.status(201);
    return branch;
  });

  // Get branch by name
  app.get<{
    Params: { datasetRid: string; branchName: string };
  }>("/datasets/:datasetRid/branches/:branchName", {
    preHandler: requirePermission("datasets:read"),
  }, async (request) => {
    return await datasetStore.getBranch(
      request.params.datasetRid,
      request.params.branchName,
    );
  });

  // Delete branch
  app.delete<{
    Params: { datasetRid: string; branchName: string };
  }>("/datasets/:datasetRid/branches/:branchName", {
    preHandler: requirePermission("datasets:delete"),
  }, async (request, reply) => {
    await datasetStore.deleteBranch(
      request.params.datasetRid,
      request.params.branchName,
    );
    reply.status(204);
    return;
  });

  // -----------------------------------------------------------------------
  // Transactions
  // -----------------------------------------------------------------------

  // Open transaction
  app.post<{
    Params: { datasetRid: string };
    Querystring: { branchName?: string };
    Body: {
      branchRid?: string;
      type?: "UPDATE" | "APPEND" | "SNAPSHOT";
      transactionType?: "UPDATE" | "APPEND" | "SNAPSHOT";
    };
  }>("/datasets/:datasetRid/transactions", {
    preHandler: requirePermission("datasets:write"),
  }, async (request, reply) => {
    const { datasetRid } = request.params;
    let { branchRid, type } = request.body;

    // SDK compat: accept transactionType as alias for type
    if (!type && request.body.transactionType) {
      type = request.body.transactionType;
    }

    // SDK compat: resolve branchName query param to branchRid
    if (!branchRid && request.query.branchName) {
      const branch = await datasetStore.getBranch(datasetRid, request.query.branchName);
      branchRid = branch.rid;
    }

    const transaction = await datasetStore.openTransaction(datasetRid, {
      branchRid: branchRid!,
      type: type!,
    });
    reply.status(201);
    return transaction;
  });

  // Commit transaction
  app.post<{
    Params: { datasetRid: string; transactionRid: string };
  }>(
    "/datasets/:datasetRid/transactions/:transactionRid/commit",
    {
      preHandler: requirePermission("datasets:write"),
    },
    async (request) => {
      return await datasetStore.commitTransaction(
        request.params.datasetRid,
        request.params.transactionRid,
      );
    },
  );

  // Abort transaction
  app.post<{
    Params: { datasetRid: string; transactionRid: string };
  }>(
    "/datasets/:datasetRid/transactions/:transactionRid/abort",
    {
      preHandler: requirePermission("datasets:write"),
    },
    async (request) => {
      return await datasetStore.abortTransaction(
        request.params.datasetRid,
        request.params.transactionRid,
      );
    },
  );
}
