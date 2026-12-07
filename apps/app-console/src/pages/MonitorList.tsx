import { useCallback, useState } from "react";
import {
  Button,
  Callout,
  Card,
  Collapse,
  Dialog,
  DialogBody,
  DialogFooter,
  Elevation,
  FormGroup,
  InputGroup,
  Intent,
  NonIdealState,
  Spinner,
  Switch,
  Tag,
} from "@blueprintjs/core";
import PageHeader from "../components/PageHeader";
import PaginationControls from "../components/PaginationControls";
import { useApi } from "../hooks/useApi";
import { apiErrorMessage } from "../lib/apiError";
import { API_BASE_URL } from "../config";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface TriggerConfig {
  type: string;
  config?: { cron?: string };
  schedule?: string;
  event?: string;
  condition?: string;
}

interface Effect {
  type: string;
  target?: string;
  action?: string;
}

interface Monitor {
  rid: string;
  name: string;
  description?: string;
  status: "ACTIVE" | "PAUSED" | "ERROR";
  trigger: TriggerConfig;
  effects: Effect[];
  lastTriggeredAt?: string;
  createdAt: string;
}

interface MonitorListResponse {
  data: Monitor[];
  nextPageToken?: string;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function MonitorList() {
  const [pageTokens, setPageTokens] = useState<string[]>([]);
  const pageToken = pageTokens.at(-1);
  const { data, loading, error, refetch } = useApi<MonitorListResponse>(
    `/api/v2/monitors${pageToken ? `?pageToken=${encodeURIComponent(pageToken)}` : ""}`,
  );
  const [expandedRid, setExpandedRid] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [actionError, setActionError] = useState<{ title: string; detail: string } | null>(null);

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newObjectType, setNewObjectType] = useState("");
  const [newOntologyRid, setNewOntologyRid] = useState("");
  const [newTriggerType, setNewTriggerType] = useState("SCHEDULE");
  const [newSchedule, setNewSchedule] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const monitors = data?.data ?? [];
  const nextPageToken = data?.nextPageToken;

