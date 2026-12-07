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
  HTMLTable,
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

interface WebhookDelivery {
  rid: string;
  createdAt: string;
  statusCode?: number;
  status: "PENDING" | "DELIVERED" | "FAILED";
  attempts: number;
}

interface Webhook {
  rid: string;
  name: string;
  url: string;
  events: string[];
  status: "ACTIVE" | "PAUSED" | "FAILED";
  secret?: string;
  createdAt: string;
}

interface ListResponse<T> {
  data: T[];
  nextPageToken?: string;
}

/* ------------------------------------------------------------------ */
/*  Status badge                                                       */
/* ------------------------------------------------------------------ */

function statusIntent(status: string): Intent {
  switch (status) {
    case "ACTIVE":
      return Intent.SUCCESS;
    case "PAUSED":
      return Intent.WARNING;
    case "FAILED":
      return Intent.DANGER;
    default:
      return Intent.NONE;
  }
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

function DeliveryHistory({ webhookRid }: { webhookRid: string }) {
  const [pageTokens, setPageTokens] = useState<string[]>([]);
  const pageToken = pageTokens.at(-1);
  const { data, loading: deliveriesLoading, error: deliveriesError } =
    useApi<ListResponse<WebhookDelivery>>(
      `/api/v2/webhooks/${encodeURIComponent(webhookRid)}/deliveries${pageToken ? `?pageToken=${encodeURIComponent(pageToken)}` : ""}`,
    );
  const deliveries = data?.data ?? [];
  const nextPageToken = data?.nextPageToken;

  return (
    <div style={{ marginTop: 12 }}>
      <h5 style={{ margin: "0 0 8px" }}>Delivery History</h5>
      {deliveriesLoading ? (
        <Spinner size={24} />
      ) : deliveriesError ? (
        <Callout intent="danger" title="Could not load deliveries">{deliveriesError.message}</Callout>
      ) : deliveries.length === 0 ? (
        <p style={{ color: "#5c7080", fontSize: "0.85rem" }}>
          No deliveries recorded yet.
        </p>
      ) : (
        <HTMLTable
          bordered
          compact
          striped
          style={{ width: "100%" }}
        >
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Status</th>
              <th>HTTP Code</th>
              <th>Attempts</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.map((d) => (
              <tr key={d.rid}>
                <td style={{ fontSize: "0.85rem" }}>
                  {new Date(d.createdAt).toLocaleString()}
                </td>
                <td>
                  <Tag
                    minimal
                    intent={
                      d.status === "DELIVERED" ? Intent.SUCCESS : statusIntent(d.status)
                    }
                  >
                    {d.status}
                  </Tag>
                </td>
                <td>{d.statusCode ?? "—"}</td>
                <td>{d.attempts}</td>
              </tr>
            ))}
          </tbody>
        </HTMLTable>
      )}
      {!deliveriesLoading && !deliveriesError && (pageToken || nextPageToken) && (
        <PaginationControls
          hasPrevious={!!pageToken}
          hasNext={!!nextPageToken}
          onPrevious={() => setPageTokens((tokens) => tokens.slice(0, -1))}
          onNext={() => {
            if (nextPageToken) setPageTokens((tokens) => [...tokens, nextPageToken]);
          }}
        />
      )}
    </div>
  );
}

