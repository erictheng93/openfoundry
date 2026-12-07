import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { proxyRequest } from "../../proxy.js";

/**
 * Ontology v2 API routes.
 *
 * Routes under /api/v2/ontologies are split based on URL pattern:
 * - .../objects/... (including search, aggregate, links) -> svc-objects
 * - .../objectSets/... (including loadObjects)            -> svc-objects
 * - .../actions/.../apply, validate, applyBatch, history   -> svc-actions
 * - .../linkTypes, .../objectTypes, .../queryTypes, etc.  -> svc-ontology
 * - Everything else                                       -> svc-ontology
 */
export async function ontologyRoutes(app: FastifyInstance): Promise<void> {
  // List/get ontologies (no RID)
  app.all("/", async (request, reply) => {
    await proxyRequest(request, reply, app.config.services.ontology);
  });

  // Catch-all: inspect the URL to decide which service to proxy to
  app.all("/*", async (request: FastifyRequest, reply: FastifyReply) => {
    const path = request.url.split("?", 1)[0];

    // /ontologies/{rid}/objects/... -> svc-objects
    //   Covers: GET objects, GET object by PK, POST search, POST aggregate,
    //           GET links (objects/:type/:pk/links/:linkType)
    // /ontologies/{rid}/objectSets/... -> svc-objects
    //   Covers: POST loadObjects
    if (/\/ontologies\/[^/]+\/objects(\/|$)/.test(path) ||
        /\/ontologies\/[^/]+\/objectSets(\/|$)/.test(path)) {
      return proxyRequest(request, reply, app.config.services.objects);
    }

    if (/\/ontologies\/[^/]+\/actions\/[^/]+\/(apply|validate|applyBatch|executions(\/[^/]+)?)$/.test(path)) {
      return proxyRequest(request, reply, app.config.services.actions);
    }

    // Everything else -> svc-ontology
    //   Covers: GET linkTypes, GET objectTypes, GET queryTypes, GET ontology by RID, etc.
    return proxyRequest(request, reply, app.config.services.ontology);
  });
}
