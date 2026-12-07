import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Button,
  Callout,
  Card,
  Collapse,
  Elevation,
  HTMLTable,
  InputGroup,
  NonIdealState,
  NumericInput,
  Spinner,
  Tag,
  Intent,
} from "@blueprintjs/core";
import PageHeader from "../components/PageHeader";
import { useApi } from "../hooks/useApi";
import { API_BASE_URL } from "../config";
import { describeApiError } from "../lib/apiError";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface ActionParameterDef {
  type: string;
  required?: boolean;
  description?: string;
}

interface ActionType {
  apiName: string;
  displayName?: string;
  description?: string;
  status?: string;
  parameters?: Record<string, ActionParameterDef>;
}

interface ActionTypeListResponse {
  data: ActionType[];
}

interface OntologyListItem {
  apiName: string;
  displayName: string;
  rid: string;
}

interface OntologyListResponse {
  data: OntologyListItem[];
}

/* ------------------------------------------------------------------ */
/*  Execution form (per-action)                                        */
/* ------------------------------------------------------------------ */

interface ExecutionFormProps {
  action: ActionType;
  effectiveRid: string;
}

function ExecutionForm({ action, effectiveRid }: ExecutionFormProps) {
  const paramEntries = Object.entries(action.parameters ?? {});

  const [formValues, setFormValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(paramEntries.map(([key]) => [key, ""])),
  );
  const [executing, setExecuting] = useState(false);
  const [result, setResult] = useState<{ ok: true; data: unknown } | { ok: false; message: string } | null>(null);

  const handleChange = (key: string, value: string) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleRun = async () => {
    setExecuting(true);
    setResult(null);
    try {
      // Coerce integer-typed params to numbers
      const coerced: Record<string, unknown> = {};
      for (const [key, rawValue] of Object.entries(formValues)) {
        const def = action.parameters?.[key];
        const typeStr = (def?.type ?? "").toLowerCase();
        if (typeStr === "integer" || typeStr === "long" || typeStr === "double" || typeStr === "float") {
          const num = Number(rawValue);
          coerced[key] = rawValue === "" ? undefined : num;
        } else {
          coerced[key] = rawValue === "" ? undefined : rawValue;
        }
      }

      const response = await fetch(
        `${API_BASE_URL}/api/v2/ontologies/${encodeURIComponent(effectiveRid)}/actions/${encodeURIComponent(action.apiName)}/apply`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ parameters: coerced }),
        },
      );

      if (response.ok) {
        const data = await response.json().catch(() => null);
        setResult({ ok: true, data });
      } else {
        const body = await response.json().catch(() => null) as {
          parameters?: { validationErrors?: Array<{ message?: string }> };
        } | null;
        const errors = body?.parameters?.validationErrors;
        const messages = Array.isArray(errors)
          ? errors.map((error) => error?.message).filter(Boolean)
          : [];
        setResult({
          ok: false,
          message: messages.length ? messages.join("\n") : describeApiError(response.status, body),
        });
      }
    } catch (err) {
      setResult({ ok: false, message: err instanceof Error ? err.message : String(err) });
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div style={{ marginTop: 16, borderTop: "1px solid rgba(16,22,26,.15)", paddingTop: 12 }}>
      <strong style={{ fontSize: "0.9rem" }}>Execute Action</strong>

      {paramEntries.length === 0 ? (
        <p style={{ color: "#5c7080", margin: "8px 0" }}>This action takes no parameters.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          {paramEntries.map(([key, def]) => {
            const typeStr = (def.type ?? "").toLowerCase();
            const isNumeric =
              typeStr === "integer" ||
              typeStr === "long" ||
              typeStr === "double" ||
              typeStr === "float";

            return (
              <div key={key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 180, flexShrink: 0 }}>
                  <code style={{ fontSize: "0.85rem" }}>{key}</code>
                  {def.required && (
                    <Tag intent={Intent.PRIMARY} minimal style={{ marginLeft: 4 }}>
                      required
                    </Tag>
                  )}
                  <div style={{ color: "#5c7080", fontSize: "0.75rem" }}>{def.type}</div>
                </div>
                <div style={{ flex: 1 }}>
                  {isNumeric ? (
                    <NumericInput
                      aria-label={key}
                      fill
                      placeholder={def.description ?? key}
                      value={formValues[key] ?? ""}
                      onValueChange={(_num, strVal) => handleChange(key, strVal)}
                      disabled={executing}
                    />
                  ) : (
                    <InputGroup
                      aria-label={key}
                      fill
                      placeholder={def.description ?? key}
                      value={formValues[key] ?? ""}
                      onChange={(e) => handleChange(key, e.target.value)}
                      disabled={executing}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ marginTop: 10 }}>
        <Button
          intent={Intent.PRIMARY}
          icon="play"
          text={executing ? "Running…" : "Run Action"}
          loading={executing}
          disabled={executing}
          onClick={handleRun}
          small
        />
      </div>

      {result !== null && (
        <div style={{ marginTop: 10 }}>
          {result.ok ? (
            <Callout intent={Intent.SUCCESS} title="Action executed successfully" icon="tick-circle">
              <pre
                style={{
                  margin: "6px 0 0",
                  fontSize: "0.8rem",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-all",
                }}
              >
                {JSON.stringify(result.data, null, 2)}
              </pre>
            </Callout>
          ) : (
            <Callout intent={Intent.DANGER} title="Execution failed" icon="error">
              <pre
                style={{
                  margin: "6px 0 0",
                  fontSize: "0.8rem",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-all",
                }}
              >
                {result.message}
              </pre>
            </Callout>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function ActionExplorer() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState("");

  // Fetch ontology list to let user pick one
  const { data: ontologyList, loading: ontologiesLoading, error: ontologiesError } =
    useApi<OntologyListResponse>("/api/v2/ontologies");

  const ontologies = ontologyList?.data ?? [];

  const requestedRid = searchParams.get("ontology");
  const effectiveRid =
    ontologies.find((ontology) => ontology.rid === requestedRid)?.rid ?? ontologies[0]?.rid ?? "";
  const expandedAction = !requestedRid || requestedRid === effectiveRid
    ? searchParams.get("action")
    : null;

  const toggleExpand = (apiName: string) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("ontology", effectiveRid);
    if (expandedAction === apiName) nextParams.delete("action");
    else nextParams.set("action", apiName);
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <>
      <PageHeader title="Action Explorer" subtitle="Execute business actions on your ontology data" />

      {/* Toolbar */}
      <div className="toolbar">
        <div className="bp5-html-select">
          <select
            aria-label="Ontology"
            value={effectiveRid}
            onChange={(e) => {
              const nextParams = new URLSearchParams(searchParams);
              nextParams.set("ontology", e.target.value);
              nextParams.delete("action");
              setSearchParams(nextParams, { replace: true });
            }}
          >
            {ontologies.map((o) => (
              <option key={o.rid} value={o.rid}>
                {o.displayName || o.apiName}
              </option>
            ))}
            {ontologies.length === 0 && <option value="">No ontologies</option>}
          </select>
          <span className="bp5-icon bp5-icon-double-caret-vertical" />
        </div>
        <InputGroup
          leftIcon="search"
          placeholder="Filter actions..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{ width: 300 }}
        />
      </div>

      {/* Content */}
      {ontologiesLoading ? (
        <Spinner size={40} />
      ) : ontologiesError ? (
        <Callout intent={Intent.DANGER} title="Could not load ontologies">{ontologiesError.message}</Callout>
      ) : effectiveRid ? (
        <OntologyActions
          key={effectiveRid}
          effectiveRid={effectiveRid}
          expandedAction={expandedAction}
          toggleExpand={toggleExpand}
          filter={filter}
        />
      ) : (
        <NonIdealState icon="play" title="No ontologies found" description="Create an ontology to register actions." />
      )}
    </>
  );
}

function OntologyActions({ effectiveRid, expandedAction, toggleExpand, filter }: {
  effectiveRid: string;
  expandedAction: string | null;
  toggleExpand: (apiName: string) => void;
  filter: string;
}) {
  const { data, loading, error } = useApi<ActionTypeListResponse>(
    `/api/v2/ontologies/${encodeURIComponent(effectiveRid)}/actionTypes`,
  );
  if (loading) return <Spinner size={40} />;
  if (error) return <Callout intent={Intent.DANGER} title="Could not load actions">{error.message}</Callout>;

  const actionTypes = (data?.data ?? []).filter((action) =>
    `${action.apiName} ${action.displayName ?? ""} ${action.description ?? ""}`
      .toLowerCase().includes(filter.toLowerCase()),
  );
  if (actionTypes.length === 0) {
    return (
      <NonIdealState
        icon="play"
        title="No actions found"
        description={data?.data.length ? "No action matches this filter." : "This ontology has no registered action types."}
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {actionTypes.map((action) => {
        const paramEntries = Object.entries(action.parameters ?? {});
        const isExpanded = expandedAction === action.apiName;

        return (
          <Card
            key={action.apiName}
            elevation={Elevation.ONE}
            style={{ padding: "12px 16px" }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                cursor: "pointer",
              }}
              onClick={() => toggleExpand(action.apiName)}
            >
              <div>
                <strong style={{ fontSize: "1rem" }}>
                  {action.displayName || action.apiName}
                </strong>
                <span
                  style={{
                    marginLeft: 8,
                    color: "#5c7080",
                    fontSize: "0.85rem",
                  }}
                >
                  {action.apiName}
                </span>
                {action.status && (
                  <Tag
                    minimal
                    style={{ marginLeft: 8 }}
                    intent={
                      action.status === "ACTIVE"
                        ? Intent.SUCCESS
                        : Intent.WARNING
                    }
                  >
                    {action.status}
                  </Tag>
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Tag minimal round>
                  {paramEntries.length} param
                  {paramEntries.length !== 1 ? "s" : ""}
                </Tag>
                <Button
                  aria-label={isExpanded ? `Collapse ${action.apiName}` : `Expand ${action.apiName}`}
                  minimal
                  small
                  icon={isExpanded ? "chevron-up" : "chevron-down"}
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                    toggleExpand(action.apiName);
                  }}
                />
              </div>
            </div>

            {action.description && (
              <p
                style={{
                  margin: "4px 0 0",
                  color: "#5c7080",
                  fontSize: "0.85rem",
                }}
              >
                {action.description}
              </p>
            )}

            <Collapse isOpen={isExpanded} keepChildrenMounted>
              <div style={{ marginTop: 12 }}>
                {/* Parameters table */}
                {paramEntries.length === 0 ? (
                  <p style={{ color: "#5c7080" }}>No parameters defined.</p>
                ) : (
                  <HTMLTable bordered compact striped style={{ width: "100%" }}>
                    <thead>
                      <tr>
                        <th>Parameter</th>
                        <th>Type</th>
                        <th>Required</th>
                        <th>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paramEntries.map(([key, def]) => (
                        <tr key={key}>
                          <td>
                            <code>{key}</code>
                          </td>
                          <td>
                            <Tag minimal>{def.type}</Tag>
                          </td>
                          <td>
                            {def.required ? (
                              <Tag intent={Intent.PRIMARY} minimal>
                                Yes
                              </Tag>
                            ) : (
                              "No"
                            )}
                          </td>
                          <td>{def.description ?? "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </HTMLTable>
                )}

                {/* Execution form */}
                <ExecutionForm action={action} effectiveRid={effectiveRid} />
              </div>
            </Collapse>
          </Card>
        );
      })}
    </div>
  );
}