  const handleCreate = useCallback(async () => {
    setCreating(true);
    setCreateError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/v2/monitors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc || undefined,
          objectType: newObjectType.trim(),
          ontologyRid: newOntologyRid.trim() || undefined,
          trigger: {
            type: newTriggerType,
            config: newTriggerType === "SCHEDULE" ? { cron: newSchedule.trim() } : {},
          },
          effects: [],
        }),
      });
      if (!response.ok) {
        setCreateError(await apiErrorMessage(response));
        return;
      }
      setCreateOpen(false);
      setNewName("");
      setNewDesc("");
      setNewObjectType("");
      setNewOntologyRid("");
      setNewSchedule("");
      if (pageToken) setPageTokens([]);
      else refetch();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  }, [newName, newDesc, newObjectType, newOntologyRid, newTriggerType, newSchedule, pageToken, refetch]);

  const changeMonitor = async (monitor: Monitor, method: "PUT" | "DELETE") => {
    setActionError(null);
    setChanging(true);
    const removing = method === "DELETE";
    try {
      const response = await fetch(`${API_BASE_URL}/api/v2/monitors/${encodeURIComponent(monitor.rid)}`,
        removing ? { method } : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: monitor.status === "ACTIVE" ? "PAUSED" : "ACTIVE" }),
        },
      );
      if (!response.ok) throw new Error(await apiErrorMessage(response));
      if (removing && pageToken && monitors.length === 1) {
        setPageTokens((tokens) => tokens.slice(0, -1));
      } else {
        refetch();
      }
    } catch (cause) {
      setActionError({
        title: removing ? "Could not delete monitor" : "Could not update monitor",
        detail: cause instanceof Error ? cause.message : String(cause),
      });
    } finally {
      setChanging(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Monitors"
        actions={
          <Button
            icon="add"
            intent={Intent.PRIMARY}
            text="Create Monitor"
            onClick={() => setCreateOpen(true)}
          />
        }
      />

      {/* Content */}
      {actionError && <Callout intent="danger" title={actionError.title}>{actionError.detail}</Callout>}
      {loading ? (
        <Spinner size={40} />
      ) : error ? (
        <Callout intent="danger" title="Could not load monitors">{error.message}</Callout>
      ) : monitors.length === 0 ? (
        <NonIdealState
          icon="eye-open"
          title="No monitors configured"
          description="Create monitors to automate actions based on triggers."
          action={
            <Button
              icon="add"
              intent={Intent.PRIMARY}
              text="Create Monitor"
              onClick={() => setCreateOpen(true)}
            />
          }
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {monitors.map((mon) => {
            const isExpanded = expandedRid === mon.rid;
            const schedule = mon.trigger.config?.cron ?? mon.trigger.schedule;

            return (
              <Card
                key={mon.rid}
                elevation={Elevation.ONE}
                style={{ padding: "14px 18px" }}
              >
                {/* Header */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Tag
                      intent={mon.status === "ACTIVE" ? Intent.SUCCESS : Intent.WARNING}
                      large
                    >
                      {mon.status}
                    </Tag>
                    <div>
                      <strong>{mon.name}</strong>
                      {mon.description && (
                        <div style={{ fontSize: "0.82rem", color: "#5c7080" }}>
                          {mon.description}
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Switch
                      aria-label={`Enable ${mon.name}`}
                      disabled={changing}
                      checked={mon.status === "ACTIVE"}
                      onChange={() => void changeMonitor(mon, "PUT")}
                      innerLabel="off"
                      innerLabelChecked="on"
                      style={{ marginBottom: 0 }}
                    />
                    <Button
                      minimal
                      small
                      icon={isExpanded ? "chevron-up" : "chevron-down"}
                      aria-label={isExpanded ? `Hide details for ${mon.name}` : `Show details for ${mon.name}`}
                      onClick={() =>
                        setExpandedRid(isExpanded ? null : mon.rid)
                      }
                    />
                    <Button
                      minimal
                      small
                      icon="trash"
                      aria-label={`Delete ${mon.name}`}
                      disabled={changing}
                      intent={Intent.DANGER}
                      onClick={() => void changeMonitor(mon, "DELETE")}
                    />
                  </div>
                </div>

                {/* Trigger summary */}
                <div style={{ marginTop: 6, display: "flex", gap: 6, alignItems: "center" }}>
                  <Tag minimal icon="lightning">
                    {mon.trigger.type}
                  </Tag>
                  {schedule && (
                    <Tag minimal>
                      {schedule}
                    </Tag>
                  )}
                  {mon.trigger.event && (
                    <Tag minimal>
                      {mon.trigger.event}
                    </Tag>
                  )}
                  {mon.effects.length > 0 && (
                    <Tag minimal intent={Intent.PRIMARY}>
                      {mon.effects.length} effect{mon.effects.length !== 1 ? "s" : ""}
                    </Tag>
                  )}
                </div>

                {/* Expanded details */}
                <Collapse isOpen={isExpanded}>
                  <div style={{ marginTop: 12 }}>
                    {/* Trigger Details */}
                    <h5 style={{ margin: "0 0 6px" }}>Trigger Configuration</h5>
                    <pre
                      style={{
                        background: "#f5f8fa",
                        padding: 10,
                        borderRadius: 4,
                        fontSize: "0.82rem",
                        overflow: "auto",
                      }}
                    >
                      {JSON.stringify(mon.trigger, null, 2)}
                    </pre>

                    {/* Effects */}
                    <h5 style={{ margin: "12px 0 6px" }}>Effects</h5>
                    {mon.effects.length === 0 ? (
                      <p style={{ color: "#5c7080", fontSize: "0.85rem" }}>
                        No effects configured.
                      </p>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        {mon.effects.map((eff, idx) => (
                          <Card
                            key={idx}
                            elevation={Elevation.ZERO}
                            style={{ padding: "8px 12px" }}
                          >
                            <Tag minimal>{eff.type}</Tag>
                            {eff.target && (
                              <span style={{ marginLeft: 8, fontSize: "0.85rem" }}>
                                Target: <code>{eff.target}</code>
                              </span>
                            )}
                            {eff.action && (
                              <span style={{ marginLeft: 8, fontSize: "0.85rem" }}>
                                Action: <code>{eff.action}</code>
                              </span>
                            )}
                          </Card>
                        ))}
                      </div>
                    )}

                    {/* Last Run */}
                    {mon.lastTriggeredAt && (
                      <p
                        style={{
                          marginTop: 10,
                          fontSize: "0.82rem",
                          color: "#5c7080",
                        }}
                      >
                        Last run: <time dateTime={mon.lastTriggeredAt}>{new Date(mon.lastTriggeredAt).toLocaleString()}</time>
                      </p>
                    )}
                  </div>
                </Collapse>

                <div
                  style={{
                    marginTop: 4,
                    fontSize: "0.78rem",
                    color: "#8a9ba8",
                  }}
                >
                  Created {new Date(mon.createdAt).toLocaleDateString()} &middot;{" "}
                  <code>{mon.rid}</code>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {!loading && !error && (pageToken || nextPageToken) && (
        <PaginationControls
          hasPrevious={!!pageToken}
          hasNext={!!nextPageToken}
          onPrevious={() => setPageTokens((tokens) => tokens.slice(0, -1))}
          onNext={() => {
            if (nextPageToken) setPageTokens((tokens) => [...tokens, nextPageToken]);
          }}
        />
      )}

      {/* Create Monitor Dialog */}
      <Dialog
        isOpen={createOpen}
        onClose={() => { setCreateOpen(false); setCreateError(null); }}
        title="Create Monitor"
      >
        <DialogBody>
          {createError && <Callout intent="danger" title="Could not create monitor">{createError}</Callout>}
          <FormGroup label="Name" labelFor="mon-name">
            <InputGroup
              id="mon-name"
              placeholder="My Monitor"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </FormGroup>
          <FormGroup label="Description" labelFor="mon-desc">
            <InputGroup
              id="mon-desc"
              placeholder="Optional description"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />
          </FormGroup>
          <FormGroup label="Object Type API Name" labelFor="mon-object-type">
            <InputGroup
              id="mon-object-type"
              placeholder="Customer"
              value={newObjectType}
              onChange={(e) => setNewObjectType(e.target.value)}
            />
          </FormGroup>
          <FormGroup label="Ontology RID (optional)" labelFor="mon-ontology-rid">
            <InputGroup
              id="mon-ontology-rid"
              value={newOntologyRid}
              onChange={(e) => setNewOntologyRid(e.target.value)}
            />
          </FormGroup>
          <FormGroup
            label="Trigger Type"
            labelFor="mon-trigger"
            helperText={newTriggerType !== "SCHEDULE" ? "Use the API to trigger this monitor." : undefined}
          >
            <div className="bp5-html-select">
              <select
                id="mon-trigger"
                value={newTriggerType}
                onChange={(e) => setNewTriggerType(e.target.value)}
              >
                <option value="SCHEDULE">Schedule (Cron)</option>
                <option value="OBJECT_CHANGED">Event</option>
                <option value="PROPERTY_THRESHOLD">Condition</option>
              </select>
              <span className="bp5-icon bp5-icon-double-caret-vertical" />
            </div>
          </FormGroup>
          {newTriggerType === "SCHEDULE" && (
            <FormGroup label="Schedule (Cron Expression)" labelFor="mon-schedule" helperText="Five cron fields in UTC.">
              <InputGroup
                id="mon-schedule"
                placeholder="0 */5 * * *"
                value={newSchedule}
                onChange={(e) => setNewSchedule(e.target.value)}
              />
            </FormGroup>
          )}
        </DialogBody>
        <DialogFooter
          actions={
            <>
              <Button text="Cancel" onClick={() => { setCreateOpen(false); setCreateError(null); }} />
              <Button
                intent={Intent.PRIMARY}
                text="Create"
                loading={creating}
                disabled={
                  !newName.trim() ||
                  !newObjectType.trim() ||
                  (newTriggerType === "SCHEDULE" && !newSchedule.trim())
                }
                onClick={handleCreate}
              />
            </>
          }
        />
      </Dialog>
    </>
  );
}
