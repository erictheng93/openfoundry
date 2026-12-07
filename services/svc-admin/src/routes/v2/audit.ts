import type { FastifyInstance } from "fastify";
import {
  type PageCursor,
  type PageToken,
  createPageResponse,
  decodePageToken,
  normalizePageRequest,
} from "@openfoundry/pagination";
import { invalidArgument } from "@openfoundry/errors";
import { requirePermission } from "@openfoundry/permissions";
import type { AuditStore } from "../../store/audit-store.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const AUDIT_DATE = /^(\d{4}-\d{2}-\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?(?:Z|[+-](?:0\d|1[0-5]):[0-5]\d))?$/;

function parseBound(value: string | undefined, name: "dateFrom" | "dateTo"): number | undefined {
  if (value === undefined) return;
  const day = AUDIT_DATE.exec(value)?.[1];
  const timestamp = Date.parse(value);
  if (!day || day.startsWith("0000") || !Number.isFinite(timestamp) ||
      new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day) {
    throw invalidArgument(name, "must be a valid YYYY-MM-DD date or an ISO-8601 timestamp with a time zone");
  }
  return timestamp;
}

export async function auditRoutes(
  app: FastifyInstance,
  opts: { auditStore: AuditStore },
): Promise<void> {
  const { auditStore } = opts;

  // Read the audit trail (paginated, newest first).
  //
  // The Foundry API has no counterpart: its `/api/v2/audit/...` resource
  // serves audit *log files* for an enrollment, not a queryable event list.
  // This endpoint is OpenFoundry's own read view over the `audit_log` table.
  app.get<{
    Querystring: {
      action?: string;
      user?: string;
      dateFrom?: string;
      dateTo?: string;
      pageSize?: number;
      pageToken?: string;
    };
  }>("/admin/audit", {
    preHandler: requirePermission("admin:manage"),
    schema: {
      querystring: {
        type: "object",
        properties: {
          action: { type: "string" },
          user: { type: "string" },
          dateFrom: { type: "string" },
          dateTo: { type: "string" },
          pageSize: { type: "integer", minimum: 1 },
          pageToken: { type: "string" },
        },
      },
    },
  }, async (request) => {
    const { action, user, dateFrom, dateTo, pageSize, pageToken } = request.query;

    const start = parseBound(dateFrom, "dateFrom");
    const end = parseBound(dateTo, "dateTo");
    if (start !== undefined && end !== undefined) {
      const endOfDay = dateTo?.length === 10;
      if (endOfDay ? start >= end + DAY_MS : start > end) {
        throw invalidArgument("dateTo", "must be on or after dateFrom");
      }
    }

    const req = normalizePageRequest({
      pageSize,
      pageToken: pageToken as PageToken | undefined,
    });
    let cursor: PageCursor = { offset: 0 };
    if (req.pageToken) {
      try {
        cursor = decodePageToken(req.pageToken);
      } catch (err) {
        throw invalidArgument(
          "pageToken",
          err instanceof Error ? err.message : "is not a valid page token",
        );
      }
    }

    // Ask for one extra row so `createPageResponse` can detect a next page.
    const entries = await auditStore.listEntries({
      action,
      user,
      dateFrom,
      dateTo,
      offset: cursor.offset,
      limit: req.pageSize + 1,
    });

    return {
      ...createPageResponse(entries, cursor, req.pageSize),
      available: auditStore.available,
    };
  });
}
