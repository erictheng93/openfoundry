/**
 * useObjectSetQuery — React hook for querying ObjectSets.
 *
 * Wraps the OpenFoundry ObjectSet API (loadObjects + aggregate)
 * with React state management, loading, and error handling.
 */

import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL } from "../config";
import { apiErrorMessage } from "../lib/apiError";

interface ObjectSetFilter {
  type: string;
  property?: string;
  value?: unknown;
  [key: string]: unknown;
}

interface UseObjectSetQueryOptions {
  ontologyRid: string;
  objectType: string;
  filter?: ObjectSetFilter;
  pageSize?: number;
  enabled?: boolean;
}

interface UseObjectSetQueryResult<T> {
  data: T[];
  total: number;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useObjectSetQuery<T = Record<string, unknown>>(
  options: UseObjectSetQueryOptions,
): UseObjectSetQueryResult<T> {
  const { ontologyRid, objectType, filter, pageSize = 200, enabled = true } = options;
  const [data, setData] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!ontologyRid || !objectType || !enabled) return;
    setLoading(true);
    setError(null);

    try {
      const objectSet = filter
        ? { type: "filter", objectSet: { type: "base", objectType }, where: filter }
        : { type: "base", objectType };

      const items: T[] = [];
      let pageToken: string | undefined;
      do {
        const res = await fetch(
          `${API_BASE_URL}/api/v2/ontologies/${encodeURIComponent(ontologyRid)}/objectSets/loadObjects`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ objectSet, pageSize, pageToken }),
          },
        );
        if (!res.ok) throw new Error(await apiErrorMessage(res));
        const result: { data: Array<{ properties: T }>; nextPageToken?: string } = await res.json();
        items.push(...result.data.map((object) => object.properties));
        pageToken = result.nextPageToken;
      } while (pageToken);
      setData(items);
      setTotal(items.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Query failed");
    } finally {
      setLoading(false);
    }
  }, [ontologyRid, objectType, filter, pageSize, enabled]);

  useEffect(() => { void fetchData(); }, [fetchData]);

  return { data, total, loading, error, refetch: fetchData };
}

interface AggregationOptions {
  ontologyRid: string;
  objectType: string;
  aggregation: Array<{ type: string; property?: string }>;
  groupBy?: string;
  filter?: ObjectSetFilter;
  enabled?: boolean;
}

interface AggregationResult {
  data: Array<{ group?: string; value: number }>;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useAggregation(options: AggregationOptions): AggregationResult {
  const { ontologyRid, objectType, aggregation, groupBy, filter, enabled = true } = options;
  const [data, setData] = useState<Array<{ group?: string; value: number }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!ontologyRid || !objectType || !enabled) return;
    setLoading(true);
    setError(null);

    try {
      const objectSet = filter
        ? { type: "filter", objectSet: { type: "base", objectType }, where: filter }
        : { type: "base", objectType };

      const body: Record<string, unknown> = { objectSet, aggregation };
      if (groupBy) body.groupBy = [{ field: groupBy, type: "exact" }];

      const res = await fetch(
        `${API_BASE_URL}/api/v2/ontologies/${ontologyRid}/objectSets/aggregate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );

      if (!res.ok) throw new Error(await apiErrorMessage(res));
      const result = await res.json();
      const items = (result.data ?? []).flatMap((row: Record<string, unknown>) => {
        const metric = aggregation[0]?.type;
        const metrics = row.metrics as Record<string, unknown> | undefined;
        const value = row.value ?? (metric ? metrics?.[metric] : undefined);
        if (typeof value !== "number") return [];
        const group = groupBy
          ? (row.group as Record<string, unknown> | undefined)?.[groupBy]
          : undefined;
        return [{ group: groupBy ? String(group ?? "(empty)") : undefined, value }];
      });
      setData(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Aggregation failed");
    } finally {
      setLoading(false);
    }
  }, [ontologyRid, objectType, aggregation, groupBy, filter, enabled]);

  useEffect(() => { void fetchData(); }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}
