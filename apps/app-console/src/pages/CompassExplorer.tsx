import { useEffect, useRef, useState } from "react";
import {
  Breadcrumbs,
  Button,
  Callout,
  Card,
  Dialog,
  DialogBody,
  DialogFooter,
  FormGroup,
  Icon,
  InputGroup,
  Intent,
  NonIdealState,
  Spinner,
  Tag,
  Tree,
  type TreeNodeInfo,
} from "@blueprintjs/core";
import type { IconName } from "@blueprintjs/icons";
import PageHeader from "../components/PageHeader";
import { useApi } from "../hooks/useApi";
import { API_BASE_URL } from "../config";
import { apiErrorMessage } from "../lib/apiError";

type ResourceType = "SPACE" | "PROJECT" | "FOLDER";

interface CompassResource {
  rid: string;
  name: string;
  type: ResourceType;
  description: string;
  parentRid: string | null;
  createdAt: string;
}

interface CompassListResponse {
  data: CompassResource[];
}

const RESOURCE_ICONS: Record<ResourceType, IconName> = {
  SPACE: "globe",
  PROJECT: "projects",
  FOLDER: "folder-close",
};

const RESOURCE_INTENT: Record<ResourceType, Intent> = {
  SPACE: Intent.PRIMARY,
  PROJECT: Intent.SUCCESS,
  FOLDER: Intent.NONE,
};

const COMPASS_API = "/api/v2/compass";
const RESOURCE_API = COMPASS_API + "/resources";

async function compassRequest(path: string, options?: RequestInit): Promise<Response> {
  const response = await fetch(API_BASE_URL + path, options);
  if (!response.ok) throw new Error(await apiErrorMessage(response));
  return response;
}

async function readResources(path: string, signal?: AbortSignal): Promise<CompassResource[]> {
  const response = await compassRequest(path, { signal });
  const result: CompassListResponse = await response.json();
  return result.data;
}

