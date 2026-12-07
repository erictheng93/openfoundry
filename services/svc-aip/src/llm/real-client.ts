import type {
  ChatMessage,
  ChatOptions,
  ChatResponse,
  LlmClient,
} from "./llm-client.js";

// ---------------------------------------------------------------------------
// Dynamic ontology schema — fetched from the OpenFoundry API at startup
// ---------------------------------------------------------------------------

let cached: { ontologyRid?: string; schema: string; fetchedAt: number } | undefined;
const SCHEMA_TTL_MS = 5 * 60 * 1000; // Refresh every 5 minutes
type MetadataList<T> = T[] | { items: T[] };

function metadataItems<T>(list?: MetadataList<T>): T[] {
  return Array.isArray(list) ? list : list?.items ?? [];
}

/**
 * Fetch all ontologies and their object types from the ontology service,
 * then format as a readable schema for LLM context injection.
 */
async function fetchOntologySchema(ontologyRid?: string): Promise<string> {
  const now = Date.now();
  const previous = cached?.ontologyRid === ontologyRid ? cached : undefined;
  if (previous && now - previous.fetchedAt < SCHEMA_TTL_MS) {
    return previous.schema;
  }

  const ontologyUrl = process.env.ONTOLOGY_SERVICE_URL ?? "http://localhost:8081";

  try {
    const ontRes = await fetch(`${ontologyUrl}/api/v2/ontologies`);
    if (!ontRes.ok) throw new Error(`HTTP ${ontRes.status}`);
    const ontData = (await ontRes.json()) as { data: Array<{ rid: string; apiName: string; displayName?: string }> };

    const sections: string[] = [];

    const ontologies = ontologyRid
      ? ontData.data.filter((ontology) => ontology.rid === ontologyRid || ontology.apiName === ontologyRid)
      : ontData.data;
    for (const ont of ontologies) {
      const metaRes = await fetch(`${ontologyUrl}/api/v2/ontologies/${encodeURIComponent(ont.rid)}/fullMetadata`);
      if (!metaRes.ok) throw new Error(`HTTP ${metaRes.status}`);
      const meta = (await metaRes.json()) as {
        objectTypes: MetadataList<{
          apiName: string;
          displayName?: string;
          primaryKeyApiName?: string;
          properties: Record<string, { type: string; nullable?: boolean; displayName?: string }>;
        }>;
        linkTypes?: MetadataList<{
          apiName: string;
          objectTypeApiName: string;
          linkedObjectTypeApiName: string;
          cardinality: string;
        }>;
      };

      sections.push(`## Ontology: ${ont.displayName ?? ont.apiName}\n`);

      for (const ot of metadataItems(meta.objectTypes)) {
        sections.push(`### ${ot.displayName ?? ot.apiName}`);
        sections.push(`Primary key: ${ot.primaryKeyApiName ?? "id"}`);
        sections.push("| Property | Type | Nullable |");
        sections.push("|----------|------|----------|");
        for (const [name, def] of Object.entries(ot.properties)) {
          sections.push(`| ${name} | ${def.type} | ${def.nullable ? "yes" : "no"} |`);
        }
        sections.push("");
      }

      const linkTypes = metadataItems(meta.linkTypes);
      if (linkTypes.length > 0) {
        sections.push("### Relationships");
        for (const lt of linkTypes) {
          sections.push(`- ${lt.objectTypeApiName} —[${lt.apiName}]→ ${lt.linkedObjectTypeApiName} (${lt.cardinality})`);
        }
        sections.push("");
      }
    }

    const schema = sections.length > 0 ? sections.join("\n") : "No ontology schema is available.";
    cached = { ontologyRid, schema, fetchedAt: now };
    return schema;
  } catch (err) {
    console.warn("[LLM] Failed to fetch ontology schema, using fallback:", err);
    return previous?.schema ?? "The ontology schema could not be loaded.";
  }
}

// ---------------------------------------------------------------------------
// OntologyAwareLlmClient — wraps a real LLM client with dynamic schema
// ---------------------------------------------------------------------------

/**
 * Wraps a real LLM client (Anthropic, OpenAI, Ollama, GLM) to automatically
 * enrich system prompts with the full ontology schema — fetched dynamically
 * from the running ontology service.
 *
 * Includes the selected ontology's schema for scoped chat requests.
 */
export class OntologyAwareLlmClient implements LlmClient {
  readonly inner: LlmClient;
  private readonly providerName: string;

  constructor(inner: LlmClient, providerName: string) {
    this.inner = inner;
    this.providerName = providerName;
  }

  async chat(
    messages: ChatMessage[],
    options?: ChatOptions,
  ): Promise<ChatResponse> {
    const enriched = await this.enrichMessages(messages, options?.ontologyRid);
    return this.inner.chat(enriched, options);
  }

  async embed(texts: string[]): Promise<number[][]> {
    return this.inner.embed(texts);
  }

  private async enrichMessages(messages: ChatMessage[], ontologyRid?: string): Promise<ChatMessage[]> {
    const systemIdx = messages.findIndex((m) => m.role === "system");

    if (systemIdx >= 0) {
      const existing = messages[systemIdx].content;
      // Skip if already enriched
      if (existing.includes("Ontology:") && existing.includes("Primary key:")) {
        return messages;
      }

      const schema = await fetchOntologySchema(ontologyRid);

      const enrichedMessages = [...messages];
      enrichedMessages[systemIdx] = {
        ...enrichedMessages[systemIdx],
        content:
          existing +
          "\n\n" +
          schema +
          `\n\nYou are powered by ${this.providerName}. Answer in the user's language (Indonesian or English). Use the ontology schema above to provide accurate, data-driven answers.`,
      };
      return enrichedMessages;
    }

    return messages;
  }
}
