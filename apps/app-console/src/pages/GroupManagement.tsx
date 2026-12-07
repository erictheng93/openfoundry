import { useCallback, useState } from "react";
import {
  Button,
  Callout,
  Dialog,
  DialogBody,
  DialogFooter,
  FormGroup,
  HTMLTable,
  InputGroup,
  Intent,
  NonIdealState,
  Spinner,
  Tag,
} from "@blueprintjs/core";
import PageHeader from "../components/PageHeader";
import DataTable, { type ColumnDef } from "../components/DataTable";
import PaginationControls from "../components/PaginationControls";
import { useApi } from "../hooks/useApi";
import { apiErrorMessage } from "../lib/apiError";
import { API_BASE_URL } from "../config";

interface Group {
  id: string;
  name: string;
  description?: string;
}

interface GroupMember {
  principalId: string;
  principalType: string;
}

interface ListResponse<T> {
  data: T[];
  nextPageToken?: string;
}

function pagePath(path: string, pageToken?: string) {
  const query = new URLSearchParams({ pageSize: "50" });
  if (pageToken) query.set("pageToken", pageToken);
  return `${path}?${query}`;
}

export default function GroupManagement() {
  const [groupPages, setGroupPages] = useState<string[]>([]);
  const { data, loading, error, refetch } = useApi<ListResponse<Group>>(
    pagePath("/api/v2/admin/groups", groupPages.at(-1)),
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Member management
  const [membersGroupId, setMembersGroupId] = useState<string | null>(null);
  const [memberPages, setMemberPages] = useState<string[]>([]);
  const groupMembersPath = membersGroupId
    ? `/api/v2/admin/groups/${encodeURIComponent(membersGroupId)}/groupMembers`
    : "";
  const {
    data: membersData,
    loading: membersLoading,
    error: membersError,
    refetch: refetchMembers,
  } =
    useApi<ListResponse<GroupMember>>(
      groupMembersPath ? pagePath(groupMembersPath, memberPages.at(-1)) : "",
    );
  const [addMemberId, setAddMemberId] = useState("");
  const [memberError, setMemberError] = useState<string | null>(null);
  const [updatingMember, setUpdatingMember] = useState(false);

  const groups = data?.data ?? [];
  const members = membersData?.data ?? [];
  const nextGroupPage = data?.nextPageToken;
  const nextMemberPage = membersData?.nextPageToken;

  const columns: ColumnDef<Group>[] = [
    { key: "name", header: "Name", sortable: true, render: (r) => r.name },
    { key: "description", header: "Description", render: (r) => r.description ?? "-" },
    { key: "id", header: "ID", render: (r) => r.id },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <Button
          minimal
          icon="people"
          text="Members"
          onClick={() => {
            setMemberError(null);
            setAddMemberId("");
            setMemberPages([]);
            setMembersGroupId(r.id);
          }}
        />
      ),
    },
  ];

  const closeCreate = useCallback(() => {
    if (creating) return;
    setCreateOpen(false);
    setCreateError(null);
    setNewName("");
    setNewDesc("");
  }, [creating]);

  const closeMembers = useCallback(() => {
    if (updatingMember) return;
    setMembersGroupId(null);
    setMemberError(null);
    setAddMemberId("");
  }, [updatingMember]);

  const handleCreate = useCallback(async () => {
    if (!newName.trim() || creating) return;
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v2/admin/groups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim() || undefined,
        }),
      });
      if (!res.ok) {
        setCreateError(await apiErrorMessage(res));
        return;
      }
      setCreateOpen(false);
      setNewName("");
      setNewDesc("");
      if (groupPages.length > 0) setGroupPages([]);
      else refetch();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  }, [newName, newDesc, creating, groupPages.length, refetch]);

  const handleAddMember = useCallback(async () => {
    if (!groupMembersPath || !addMemberId.trim() || updatingMember) return;
    setUpdatingMember(true);
    setMemberError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}${groupMembersPath}/add`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ principalIds: [addMemberId.trim()] }),
        },
      );
      if (!res.ok) {
        setMemberError(await apiErrorMessage(res));
        return;
      }
      setAddMemberId("");
      refetchMembers();
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : String(err));
    } finally {
      setUpdatingMember(false);
    }
  }, [groupMembersPath, addMemberId, updatingMember, refetchMembers]);

  const handleRemoveMember = useCallback(
    async (principalId: string) => {
      if (!groupMembersPath || updatingMember) return;
      setUpdatingMember(true);
      setMemberError(null);
      try {
        const res = await fetch(
          `${API_BASE_URL}${groupMembersPath}/remove`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ principalIds: [principalId] }),
          },
        );
        if (!res.ok) {
          setMemberError(await apiErrorMessage(res));
          return;
        }
        if (memberPages.length > 0 && members.length === 1) {
          setMemberPages((pages) => pages.slice(0, -1));
        } else {
          refetchMembers();
        }
      } catch (err) {
        setMemberError(err instanceof Error ? err.message : String(err));
      } finally {
        setUpdatingMember(false);
      }
    },
    [groupMembersPath, updatingMember, memberPages.length, members.length, refetchMembers],
  );

  return (
    <>
      <PageHeader
        title="Group Management"
        actions={
          <Button
            icon="add"
            intent={Intent.PRIMARY}
            text="Create Group"
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
          />
        }
      />

      {loading ? (
        <Spinner size={40} />
      ) : error ? (
        <Callout intent={Intent.DANGER} icon="error" title="Could not load groups">
          <p>{error.message}</p>
          <Button text="Retry" onClick={refetch} />
        </Callout>
      ) : (
        <DataTable
          columns={columns}
          rows={groups}
          rowKey={(r) => r.id}
          emptyMessage="No groups found"
        />
      )}
      {(groupPages.length > 0 || nextGroupPage) && (
        <PaginationControls
          hasPrevious={!loading && groupPages.length > 0}
          hasNext={!loading && !error && !!nextGroupPage}
          onPrevious={() => setGroupPages((pages) => pages.slice(0, -1))}
          onNext={() => {
            if (nextGroupPage) setGroupPages((pages) => [...pages, nextGroupPage]);
          }}
        />
      )}

      {/* Create Group Dialog */}
      <Dialog
        isOpen={createOpen}
        onClose={closeCreate}
        title="Create Group"
      >
        <DialogBody>
          {createError && (
            <Callout
              intent={Intent.DANGER}
              icon="error"
              style={{ marginBottom: 12 }}
            >
              {createError}
            </Callout>
          )}
          <FormGroup label="Group Name" labelFor="g-name">
            <InputGroup
              id="g-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </FormGroup>
          <FormGroup label="Description" labelFor="g-desc">
            <InputGroup
              id="g-desc"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />
          </FormGroup>
        </DialogBody>
        <DialogFooter
          actions={
            <>
              <Button text="Cancel" disabled={creating} onClick={closeCreate} />
              <Button
                intent={Intent.PRIMARY}
                text="Create"
                loading={creating}
                disabled={!newName.trim()}
                onClick={handleCreate}
              />
            </>
          }
        />
      </Dialog>

      {/* Member Management Dialog */}
      <Dialog
        isOpen={!!membersGroupId}
        onClose={closeMembers}
        title="Group Members"
        style={{ width: 550 }}
      >
        <DialogBody>
          {memberError && (
            <Callout
              intent={Intent.DANGER}
              icon="error"
              style={{ marginBottom: 12 }}
            >
              {memberError}
            </Callout>
          )}

          {membersLoading ? (
            <Spinner size={30} />
          ) : membersError ? (
            <Callout intent={Intent.DANGER} icon="error" title="Could not load members">
              <p>{membersError.message}</p>
              <Button text="Retry" onClick={refetchMembers} />
            </Callout>
          ) : members.length === 0 ? (
            <NonIdealState icon="people" title="No members" />
          ) : (
            <HTMLTable bordered compact striped style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Principal ID</th>
                  <th>Type</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.principalId}>
                    <td>{m.principalId}</td>
                    <td>
                      <Tag minimal>{m.principalType}</Tag>
                    </td>
                    <td>
                      <Button
                        minimal
                        aria-label={`Remove ${m.principalId}`}
                        icon="cross"
                        intent={Intent.DANGER}
                        disabled={updatingMember}
                        onClick={() => handleRemoveMember(m.principalId)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </HTMLTable>
          )}
          {(memberPages.length > 0 || nextMemberPage) && (
            <PaginationControls
              hasPrevious={!membersLoading && !updatingMember && memberPages.length > 0}
              hasNext={!membersLoading && !membersError && !updatingMember && !!nextMemberPage}
              onPrevious={() => setMemberPages((pages) => pages.slice(0, -1))}
              onNext={() => {
                if (nextMemberPage) setMemberPages((pages) => [...pages, nextMemberPage]);
              }}
            />
          )}

          <div className="toolbar" style={{ marginTop: 12 }}>
            <InputGroup
              aria-label="Principal ID to add"
              placeholder="Principal ID to add"
              value={addMemberId}
              onChange={(e) => setAddMemberId(e.target.value)}
              style={{ flex: 1 }}
            />
            <Button
              icon="add"
              intent={Intent.PRIMARY}
              text="Add"
              disabled={!addMemberId.trim() || updatingMember}
              onClick={handleAddMember}
            />
          </div>
        </DialogBody>
        <DialogFooter
          actions={
            <Button text="Close" disabled={updatingMember} onClick={closeMembers} />
          }
        />
      </Dialog>
    </>
  );
}
