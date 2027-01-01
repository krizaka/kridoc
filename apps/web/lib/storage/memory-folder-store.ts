import { randomUUID } from "node:crypto";

import type { DocumentRecord, DocumentStore } from "./document-port";
import {
  FOLDER_LIST_LIMIT,
  type FolderRecord,
  type FolderResult,
  type FolderStore,
  type SubtreeCount,
} from "./folder-port";

// @fixed: the date every in-memory row carries, so a test can compare whole records
const AT = new Date("2026-12-30T10:00:00Z");

/** The documents the tree reads and erases: the memory document store, which exposes its rows to its sibling. */
type Documents = DocumentStore & {
  all(): DocumentRecord[];
  drop(ids: readonly string[]): void;
  place(id: string, folderId: string | null): void;
  track(folderId: string, ownerId: string): void;
  untrack(folderId: string): void;
};

/** The name rule of the table's CHECK: trimmed, 1 to 200 characters; the database throws, so does the memory. */
function assertName(name: string): void {
  if (name !== name.trim() || [...name].length < 1 || [...name].length > 200) throw new Error("folder name refused");
}

const ok = <T>(value: T): FolderResult<T> => ({ status: "ok", value });

/** The rename of the memory tree: the name rule first, then the owner's folder or `not-found`. */
function renameIn(
  folders: Map<string, FolderRecord>,
  found: FolderRecord | undefined,
  name: string,
): FolderResult<FolderRecord> {
  assertName(name);
  if (!found) return { status: "not-found" };
  const record = { ...found, name, updatedAt: AT };
  folders.set(found.id, record);
  return ok(record);
}

/** What the memory tree reads: its folders, the documents sitting in them. */
function readersOf(folders: Map<string, FolderRecord>, documents: Documents) {
  const owned = (ownerId: string, id: string) => {
    const folder = folders.get(id);
    return folder?.ownerId === ownerId ? folder : undefined;
  };
  /** The chain from a folder up to the root, itself first. */
  const chainUp = (ownerId: string, id: string): string[] => {
    const chain: string[] = [];
    let at = owned(ownerId, id);
    while (at) {
      chain.push(at.id);
      at = at.parentId === null ? undefined : owned(ownerId, at.parentId);
    }
    return chain;
  };
  const childrenOf = (ownerId: string, parentId: string | null) =>
    [...folders.values()].filter((f) => f.ownerId === ownerId && f.parentId === parentId);
  const subtree = (ownerId: string, id: string): string[] => {
    const ids = [id];
    for (const at of ids) ids.push(...childrenOf(ownerId, at).map((f) => f.id));
    return ids;
  };
  const height = (ownerId: string, id: string): number =>
    1 + Math.max(0, ...childrenOf(ownerId, id).map((f) => height(ownerId, f.id)));
  const documentsUnder = (ownerId: string, ids: string[]) =>
    documents.all().filter((d) => d.ownerId === ownerId && d.folderId !== null && ids.includes(d.folderId));
  const countOf = (ownerId: string, id: string): SubtreeCount | null => {
    if (!owned(ownerId, id)) return null;
    const ids = subtree(ownerId, id);
    return { folders: ids.length, documents: documentsUnder(ownerId, ids).length };
  };
  return { owned, chainUp, childrenOf, subtree, height, documentsUnder, countOf };
}

/** The folder port in memory (tests), with the same rules as the SQL adapter (lib/db/folder-store.ts, tested on PostgreSQL). */
export function memoryFolderStore(documents: Documents): FolderStore {
  const folders = new Map<string, FolderRecord>();
  const { owned, chainUp, childrenOf, subtree, height, documentsUnder, countOf } = readersOf(folders, documents);

  return {
    async create({ ownerId, parentId, name, maxDepth }) {
      assertName(name);
      const chain = parentId === null ? [] : chainUp(ownerId, parentId);
      if (parentId !== null && chain.length === 0) return { status: "not-found" };
      if (chain.length + 1 > maxDepth) return { status: "too-deep" };
      const record: FolderRecord = { id: randomUUID(), ownerId, parentId, name, createdAt: AT, updatedAt: AT };
      folders.set(record.id, record);
      documents.track(record.id, ownerId);
      return ok(record);
    },
    rename: async (ownerId, id, name) => renameIn(folders, owned(ownerId, id), name),
    async move(ownerId, id, parentId, maxDepth) {
      const moved = owned(ownerId, id);
      if (!moved) return { status: "not-found" };
      const chain = parentId === null ? [] : chainUp(ownerId, parentId);
      if (parentId !== null && chain.length === 0) return { status: "not-found" };
      if (chain.includes(id)) return { status: "cycle" };
      if (chain.length + height(ownerId, id) > maxDepth) return { status: "too-deep" };
      const record = { ...moved, parentId, updatedAt: AT };
      folders.set(id, record);
      return ok(record);
    },
    listChildren: async (ownerId, parentId, limit = FOLDER_LIST_LIMIT.default) =>
      childrenOf(ownerId, parentId)
        .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.id.localeCompare(b.id))
        .slice(0, Math.min(Math.max(1, Math.trunc(limit)), FOLDER_LIST_LIMIT.max)),
    find: async (ownerId, id) => owned(ownerId, id) ?? null,
    ancestors: async (ownerId, id, limit) =>
      chainUp(ownerId, id)
        .slice(1, limit + 1)
        .reverse()
        .map((at) => owned(ownerId, at)!),
    async moveDocument(ownerId, documentId, folderId) {
      if (folderId !== null && !owned(ownerId, folderId)) return { status: "not-found" };
      if (!(await documents.findForOwner(ownerId, documentId))) return { status: "not-found" };
      documents.place(documentId, folderId);
      return ok(null);
    },
    count: async (ownerId, id) => countOf(ownerId, id),
    async remove(ownerId, id, expected) {
      const now = countOf(ownerId, id);
      if (!now) return { status: "not-found" };
      if (now.folders !== expected.folders || now.documents !== expected.documents) return { status: "changed" };
      const ids = subtree(ownerId, id);
      const erased = documentsUnder(ownerId, ids).map((d) => d.id);
      documents.drop(erased);
      for (const folder of ids) {
        folders.delete(folder);
        documents.untrack(folder);
      }
      return ok({ documentIds: erased });
    },
  };
}