export default function WebhookList() {
  const [pageTokens, setPageTokens] = useState<string[]>([]);
  const pageToken = pageTokens.at(-1);
  const { data, loading, error, refetch } = useApi<ListResponse<Webhook>>(
    `/api/v2/webhooks${pageToken ? `?pageToken=${encodeURIComponent(pageToken)}` : ""}`,
  );
  const [expandedRid, setExpandedRid] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [actionError, setActionError] = useState<{ title: string; detail: string } | null>(null);

  // Create dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newEvents, setNewEvents] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const webhooks = data?.data ?? [];
  const nextPageToken = data?.nextPageToken;

  const handleCreate = useCallback(async () => {
    setCreating(true);
    setCreateError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/v2/webhooks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          url: newUrl.trim(),
          events: newEvents
            .split(",")
            .map((e) => e.trim())
            .filter(Boolean),
        }),
      });
      if (!response.ok) {
        setCreateError(await apiErrorMessage(response));
        return;
      }
      setCreateOpen(false);
      setNewName("");
      setNewUrl("");
      setNewEvents("");
      if (pageToken) setPageTokens([]);
      else refetch();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  }, [newName, newUrl, newEvents, pageToken, refetch]);

  const changeWebhook = async (webhook: Webhook, method: "PUT" | "DELETE") => {
    setActionError(null);
    setChanging(true);
    const removing = method === "DELETE";
    try {
      const response = await fetch(`${API_BASE_URL}/api/v2/webhooks/${encodeURIComponent(webhook.rid)}`,
        removing ? { method } : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: webhook.status === "ACTIVE" ? "PAUSED" : "ACTIVE" }),
        },
      );
      if (!response.ok) throw new Error(await apiErrorMessage(response));
      if (removing && pageToken && webhooks.length === 1) {
        setPageTokens((tokens) => tokens.slice(0, -1));
      } else {
        refetch();
      }
    } catch (cause) {
      setActionError({
        title: removing ? "Could not delete webhook" : "Could not update webhook",
        detail: cause instanceof Error ? cause.message : String(cause),
      });
    } finally {
      setChanging(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Webhooks"
        actions={
          <Button
            icon="add"
            intent={Intent.PRIMARY}
            text="Create Webhook"
            onClick={() => setCreateOpen(true)}
          />
        }
      />

      {/* Content */}
      {actionError && <Callout intent="danger" title={actionError.title}>{actionError.detail}</Callout>}
      {loading ? (
        <Spinner size={40} />
      ) : error ? (
        <Callout intent="danger" title="Could not load webhooks">{error.message}</Callout>
      ) : webhooks.length === 0 ? (
        <NonIdealState
          icon="globe-network"
          title="No webhooks configured"
          description="Create a webhook to receive event notifications."
          action={
            <Button
              icon="add"
              intent={Intent.PRIMARY}
              text="Create Webhook"
              onClick={() => setCreateOpen(true)}
            />
          }
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {webhooks.map((wh) => {
            const isExpanded = expandedRid === wh.rid;

            return (
              <Card
                key={wh.rid}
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
                    <Tag intent={statusIntent(wh.status)} large>
                      {wh.status}
                    </Tag>
                    <div>
                      <strong>{wh.name}</strong>
                      <div style={{ fontSize: "0.82rem", color: "#5c7080" }}>
                        {wh.url}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Switch
                      aria-label={`Enable ${wh.name}`}
                      disabled={changing}
                      checked={wh.status === "ACTIVE"}
                      onChange={() => void changeWebhook(wh, "PUT")}
                      innerLabel="off"
                      innerLabelChecked="on"
                      style={{ marginBottom: 0 }}
                    />
                    <Button
                      minimal
                      small
                      icon={isExpanded ? "chevron-up" : "chevron-down"}
                      aria-label={isExpanded ? "Hide deliveries" : "Show deliveries"}
                      onClick={() =>
                        setExpandedRid(isExpanded ? null : wh.rid)
                      }
                    />
                    <Button
                      minimal
                      small
                      icon="trash"
                      aria-label={`Delete ${wh.name}`}
                      disabled={changing}
                      intent={Intent.DANGER}
                      onClick={() => void changeWebhook(wh, "DELETE")}
                    />
                  </div>
                </div>

                {/* Events */}
                <div style={{ marginTop: 6 }}>
                  {wh.events.map((ev) => (
                    <Tag key={ev} minimal style={{ marginRight: 4, marginBottom: 4 }}>
                      {ev}
                    </Tag>
                  ))}
                </div>

                {/* Delivery History */}
                <Collapse isOpen={isExpanded}>
                  {isExpanded && <DeliveryHistory webhookRid={wh.rid} />}
                </Collapse>

                <div
                  style={{
                    marginTop: 4,
                    fontSize: "0.78rem",
                    color: "#8a9ba8",
                  }}
                >
                  Created {new Date(wh.createdAt).toLocaleDateString()} &middot;{" "}
                  <code>{wh.rid}</code>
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

      {/* Create Webhook Dialog */}
      <Dialog
        isOpen={createOpen}
        onClose={() => { setCreateOpen(false); setCreateError(null); }}
        title="Create Webhook"
      >
        <DialogBody>
          {createError && <Callout intent="danger" title="Could not create webhook">{createError}</Callout>}
          <FormGroup label="Name" labelFor="wh-name">
            <InputGroup
              id="wh-name"
              placeholder="My Webhook"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </FormGroup>
          <FormGroup label="URL" labelFor="wh-url">
            <InputGroup
              id="wh-url"
              type="url"
              placeholder="https://example.com/hook"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
            />
          </FormGroup>
          <FormGroup
            label="Events"
            labelFor="wh-events"
            helperText="Comma-separated event names"
          >
            <InputGroup
              id="wh-events"
              placeholder="object.created, object.updated"
              value={newEvents}
              onChange={(e) => setNewEvents(e.target.value)}
            />
          </FormGroup>
        </DialogBody>
        <DialogFooter
          actions={
            <>
              <Button text="Cancel" onClick={() => { setCreateOpen(false); setCreateError(null); }} />
              <Button
                intent={Intent.PRIMARY}
                text="Create"
                loading={creating}
                disabled={!newName.trim() || !newUrl.trim()}
                onClick={handleCreate}
              />
            </>
          }
        />
      </Dialog>
    </>
  );
}
