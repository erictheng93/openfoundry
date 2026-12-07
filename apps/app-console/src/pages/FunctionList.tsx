import { useCallback, useState } from "react";
import {
  Button,
  Card,
  Callout,
  Dialog,
  DialogBody,
  DialogFooter,
  Elevation,
  FormGroup,
  InputGroup,
  Intent,
  NonIdealState,
  Spinner,
  Tag,
  TextArea,
} from "@blueprintjs/core";
import PageHeader from "../components/PageHeader";
import { useApi } from "../hooks/useApi";
import { API_BASE_URL } from "../config";
import { apiErrorMessage } from "../lib/apiError";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface FunctionDef {
  rid: string;
  apiName: string;
  displayName?: string;
  description?: string;
  runtime?: string;
  code?: string;
  status?: string;
  parameters?: Array<{ name: string; type: string }>;
}

interface FunctionListResponse {
  data: FunctionDef[];
}

const DEMO_INPUT_TYPES = new Map([
  ["getActiveCustomerCount", "Customer"],
  ["getLowStockProducts", "TreatmentProduct"],
  ["calculateTechnicianUtilization", "Technician"],
]);

async function listAll<T>(path: string): Promise<T[]> {
  const rows: T[] = [];
  const query = new URLSearchParams({ pageSize: "500" });
  const visitedTokens = new Set<string>();
  while (true) {
    const response = await fetch(`${API_BASE_URL}${path}?${query}`);
    if (!response.ok) throw new Error(await apiErrorMessage(response));
    const { data, nextPageToken } = await response.json() as { data: T[]; nextPageToken?: string };
    rows.push(...data);
    if (!nextPageToken) return rows;
    if (visitedTokens.has(nextPageToken)) throw new Error("The API returned a repeated page token.");
    visitedTokens.add(nextPageToken);
    query.set("pageToken", nextPageToken);
  }
}

