import { useCallback, useState } from "react";
import {
  Button,
  Callout,
  HTMLTable,
  InputGroup,
  Intent,
  NonIdealState,
  Spinner,
  Tag,
} from "@blueprintjs/core";
import PageHeader from "../components/PageHeader";
import PaginationControls from "../components/PaginationControls";
import { useApi } from "../hooks/useApi";
import { describeEmptyAuditLog, intentForAction } from "../lib/auditAction";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface AuditEntry {
  id: string;
  timestamp: string;
  user: string;
  action: string;
  resourceType: string;
  resourceRid: string;
  details?: string;
}

interface AuditLogResponse {
  data: AuditEntry[];
  nextPageToken?: string;
  /** False when the service runs without a database and records nothing. */
  available?: boolean;
}

const auditTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: "UTC",
});

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function AuditLog() {
  const [filterAction, setFilterAction] = useState("");
  const [filterUser, setFilterUser] = useState("");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [pageTokens, setPageTokens] = useState<string[]>([]);

  const currentToken = pageTokens.at(-1);
  const invalidRange = !!filterDateFrom && !!filterDateTo && filterDateFrom > filterDateTo;

  // Build query string
  const params = new URLSearchParams();
  if (filterAction) params.set("action", filterAction);
  if (filterUser.trim()) params.set("user", filterUser.trim());
  if (filterDateFrom) params.set("dateFrom", filterDateFrom);
  if (filterDateTo) params.set("dateTo", filterDateTo);
  if (currentToken) params.set("pageToken", currentToken);
  params.set("pageSize", "25");

  const handlePrevious = useCallback(() => {
    setPageTokens((tokens) => tokens.slice(0, -1));
  }, []);

  const handleClearFilters = useCallback(() => {
    setFilterAction("");
    setFilterUser("");
    setFilterDateFrom("");
    setFilterDateTo("");
    setPageTokens([]);
  }, []);

  return (
    <>
      <PageHeader
        title="Audit Log"
        actions={
          <Button minimal icon="filter-remove" text="Clear Filters" onClick={handleClearFilters} />
        }
      />

      {/* Filters */}
      <div className="toolbar">
        <div className="bp5-html-select">
          <select
            aria-label="Action"
            value={filterAction}
            onChange={(e) => {
              setFilterAction(e.target.value);
              setPageTokens([]);
            }}
          >
            <option value="">All Actions</option>
            <option value="CREATE">CREATE</option>
            <option value="UPDATE">UPDATE</option>
            <option value="DELETE">DELETE</option>
            <option value="EXECUTE">EXECUTE</option>
            <option value="LOGIN">LOGIN</option>
          </select>
          <span className="bp5-icon bp5-icon-double-caret-vertical" />
        </div>

        <InputGroup
          leftIcon="person"
          aria-label="Filter by user"
          placeholder="Filter by user..."
          value={filterUser}
          onChange={(e) => {
            setFilterUser(e.target.value);
            setPageTokens([]);
          }}
          style={{ width: 200 }}
        />

        <span>Date range (UTC)</span>
        <InputGroup
          leftIcon="calendar"
          type="date"
          aria-label="From date (UTC)"
          title="From date (UTC)"
          value={filterDateFrom}
          onChange={(e) => {
            setFilterDateFrom(e.target.value);
            setPageTokens([]);
          }}
          style={{ width: 160 }}
        />

        <InputGroup
          leftIcon="calendar"
          type="date"
          aria-label="To date (UTC)"
          title="To date (UTC)"
          value={filterDateTo}
          onChange={(e) => {
            setFilterDateTo(e.target.value);
            setPageTokens([]);
          }}
          style={{ width: 160 }}
        />
      </div>

      {invalidRange ? (
        <Callout intent={Intent.DANGER} title="Invalid date range">
          The end date must be on or after the start date.
        </Callout>
      ) : (
        <AuditEntries
          query={params.toString()}
          filtered={!!(filterAction || filterUser.trim() || filterDateFrom || filterDateTo)}
          hasPrevious={!!currentToken}
          onPrevious={handlePrevious}
          onNext={(token) => setPageTokens((tokens) => [...tokens, token])}
        />
      )}
    </>
  );
}

interface AuditEntriesProps {
  query: string;
  filtered: boolean;
  hasPrevious: boolean;
  onPrevious: () => void;
  onNext: (token: string) => void;
}

function AuditEntries({ query, filtered, hasPrevious, onPrevious, onNext }: AuditEntriesProps) {
  const { data, loading, error, refetch } = useApi<AuditLogResponse>(`/api/v2/admin/audit?${query}`);
  const entries = data?.data ?? [];
  const available = data?.available !== false;
  const emptyState = describeEmptyAuditLog(available);
  const nextToken = data?.nextPageToken;

  return (
    <>
      {loading ? (
        <Spinner size={40} />
      ) : error ? (
        <Callout
          intent={Intent.DANGER}
          icon="error"
          title="Could not load the audit log"
        >
          <p>{error.message}</p>
          <Button small text="Retry" icon="refresh" onClick={refetch} />
        </Callout>
      ) : entries.length === 0 ? (
        <NonIdealState
          icon="document"
          title={available && filtered ? "No matching audit entries" : emptyState.title}
          description={available && filtered ? "Change the filters to see more entries." : emptyState.description}
        />
      ) : (
        <>
          <HTMLTable bordered compact striped style={{ width: "100%" }}>
            <thead>
              <tr>
                <th>Timestamp (UTC)</th>
                <th>User</th>
                <th>Action</th>
                <th>Resource Type</th>
                <th>Resource RID</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td style={{ whiteSpace: "nowrap", fontSize: "0.85rem" }}>
                    <time dateTime={entry.timestamp}>{auditTime.format(new Date(entry.timestamp))}</time>
                  </td>
                  <td>{entry.user || "Not recorded"}</td>
                  <td>
                    <Tag minimal intent={intentForAction(entry.action)}>
                      {entry.action}
                    </Tag>
                  </td>
                  <td>{entry.resourceType}</td>
                  <td>
                    <code style={{ fontSize: "0.8rem" }}>{entry.resourceRid}</code>
                  </td>
                  <td style={{ fontSize: "0.85rem", color: "#5c7080" }}>
                    {entry.details ?? "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </HTMLTable>

        </>
      )}
      {!loading && !error && (hasPrevious || nextToken) && (
        <PaginationControls
          hasPrevious={hasPrevious}
          hasNext={!!nextToken}
          onPrevious={onPrevious}
          onNext={() => { if (nextToken) onNext(nextToken); }}
        />
      )}
    </>
  );
}
