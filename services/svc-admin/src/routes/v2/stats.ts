import type { FastifyInstance } from "fastify";
import type { UserStore } from "../../store/user-store.js";
import type { GroupStore } from "../../store/group-store.js";
import type { PgUserStore } from "../../store/pg-user-store.js";
import type { PgGroupStore } from "../../store/pg-group-store.js";
import { requirePermission } from "@openfoundry/permissions";

interface ListPage<T> {
  data: T[];
  nextPageToken?: string;
  totalCount?: number;
}

async function fetchPage<T>(url: URL): Promise<ListPage<T>> {
  const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url.pathname}`);
  const page = (await res.json()) as ListPage<T>;
  if (!Array.isArray(page.data)) throw new Error(`Invalid list from ${url.pathname}`);
  return page;
}

async function fetchList<T>(path: string): Promise<T[]> {
  const url = new URL(path);
  url.searchParams.set("pageSize", "1000");
  const items: T[] = [];
  while (true) {
    const page = await fetchPage<T>(url);
    items.push(...page.data);
    if (!page.nextPageToken) return items;
    url.searchParams.set("pageToken", page.nextPageToken);
  }
}

async function available<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch {
    return null;
  }
}

function countList(path: string): Promise<number | null> {
  return available(async () => (await fetchList(path)).length);
}

function total(counts: Array<number | null>): number | null {
  let result = 0;
  for (const count of counts) {
    if (count === null) return null;
    result += count;
  }
  return result;
}

// Service base URLs
const ONTOLOGY = process.env.ONTOLOGY_SERVICE_URL ?? "http://localhost:8081";
const OBJECTS = process.env.OBJECTS_SERVICE_URL ?? "http://localhost:8082";
const DATASETS = process.env.DATASETS_SERVICE_URL ?? "http://localhost:8085";
const FUNCTIONS = process.env.FUNCTIONS_SERVICE_URL ?? "http://localhost:8088";

async function loadOntologyCounts() {
  const ontologies = await available(() =>
    fetchList<{ rid: string }>(`${ONTOLOGY}/api/v2/ontologies`),
  );
  if (!ontologies) {
    return { ontologies: null, objectTypes: null, objects: null, actions: null };
  }

  const ontologyCounts = await Promise.all(ontologies.map(async ({ rid }) => {
    const path = `/api/v2/ontologies/${encodeURIComponent(rid)}`;
    const [types, actions] = await Promise.all([
      available(() => fetchList<{ apiName: string }>(`${ONTOLOGY}${path}/objectTypes`)),
      countList(`${ONTOLOGY}${path}/actionTypes`),
    ]);
    let objectCount = 0;
    for (const type of types ?? []) {
      const page = await available(() => fetchPage(new URL(
        `${OBJECTS}${path}/objects/${encodeURIComponent(type.apiName)}?pageSize=1`,
      )));
      if (typeof page?.totalCount !== "number") {
        return { objectTypes: types?.length ?? null, objects: null, actions };
      }
      objectCount += page.totalCount;
    }
    return {
      objectTypes: types?.length ?? null,
      objects: types ? objectCount : null,
      actions,
    };
  }));

  return {
    ontologies: ontologies.length,
    objectTypes: total(ontologyCounts.map((count) => count.objectTypes)),
    objects: total(ontologyCounts.map((count) => count.objects)),
    actions: total(ontologyCounts.map((count) => count.actions)),
  };
}

/**
 * GET /admin/stats — live counts from sibling services.
 */
export async function statsRoutes(
  app: FastifyInstance,
  opts: { userStore: UserStore | PgUserStore; groupStore: GroupStore | PgGroupStore },
): Promise<void> {
  const { userStore, groupStore } = opts;

  app.get("/admin/stats", {
    preHandler: requirePermission("admin:manage"),
  }, async (_request) => {
    const users = await userStore.listUsers();
    const groups = await groupStore.listGroups();

    const [ontologyCounts, datasets, functions] = await Promise.all([
      loadOntologyCounts(),
      countList(`${DATASETS}/api/v2/datasets`),
      countList(`${FUNCTIONS}/api/v2/functions`),
    ]);

    // Recent activity
    const recentActivity: Array<{
      timestamp: string;
      user: string;
      action: string;
      resourceType: string;
      resourceRid: string;
    }> = [];

    for (const u of users) {
      recentActivity.push({
        timestamp: u.createdAt,
        user: "system",
        action: "CREATE",
        resourceType: "User",
        resourceRid: u.rid,
      });
    }
    for (const g of groups) {
      recentActivity.push({
        timestamp: g.createdAt,
        user: "system",
        action: "CREATE",
        resourceType: "Group",
        resourceRid: g.rid,
      });
    }

    recentActivity.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    return {
      counts: {
        ...ontologyCounts,
        users: users.length,
        groups: groups.length,
        datasets,
        functions,
      },
      recentActivity: recentActivity.slice(0, 10),
    };
  });
}
