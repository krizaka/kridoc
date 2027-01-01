import { folderAuditOf } from "./document-address";
import { DOCUMENT_ERROR, DocumentError, type DocumentErrorCode } from "./errors";
import type { FolderRecord, FolderRefusal, FolderResult, FolderStore } from "./folder-port";
import { AUDIT_ACTOR, STORAGE_AUDIT, type StorageAudit, type StorageAuditAction } from "./storage-audit";
import type { FolderDepthSource } from "./storage-settings";

export interface FolderServiceDeps {
  folders: FolderStore;
  /** The administrator's deepest tree (`storage.folderDepth`), asked on every creation and move. */
  depth: FolderDepthSource;
  audit: StorageAudit;
}

/** A folder as the API answers it: never the owner. */
export interface FolderView {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export const folderView = (folder: FolderRecord): FolderView => ({
  id: folder.id,
  name: folder.name,
  parentId: folder.parentId,
  createdAt: folder.createdAt.toISOString(),
  updatedAt: folder.updatedAt.toISOString(),
});

/** A folder as the detail route answers it: `contains` counts what is under it (itself not included). */
export interface FolderDetail {
  folder: FolderRecord;
  path: FolderRecord[];
  contains: { folders: number; documents: number };
}

export interface FolderService {
  /** @throws DocumentError `FOLDER_NAME_INVALID`, `FOLDER_NOT_FOUND` (the parent is not the owner's), `FOLDER_TOO_DEEP` */
  create(ownerId: string, input: { name: string; parentId: string | null }): Promise<FolderRecord>;
  /** @throws DocumentError `FOLDER_NOT_FOUND` for a folder that is not the owner's */
  read(ownerId: string, id: string): Promise<FolderRecord>;
  /** A folder with its ancestors (root first, at most the depth) and what is under it. @throws DocumentError `FOLDER_NOT_FOUND` */
  detail(ownerId: string, id: string): Promise<FolderDetail>;
  /** The folders directly under a folder (`null` = the root), by name. @throws DocumentError `FOLDER_NOT_FOUND` */
  list(ownerId: string, parentId: string | null): Promise<FolderRecord[]>;
  /** @throws DocumentError `FOLDER_NAME_INVALID`, `FOLDER_NOT_FOUND` */
  rename(ownerId: string, id: string, name: string): Promise<FolderRecord>;
  /** @throws DocumentError `FOLDER_NOT_FOUND`, `FOLDER_CYCLE`, `FOLDER_TOO_DEEP` */
  move(ownerId: string, id: string, parentId: string | null): Promise<FolderRecord>;
}

// @fixed: what the audit line says for a folder at the top of the tree
const ROOT = "root";

// @fixed: the name column's bound (infra/migrations/2026-12-30-folder-tree.sql)
const NAME_MAX = 200;

const REFUSAL_CODE: Readonly<Record<FolderRefusal, DocumentErrorCode>> = {
  "not-found": DOCUMENT_ERROR.folderNotFound,
  cycle: DOCUMENT_ERROR.folderCycle,
  "too-deep": DOCUMENT_ERROR.folderTooDeep,
  // A folder delete is another slice: a concurrent change reads as the folder being gone.
  changed: DOCUMENT_ERROR.folderNotFound,
};

/** Trims every white space and counts characters, not UTF-16 units: the rule of the table's CHECK, applied before either store. */
export function folderNameOf(name: string): string {
  const trimmed = name.trim();
  const length = [...trimmed].length;
  if (length < 1 || length > NAME_MAX) throw new DocumentError(DOCUMENT_ERROR.folderNameInvalid);
  return trimmed;
}

const valueOf = <T>(result: FolderResult<T>, bound: number): T => {
  if ("value" in result) return result.value;
  const code = REFUSAL_CODE[result.status];
  throw new DocumentError(code, code === DOCUMENT_ERROR.folderTooDeep ? bound : undefined);
};

/** The people's folder tree: the names normalised, the depth asked of the administrator, the refusals typed, one audit line per change. */
export function createFolderService(deps: FolderServiceDeps): FolderService {
  const note = (action: StorageAuditAction, ownerId: string, folder: FolderRecord) =>
    deps.audit({
      action,
      actor: { kind: AUDIT_ACTOR.account, id: ownerId },
      ...folderAuditOf(ownerId, folder.id),
      detail: { folderId: folder.id, parentId: folder.parentId ?? ROOT },
    });
  const found = async (ownerId: string, id: string) => {
    const folder = await deps.folders.find(ownerId, id);
    if (!folder) throw new DocumentError(DOCUMENT_ERROR.folderNotFound);
    return folder;
  };
  return {
    async create(ownerId, { name, parentId }) {
      const clean = folderNameOf(name);
      const maxDepth = await deps.depth();
      const folder = valueOf(await deps.folders.create({ ownerId, parentId, name: clean, maxDepth }), maxDepth);
      await note(STORAGE_AUDIT.folderCreated, ownerId, folder);
      return folder;
    },
    read: found,
    async detail(ownerId, id) {
      const folder = await found(ownerId, id);
      const [path, count] = await Promise.all([
        deps.folders.ancestors(ownerId, id, await deps.depth()),
        deps.folders.count(ownerId, id),
      ]);
      // The folder was removed between the two reads: it is not there any more.
      if (!count) throw new DocumentError(DOCUMENT_ERROR.folderNotFound);
      return { folder, path, contains: { folders: count.folders - 1, documents: count.documents } };
    },
    async list(ownerId, parentId) {
      if (parentId !== null) await found(ownerId, parentId);
      return deps.folders.listChildren(ownerId, parentId);
    },
    async rename(ownerId, id, name) {
      const clean = folderNameOf(name);
      const folder = valueOf(await deps.folders.rename(ownerId, id, clean), 0);
      await note(STORAGE_AUDIT.folderRenamed, ownerId, folder);
      return folder;
    },
    async move(ownerId, id, parentId) {
      const maxDepth = await deps.depth();
      const folder = valueOf(await deps.folders.move(ownerId, id, parentId, maxDepth), maxDepth);
      await note(STORAGE_AUDIT.folderMoved, ownerId, folder);
      return folder;
    },
  };
}
