import { useCallback, useState } from "react";
import {
  Button,
  Callout,
  Dialog,
  DialogBody,
  DialogFooter,
  FormGroup,
  InputGroup,
  Intent,
  Spinner,
  Tag,
} from "@blueprintjs/core";
import PageHeader from "../components/PageHeader";
import DataTable, { type ColumnDef } from "../components/DataTable";
import PaginationControls from "../components/PaginationControls";
import { useApi } from "../hooks/useApi";
import { apiErrorMessage } from "../lib/apiError";
import { API_BASE_URL } from "../config";

interface User {
  rid: string;
  username: string;
  displayName?: string;
  email?: string;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
}

interface UserListResponse {
  data: User[];
  nextPageToken?: string;
}

export default function UserManagement() {
  const [pageTokens, setPageTokens] = useState<string[]>([]);
  const pageToken = pageTokens.at(-1);
  const { data, loading, error, refetch } = useApi<UserListResponse>(
    `/api/v2/admin/users${pageToken ? `?pageToken=${encodeURIComponent(pageToken)}` : ""}`,
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [formUsername, setFormUsername] = useState("");
  const [formDisplayName, setFormDisplayName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const users = data?.data ?? [];
  const nextPageToken = data?.nextPageToken;

  const columns: ColumnDef<User>[] = [
    { key: "username", header: "Username", render: (r) => r.username },
    { key: "displayName", header: "Display Name", render: (r) => r.displayName || "-" },
    { key: "email", header: "Email", render: (r) => r.email || "-" },
    { key: "status", header: "Status", render: (r) => <Tag>{r.status}</Tag> },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <Button minimal icon="edit" aria-label={`Edit ${r.username}`} onClick={() => openEdit(r)} />
      ),
    },
  ];

  const openCreate = useCallback(() => {
    setEditUser(null);
    setFormUsername("");
    setFormDisplayName("");
    setFormEmail("");
    setSaveError(null);
    setDialogOpen(true);
  }, []);

  const openEdit = useCallback((user: User) => {
    setEditUser(user);
    setFormUsername(user.username);
    setFormDisplayName(user.displayName ?? "");
    setFormEmail(user.email ?? "");
    setSaveError(null);
    setDialogOpen(true);
  }, []);

  const handleSave = useCallback(async () => {
    if (saving || !formUsername.trim()) return;
    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const userUrl = `${API_BASE_URL}/api/v2/admin/users`;
      const profile = {
        displayName: formDisplayName.trim(),
        email: editUser && formEmail === (editUser.email ?? "") ? undefined : formEmail.trim(),
      };
      const response = await fetch(editUser ? `${userUrl}/${encodeURIComponent(editUser.rid)}` : userUrl, {
        method: editUser ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editUser ? profile : { ...profile, username: formUsername.trim() }),
      });
      if (!response.ok) {
        setSaveError(await apiErrorMessage(response));
        return;
      }

      setDialogOpen(false);
      refetch();
      setSaveMessage(editUser ? "User profile updated." : "User profile created.");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }, [editUser, formUsername, formDisplayName, formEmail, refetch, saving]);

  return (
    <>
      <PageHeader
        title="User Management"
        actions={
          <Button
            icon="add"
            intent={Intent.PRIMARY}
            text="Create User"
            onClick={openCreate}
          />
        }
      />

      {saveMessage && <Callout role="status" intent="success">{saveMessage}</Callout>}
      {loading ? (
        <Spinner size={40} />
      ) : error ? (
        <Callout intent="danger" title="Could not load users">
          <p>{error.message}</p>
          <Button text="Retry" onClick={refetch} />
        </Callout>
      ) : (
        <DataTable
          columns={columns}
          rows={users}
          rowKey={(r) => r.rid}
          emptyMessage="No users found"
        />
      )}
      {!loading && (pageToken || nextPageToken) && (
        <PaginationControls
          hasPrevious={!!pageToken}
          hasNext={!error && !!nextPageToken}
          onPrevious={() => setPageTokens((tokens) => tokens.slice(0, -1))}
          onNext={() => {
            if (nextPageToken) setPageTokens((tokens) => [...tokens, nextPageToken]);
          }}
        />
      )}

      {/* Create/Edit User Dialog */}
      <Dialog
        isOpen={dialogOpen}
        onClose={() => { if (!saving) setDialogOpen(false); }}
        title={editUser ? "Edit User" : "Create User"}
      >
        <form noValidate onSubmit={(event) => {
          event.preventDefault();
          const email = event.currentTarget.elements.namedItem("email");
          const emailChanged = !editUser || formEmail !== (editUser.email ?? "");
          if (emailChanged && email instanceof HTMLInputElement && !email.reportValidity()) return;
          void handleSave();
        }}>
          <DialogBody>
            {!editUser && <p>This creates a user profile. Sign-in credentials are managed separately in Multipass.</p>}
            {saveError && <Callout intent="danger" title="Could not save user">{saveError}</Callout>}
            <FormGroup label="Username" labelFor="u-username">
              <InputGroup
                id="u-username"
                required
                value={formUsername}
                onChange={(e) => setFormUsername(e.target.value)}
                disabled={!!editUser || saving}
              />
            </FormGroup>
            <FormGroup label="Display Name" labelFor="u-display-name">
              <InputGroup
                id="u-display-name"
                value={formDisplayName}
                onChange={(e) => setFormDisplayName(e.target.value)}
                disabled={saving}
              />
            </FormGroup>
            <FormGroup label="Email" labelFor="u-email" labelInfo="(optional)">
              <InputGroup
                id="u-email"
                name="email"
                type="email"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                disabled={saving}
              />
            </FormGroup>
          </DialogBody>
          <DialogFooter
            actions={
              <>
                <Button type="button" text="Cancel" disabled={saving} onClick={() => setDialogOpen(false)} />
                <Button
                  type="submit"
                  intent={Intent.PRIMARY}
                  text={editUser ? "Save" : "Create"}
                  loading={saving}
                  disabled={!formUsername.trim() || saving}
                />
              </>
            }
          />
        </form>
      </Dialog>
    </>
  );
}
