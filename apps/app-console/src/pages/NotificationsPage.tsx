import { useCallback, useState } from "react";
import {
  Button,
  Callout,
  Card,
  Elevation,
  Intent,
  NonIdealState,
  Spinner,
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

type Severity = "INFO" | "WARN" | "ERROR" | "CRITICAL";

interface Notification {
  rid: string;
  message: string;
  severity: Severity;
  monitorRid: string;
  monitorName?: string;
  createdAt: string;
  read: boolean;
}

interface NotificationListResponse {
  data: Notification[];
  nextPageToken?: string;
  totalCount: number;
  unreadCount: number;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const SEVERITY_INTENT: Record<Severity, Intent> = {
  INFO: Intent.PRIMARY,
  WARN: Intent.WARNING,
  ERROR: Intent.DANGER,
  CRITICAL: Intent.DANGER,
};

const SEVERITY_OPTIONS: Array<{ value: Severity | "ALL"; label: string }> = [
  { value: "ALL", label: "All Severities" },
  { value: "INFO", label: "Info" },
  { value: "WARN", label: "Warning" },
  { value: "ERROR", label: "Error" },
  { value: "CRITICAL", label: "Critical" },
];

const READ_OPTIONS: Array<{ value: "ALL" | "READ" | "UNREAD"; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "UNREAD", label: "Unread" },
  { value: "READ", label: "Read" },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function NotificationsPage() {
  const [severityFilter, setSeverityFilter] = useState<Severity | "ALL">("ALL");
  const [readFilter, setReadFilter] = useState<"ALL" | "READ" | "UNREAD">("ALL");
  const [pageTokens, setPageTokens] = useState<string[]>([]);
  const [markingAll, setMarkingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const query = new URLSearchParams();
  if (severityFilter !== "ALL") query.set("severity", severityFilter);
  if (readFilter !== "ALL") query.set("read", String(readFilter === "READ"));
  const pageToken = pageTokens.at(-1);
  if (pageToken) query.set("pageToken", pageToken);
  const params = query.toString();
  const { data, loading, error, refetch } = useApi<NotificationListResponse>(
    `/api/v2/notifications${params ? `?${params}` : ""}`,
  );
  const notifications = data?.data ?? [];
  const nextPageToken = data?.nextPageToken;
  const totalCount = data?.totalCount ?? 0;
  const unreadCount = data?.unreadCount ?? 0;

  const refreshAfterMarkingRead = useCallback(() => {
    if (readFilter !== "ALL" && pageTokens.length > 0) {
      setPageTokens([]);
    } else {
      refetch();
    }
  }, [pageTokens.length, readFilter, refetch]);

  const handleMarkRead = useCallback(
    async (rid: string) => {
      setActionError(null);
      try {
        // No Content-Type header: this request carries no body, and declaring
        // one makes the server reject it as an empty JSON payload.
        const res = await fetch(
          `${API_BASE_URL}/api/v2/notifications/${rid}/read`,
          { method: "PUT" },
        );
        if (!res.ok) {
          setActionError(await apiErrorMessage(res));
          return;
        }
        refreshAfterMarkingRead();
      } catch (err) {
        setActionError(err instanceof Error ? err.message : String(err));
      }
    },
    [refreshAfterMarkingRead],
  );

  const handleMarkAllRead = useCallback(async () => {
    setMarkingAll(true);
    setActionError(null);
    try {
      // Bodyless, so no Content-Type header (see handleMarkRead).
      const res = await fetch(`${API_BASE_URL}/api/v2/notifications/read-all`, {
        method: "POST",
      });
      if (!res.ok) {
        setActionError(await apiErrorMessage(res));
        return;
      }
      refreshAfterMarkingRead();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setMarkingAll(false);
    }
  }, [refreshAfterMarkingRead]);

  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          <Button
            icon="tick"
            intent={Intent.PRIMARY}
            text={`Mark All Read${unreadCount > 0 ? ` (${unreadCount})` : ""}`}
            loading={markingAll}
            disabled={loading || !!error || unreadCount === 0}
            onClick={handleMarkAllRead}
          />
        }
      />

      {/* Filters */}
      <div style={{ display: "flex", gap: 12, marginBottom: 16, alignItems: "center" }}>
        <div className="bp5-html-select">
          <select
            aria-label="Severity"
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value as Severity | "ALL");
              setPageTokens([]);
            }}
          >
            {SEVERITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <span className="bp5-icon bp5-icon-double-caret-vertical" />
        </div>

        <div className="bp5-html-select">
          <select
            aria-label="Read status"
            value={readFilter}
            onChange={(e) => {
              setReadFilter(e.target.value as "ALL" | "READ" | "UNREAD");
              setPageTokens([]);
            }}
          >
            {READ_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <span className="bp5-icon bp5-icon-double-caret-vertical" />
        </div>

        {!loading && !error && (
          <span style={{ fontSize: "0.85rem", color: "#8a9ba8" }}>
            {totalCount} notification{totalCount !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {actionError && (
        <Callout
          intent={Intent.DANGER}
          icon="error"
          style={{ marginBottom: 12 }}
        >
          {actionError}
        </Callout>
      )}

      {/* Content */}
      {loading ? (
        <Spinner size={40} />
      ) : error ? (
        <Callout
          intent={Intent.DANGER}
          icon="error"
          title="Could not load notifications"
        >
          {error.message}
        </Callout>
      ) : notifications.length === 0 ? (
        <NonIdealState
          icon="notifications"
          title="No notifications"
          description={
            severityFilter !== "ALL" || readFilter !== "ALL"
              ? "No notifications match the current filters."
              : "You have no notifications yet."
          }
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {notifications.map((notif) => (
            <Card
              key={notif.rid}
              elevation={Elevation.ONE}
              style={{
                padding: "14px 18px",
                opacity: notif.read ? 0.7 : 1,
                borderLeft: `4px solid ${
                  notif.severity === "CRITICAL"
                    ? "#db3737"
                    : notif.severity === "ERROR"
                      ? "#db3737"
                      : notif.severity === "WARN"
                        ? "#d9822b"
                        : "#2b95d6"
                }`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <Tag intent={SEVERITY_INTENT[notif.severity]} large>
                      {notif.severity === "WARN" ? "WARNING" : notif.severity}
                    </Tag>
                    {!notif.read && (
                      <Tag minimal intent={Intent.PRIMARY}>
                        NEW
                      </Tag>
                    )}
                  </div>
                  <p style={{ margin: "0 0 6px", fontWeight: notif.read ? 400 : 600 }}>
                    {notif.message}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      gap: 12,
                      fontSize: "0.82rem",
                      color: "#5c7080",
                    }}
                  >
                    <span>
                      Monitor: <strong>{notif.monitorName ?? notif.monitorRid}</strong>
                    </span>
                    <time dateTime={notif.createdAt}>{new Date(notif.createdAt).toLocaleString()}</time>
                  </div>
                </div>

                {!notif.read && (
                  <Button
                    minimal
                    small
                    icon="tick"
                    text="Mark Read"
                    onClick={() => handleMarkRead(notif.rid)}
                  />
                )}
              </div>
            </Card>
          ))}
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
    </>
  );
}