function resourcePath(rid: string): string {
  return RESOURCE_API + "/" + encodeURIComponent(rid);
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function CompassExplorer() {
  const [selectedPath, setSelectedPath] = useState<CompassResource[]>([]);
  const [pathLoading, setPathLoading] = useState(false);
  const [pathError, setPathError] = useState("");
  const pathRequest = useRef<AbortController | null>(null);
  const selectedResource = selectedPath[selectedPath.length - 1];
  const selectedRid = selectedResource?.rid;

  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [children, setChildren] = useState<Record<string, CompassResource[]>>({});
  const [childrenLoading, setChildrenLoading] = useState<Set<string>>(new Set());
  const [childrenError, setChildrenError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CompassResource[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<ResourceType>("FOLDER");
  const [newParent, setNewParent] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const [moveOpen, setMoveOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState("");
  const [moving, setMoving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");

  const { data: rootData, loading: rootLoading, error: rootError, refetch } =
    useApi<CompassListResponse>(RESOURCE_API, { headers: {} });

  useEffect(() => () => pathRequest.current?.abort(), []);

  function collapseNode(rid: string) {
    setExpandedIds((previous) => {
      const next = new Set(previous);
      next.delete(rid);
      return next;
    });
  }

  async function fetchChildren(rid: string) {
    setChildrenError("");
    setChildrenLoading((previous) => new Set(previous).add(rid));
    try {
      const resources = await readResources(resourcePath(rid) + "/children");
      setChildren((previous) => ({ ...previous, [rid]: resources }));
    } catch (error) {
      setChildrenError(errorText(error));
      collapseNode(rid);
      setChildren((previous) => {
        const next = { ...previous };
        delete next[rid];
        return next;
      });
    } finally {
      setChildrenLoading((previous) => {
        const next = new Set(previous);
        next.delete(rid);
        return next;
      });
    }
  }

  function expandNode(rid: string) {
    setExpandedIds((previous) => new Set(previous).add(rid));
    if (!children[rid] && !childrenLoading.has(rid)) void fetchChildren(rid);
  }

  function buildTree(resources: CompassResource[]): TreeNodeInfo[] {
    return resources.map(({ rid, name, type }) => ({
      id: rid,
      label: name,
      icon: RESOURCE_ICONS[type],
      isSelected: rid === selectedRid,
      isExpanded: expandedIds.has(rid),
      hasCaret: children[rid]?.length !== 0,
      childNodes: expandedIds.has(rid) ? buildTree(children[rid] ?? []) : [],
      secondaryLabel: childrenLoading.has(rid) ? (
        <Spinner size={14} />
      ) : (
        <Tag minimal round intent={RESOURCE_INTENT[type]}>{type}</Tag>
      ),
    }));
  }

  async function selectResource(rid: string, revealInTree = false) {
    pathRequest.current?.abort();
    const controller = new AbortController();
    pathRequest.current = controller;
    setPathLoading(true);
    setPathError("");
    setSelectedPath([]);
    try {
      const path = await readResources(resourcePath(rid) + "/path", controller.signal);
      if (controller.signal.aborted) return;
      setSelectedPath(path);
      if (revealInTree) {
        for (const ancestor of path.slice(0, -1)) expandNode(ancestor.rid);
      }
    } catch (error) {
      if (!controller.signal.aborted) setPathError(errorText(error));
    } finally {
      if (!controller.signal.aborted) setPathLoading(false);
    }
  }

  async function handleSearch() {
    const query = searchQuery.trim();
    if (!query || searching) return;

    setSearching(true);
    setSearchError("");
    setSearchResults(null);
    try {
      setSearchResults(await readResources(COMPASS_API + "/search?q=" + encodeURIComponent(query)));
    } catch (error) {
      setSearchError(errorText(error));
    } finally {
      setSearching(false);
    }
  }

  async function handleCreate() {
    setCreating(true);
    setActionError("");
    const parentRid = newParent.trim();
    try {
      await compassRequest(RESOURCE_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          type: newType,
          parentRid: parentRid || undefined,
          description: newDescription.trim() || undefined,
        }),
      });
      setCreateOpen(false);
      setNewName("");
      setNewType("FOLDER");
      setNewParent("");
      setNewDescription("");
      if (parentRid) {
        setExpandedIds((previous) => new Set(previous).add(parentRid));
        void fetchChildren(parentRid);
      } else {
        refetch();
      }
    } catch (error) {
      setActionError(errorText(error));
    } finally {
      setCreating(false);
    }
  }

  async function handleMove() {
    if (!selectedResource) return;
    setMoving(true);
    setActionError("");
    const parentRid = selectedResource.parentRid;
    const newParentRid = moveTarget.trim() || null;
    try {
      await compassRequest(resourcePath(selectedResource.rid) + "/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newParentRid }),
      });
      setMoveOpen(false);
      setMoveTarget("");
      if (!parentRid || !newParentRid) refetch();
      if (parentRid) void fetchChildren(parentRid);
      if (newParentRid && newParentRid !== parentRid) void fetchChildren(newParentRid);
      void selectResource(selectedResource.rid);
    } catch (error) {
      setActionError(errorText(error));
    } finally {
      setMoving(false);
    }
  }

  async function handleDelete() {
    if (!selectedResource) return;
    setDeleting(true);
    setActionError("");
    try {
      await compassRequest(resourcePath(selectedResource.rid), { method: "DELETE" });
      setDeleteOpen(false);
      setSelectedPath([]);
      if (selectedResource.parentRid) {
        void fetchChildren(selectedResource.parentRid);
      } else {
        refetch();
      }
    } catch (error) {
      setActionError(errorText(error));
    } finally {
      setDeleting(false);
    }
  }

  const treeNodes = buildTree(rootData?.data ?? []);
  const available = rootData !== null && !rootError;

  return (
    <>
      <PageHeader
        title="Compass Explorer"
        subtitle="Navigate and discover platform resources"
        actions={
          <div style={{ display: "flex", gap: 8 }}>
            <Button
              icon="add"
              intent={Intent.PRIMARY}
              text="Create"
              disabled={!available}
              onClick={() => { setActionError(""); setCreateOpen(true); }}
            />
            <Button
              icon="move"
              text="Move"
              disabled={!available || !selectedResource}
              onClick={() => { setActionError(""); setMoveTarget(selectedResource?.parentRid ?? ""); setMoveOpen(true); }}
            />
            <Button
              icon="trash"
              intent={Intent.DANGER}
              text="Delete"
              disabled={!available || !selectedResource}
              onClick={() => { setActionError(""); setDeleteOpen(true); }}
            />
          </div>
        }
      />

      <div style={{ marginBottom: 16, display: "flex", gap: 8 }}>
        <InputGroup
          leftIcon="search"
          placeholder="Search resources..."
          value={searchQuery}
          disabled={!available || searching}
          onChange={(event) => setSearchQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") void handleSearch(); }}
          style={{ flex: 1 }}
        />
        <Button text="Search" loading={searching} disabled={!available || !searchQuery.trim()} onClick={handleSearch} />
        {searchResults !== null && (
          <Button
            minimal
            icon="cross"
            aria-label="Clear search"
            onClick={() => { setSearchQuery(""); setSearchResults(null); }}
          />
        )}
      </div>

      {searchError && <Callout intent={Intent.DANGER} title="Could not search resources">{searchError}</Callout>}
      {rootError ? (
        <Callout intent={Intent.DANGER} title="Could not load Compass resources">
          <p>{rootError.message}</p>
          <Button text="Retry" onClick={refetch} />
        </Callout>
      ) : searchResults !== null ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h4>Search Results ({searchResults.length})</h4>
          {searchResults.length === 0 ? (
            <NonIdealState icon="search" title="No results found" />
          ) : searchResults.map((resource) => (
            <Button
              key={resource.rid}
              alignText="left"
              icon={RESOURCE_ICONS[resource.type]}
              text={resource.name}
              onClick={() => {
                setSearchResults(null);
                setSearchQuery("");
                void selectResource(resource.rid, true);
              }}
            />
          ))}
        </div>
      ) : (
        <div className="two-panel">
          <Card className="two-panel__left">
            {childrenError && <Callout intent={Intent.DANGER} title="Could not load children">{childrenError}</Callout>}
            {rootLoading && !rootData ? (
              <Spinner size={30} />
            ) : treeNodes.length === 0 ? (
              <NonIdealState icon="folder-open" title="No Compass resources" description="Create a space, project, or folder to get started." />
            ) : (
              <Tree
                contents={treeNodes}
                onNodeClick={(node) => { void selectResource(String(node.id)); }}
                onNodeExpand={(node) => expandNode(String(node.id))}
                onNodeCollapse={(node) => collapseNode(String(node.id))}
              />
            )}
          </Card>

          <div className="two-panel__right">
            {pathLoading ? (
              <Spinner size={30} />
            ) : pathError ? (
              <Callout intent={Intent.DANGER} title="Could not load resource details">{pathError}</Callout>
            ) : selectedResource ? (
              <Card style={{ padding: 20 }}>
                <Breadcrumbs items={selectedPath.map(({ name }) => ({ text: name }))} />
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <Icon icon={RESOURCE_ICONS[selectedResource.type]} size={24} />
                  <h3>{selectedResource.name}</h3>
                </div>
                <Tag intent={RESOURCE_INTENT[selectedResource.type]}>{selectedResource.type}</Tag>
                {selectedResource.description && <p>{selectedResource.description}</p>}
                <div style={{ marginTop: 16 }}>
                  <div><strong>RID</strong> <code>{selectedResource.rid}</code></div>
                  <div><strong>Created</strong> {new Date(selectedResource.createdAt).toLocaleString()}</div>
                  {selectedResource.parentRid && (
                    <div><strong>Parent</strong> <code>{selectedResource.parentRid}</code></div>
                  )}
                </div>
              </Card>
            ) : (
              <NonIdealState icon="select" title="Select a resource" description="Choose a resource from the tree to view its details." />
            )}
          </div>
        </div>
      )}

      {/* Create Resource Dialog */}
      <Dialog
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Resource"
      >
        <DialogBody>
          {actionError && <Callout intent={Intent.DANGER}>{actionError}</Callout>}
          <FormGroup label="Name" labelFor="cr-name">
            <InputGroup
              id="cr-name"
              placeholder="My Resource"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </FormGroup>
          <FormGroup label="Type" labelFor="cr-type">
            <div className="bp5-html-select">
              <select
                id="cr-type"
                value={newType}
                onChange={(e) => setNewType(e.target.value as ResourceType)}
              >
                <option value="SPACE">Space</option>
                <option value="PROJECT">Project</option>
                <option value="FOLDER">Folder</option>
              </select>
              <span className="bp5-icon bp5-icon-double-caret-vertical" />
            </div>
          </FormGroup>
          <FormGroup label="Parent RID (optional)" labelFor="cr-parent">
            <InputGroup
              id="cr-parent"
              placeholder="ri.compass.main.folder...."
              value={newParent}
              onChange={(e) => setNewParent(e.target.value)}
            />
          </FormGroup>
          <FormGroup label="Description (optional)" labelFor="cr-desc">
            <InputGroup
              id="cr-desc"
              placeholder="Optional description"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
            />
          </FormGroup>
        </DialogBody>
        <DialogFooter
          actions={
            <>
              <Button text="Cancel" onClick={() => setCreateOpen(false)} />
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

      {/* Move Resource Dialog */}
      <Dialog
        isOpen={moveOpen}
        onClose={() => setMoveOpen(false)}
        title="Move Resource"
      >
        <DialogBody>
          {actionError && <Callout intent={Intent.DANGER}>{actionError}</Callout>}
          <p>
            Moving <strong>{selectedResource?.name}</strong> to a new parent.
          </p>
          <FormGroup label="New Parent RID (leave blank for root)" labelFor="mv-target">
            <InputGroup
              id="mv-target"
              placeholder="ri.compass.main.folder...."
              value={moveTarget}
              onChange={(e) => setMoveTarget(e.target.value)}
            />
          </FormGroup>
        </DialogBody>
        <DialogFooter
          actions={
            <>
              <Button text="Cancel" onClick={() => setMoveOpen(false)} />
              <Button
                intent={Intent.PRIMARY}
                text="Move"
                loading={moving}
                onClick={handleMove}
              />
            </>
          }
        />
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete Resource"
      >
        <DialogBody>
          {actionError && <Callout intent={Intent.DANGER}>{actionError}</Callout>}
          <p>
            Are you sure you want to delete{" "}
            <strong>{selectedResource?.name}</strong>? This action cannot be
            undone.
          </p>
        </DialogBody>
        <DialogFooter
          actions={
            <>
              <Button text="Cancel" onClick={() => setDeleteOpen(false)} />
              <Button
                intent={Intent.DANGER}
                text="Delete"
                loading={deleting}
                onClick={handleDelete}
              />
            </>
          }
        />
      </Dialog>
    </>
  );
}