async function loadDemoObjects(objectType: string): Promise<unknown[]> {
  const ontologies = await listAll<{ apiName: string; rid: string }>("/api/v2/ontologies");
  const ontology = ontologies.find(({ apiName }) => apiName === "pest-control");
  if (!ontology) {
    throw new Error("The Pest Control ontology is unavailable. Supply an objects array in Arguments to run this function.");
  }
  return listAll(`/api/v2/ontologies/${encodeURIComponent(ontology.rid)}/objects/${encodeURIComponent(objectType)}`);
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function FunctionList() {
  const { data, loading, error } = useApi<FunctionListResponse>("/api/v2/functions");
  const [filter, setFilter] = useState("");
  const [selectedFunction, setSelectedFunction] = useState<FunctionDef | null>(null);
  const [argumentsJson, setArgumentsJson] = useState("{}");
  const [executeResult, setExecuteResult] = useState<string | null>(null);
  const [executing, setExecuting] = useState(false);
  const [executeError, setExecuteError] = useState<string | null>(null);
  const demoObjectType = selectedFunction && DEMO_INPUT_TYPES.get(selectedFunction.apiName);

  const functions = (data?.data ?? []).filter((f) => {
    if (!filter) return true;
    const text = `${f.apiName} ${f.displayName ?? ""} ${f.description ?? ""}`.toLowerCase();
    return text.includes(filter.toLowerCase());
  });

  const handleExecute = useCallback(async () => {
    if (!selectedFunction) return;
    setExecuting(true);
    setExecuteResult(null);
    setExecuteError(null);
    try {
      const parsed: unknown = JSON.parse(argumentsJson);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        throw new Error("Arguments must be a JSON object.");
      }
      const args = parsed as Record<string, unknown>;
      if (demoObjectType && !("objects" in args)) {
        args.objects = await loadDemoObjects(demoObjectType);
      }
      const res = await fetch(`${API_BASE_URL}/api/v2/functions/${encodeURIComponent(selectedFunction.rid)}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ args }),
      });
      if (!res.ok) {
        throw new Error(await apiErrorMessage(res));
      }
      const result = await res.json();
      setExecuteResult(JSON.stringify(result, null, 2));
    } catch (err) {
      setExecuteError(err instanceof Error ? err.message : String(err));
    } finally {
      setExecuting(false);
    }
  }, [argumentsJson, demoObjectType, selectedFunction]);

  const closeDialog = () => {
    if (executing) return;
    setSelectedFunction(null);
    setArgumentsJson("{}");
    setExecuteResult(null);
    setExecuteError(null);
  };

  return (
    <>
      <PageHeader title="Functions" />

      {/* Toolbar */}
      <div className="toolbar">
        <InputGroup
          leftIcon="search"
          placeholder="Filter functions..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{ width: 300 }}
        />
      </div>

      {/* Content */}
      {loading ? (
        <Spinner size={40} />
      ) : error ? (
        <Callout intent={Intent.DANGER} title="Could not load functions">{error.message}</Callout>
      ) : functions.length === 0 ? (
        <NonIdealState
          icon="function"
          title="No functions found"
          description={filter ? "No function matches this filter." : "Register functions via the API to see them here."}
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {functions.map((fn) => (
            <Card key={fn.rid} elevation={Elevation.ONE} style={{ padding: "16px 20px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 8,
                }}
              >
                <div>
                  <strong style={{ fontSize: "1rem" }}>
                    {fn.displayName || fn.apiName}
                  </strong>
                  <span style={{ marginLeft: 8, color: "#5c7080", fontSize: "0.85rem" }}>
                    {fn.apiName}
                  </span>
                  {fn.runtime && (
                    <Tag minimal style={{ marginLeft: 8 }}>
                      {fn.runtime}
                    </Tag>
                  )}
                  {fn.status && (
                    <Tag
                      minimal
                      style={{ marginLeft: 4 }}
                      intent={fn.status === "ACTIVE" ? Intent.SUCCESS : Intent.WARNING}
                    >
                      {fn.status}
                    </Tag>
                  )}
                </div>
                <Button
                  small
                  icon="play"
                  intent={Intent.PRIMARY}
                  text="Execute"
                  disabled={fn.status === "DISABLED"}
                  onClick={() => setSelectedFunction(fn)}
                />
              </div>

              {fn.description && (
                <p style={{ margin: "0 0 8px", color: "#5c7080", fontSize: "0.85rem" }}>
                  {fn.description}
                </p>
              )}

              {fn.code && (
                <pre
                  style={{
                    background: "#1c2127",
                    color: "#a7b6c2",
                    padding: 12,
                    borderRadius: 4,
                    fontSize: "0.82rem",
                    overflow: "auto",
                    maxHeight: 200,
                    margin: 0,
                  }}
                >
                  <code>{fn.code}</code>
                </pre>
              )}

              <div style={{ marginTop: 4, color: "#5c7080", fontSize: "0.8rem" }}>
                <code>{fn.rid}</code>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Execute Dialog */}
      <Dialog
        isOpen={!!selectedFunction}
        onClose={closeDialog}
        title="Execute Function"
        style={{ width: 600 }}
      >
        <DialogBody>
          <p>
            Execute function <code>{selectedFunction?.apiName}</code>
          </p>
          {demoObjectType && (
            <p>Uses {demoObjectType} records from the Pest Control ontology when Arguments omits <code>objects</code>.</p>
          )}
          <FormGroup label="Arguments (JSON)" labelFor="function-arguments">
            {selectedFunction?.parameters && selectedFunction.parameters.length > 0 && (
              <p>{selectedFunction.parameters.map(({ name, type }) => `${name} (${type})`).join(", ")}</p>
            )}
            <TextArea
              id="function-arguments"
              fill
              value={argumentsJson}
              onChange={(e) => setArgumentsJson(e.target.value)}
              disabled={executing}
            />
          </FormGroup>

          {executeError && (
            <Callout intent={Intent.DANGER} title="Execution Failed" style={{ marginBottom: 12 }}>
              {executeError}
            </Callout>
          )}

          {executeResult && (
            <pre
              style={{
                background: "#1c2127",
                color: "#a7b6c2",
                padding: 12,
                borderRadius: 4,
                fontSize: "0.82rem",
                overflow: "auto",
                maxHeight: 300,
              }}
            >
              {executeResult}
            </pre>
          )}
        </DialogBody>
        <DialogFooter
          actions={
            <>
              <Button
                text="Close"
                disabled={executing}
                onClick={closeDialog}
              />
              <Button
                intent={Intent.PRIMARY}
                text="Run"
                icon="play"
                loading={executing}
                onClick={handleExecute}
              />
            </>
          }
        />
      </Dialog>
    </>
  );
}
