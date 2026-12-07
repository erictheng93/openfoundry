import { API_BASE_URL } from "../config";
import { apiErrorMessage } from "./apiError";

export interface OntologySummary {
  rid: string;
  apiName?: string;
  displayName?: string;
}

export type ObjectProperties = Record<string, unknown>;

export interface OntologyObject {
  primaryKey: string;
  properties: ObjectProperties;
}

async function readPages<T>(request: (pageToken?: string) => Promise<Response>): Promise<T[]> {
  const items: T[] = [];
  let pageToken: string | undefined;
  do {
    const response = await request(pageToken);
    if (!response.ok) throw new Error(await apiErrorMessage(response));
    const page: { data: T[]; nextPageToken?: string } = await response.json();
    items.push(...page.data);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return items;
}

export function listOntologies(signal?: AbortSignal): Promise<OntologySummary[]> {
  return readPages((pageToken) => {
    const query = new URLSearchParams({ pageSize: "100" });
    if (pageToken) query.set("pageToken", pageToken);
    return fetch(`${API_BASE_URL}/api/v2/ontologies?${query}`, { signal });
  });
}

export function loadOntologyObjects(
  ontologyRid: string,
  objectType: string,
  signal?: AbortSignal,
): Promise<OntologyObject[]> {
  return readPages<OntologyObject>((pageToken) =>
    fetch(`${API_BASE_URL}/api/v2/ontologies/${encodeURIComponent(ontologyRid)}/objectSets/loadObjects`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ objectSet: { type: "base", objectType }, pageSize: 500, pageToken }),
      signal,
    }),
  );
}

export async function loadObjectProperties(
  ontologyRid: string,
  objectType: string,
  signal?: AbortSignal,
): Promise<ObjectProperties[]> {
  const objects = await loadOntologyObjects(ontologyRid, objectType, signal);
  return objects.map((object) => object.properties);
}
