/** A folder of an account's personal tree; `parentId` is `null` at the root. */
export interface FolderRecord {
  id: string;
  ownerId: string;
  parentId: string | null;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Why the tree refused a write: the closed set the next slice's service turns into codes and words. */
export const FOLDER_REFUSALS = ["not-found", "cycle", "too-deep", "changed"] as const;
export type FolderRefusal = (typeof FOLDER_REFUSALS)[number];

// @fixed: the default and the ceiling of one page of folders, a technical bound of the read (both adapters)
export const FOLDER_LIST_LIMIT = { default: 200, max: 500 } as const;

/** The answer of every write of the tree: done, or one refusal (the tree is then unchanged). */
export type FolderResult<T> = { status: "ok"; value: T } | { status: FolderRefusal };

/** What a folder holds, itself and everything under it: the folders (itself included) and the documents. */
export interface SubtreeCount {
  folders: number;
  documents: number;
}

/**
 * The port of the personal folder tree. Every call names the owner; a folder of another owner is `not-found`. The depth is an
 * argument: a root folder is at depth 1, and a tree never goes deeper than `maxDepth` (the setting comes with the API slice).
 */
export interface FolderStore {
  create(input: {
    ownerId: string;
    parentId: string | null;
    name: string;
    maxDepth: number;
  }): Promise<FolderResult<FolderRecord>>;
  /** Moves a folder (its subtree with it) under another folder, or to the root with `null`. */
  move(ownerId: string, id: string, parentId: string | null, maxDepth: number): Promise<FolderResult<FolderRecord>>;
  /** Renames a folder; `name` is already normalised by the service (the table's CHECK refuses the rest). */
  rename(ownerId: string, id: string, name: string): Promise<FolderResult<FolderRecord>>;
  /** The folders directly under a folder (or the root), by name, at most `limit` (never an unbounded read). */
  listChildren(ownerId: string, parentId: string | null, limit?: number): Promise<FolderRecord[]>;
  find(ownerId: string, id: string): Promise<FolderRecord | null>;
  /** The folders above one (root first, itself not included), at most `limit`; empty at the root or when it is not the owner's. */
  ancestors(ownerId: string, id: string, limit: number): Promise<FolderRecord[]>;
  /** Moves a document into a folder (or the root with `null`) under the tree's lock. */
  moveDocument(ownerId: string, documentId: string, folderId: string | null): Promise<FolderResult<null>>;
  /** The folders (itself included) and documents of a subtree; `null` when the folder is not the owner's. */
  count(ownerId: string, id: string): Promise<SubtreeCount | null>;
  /**
   * Deletes a subtree only when its counts are still `expected`; else `changed` and nothing is deleted. Answers the ids of the
   * erased documents, so the caller destroys their bytes.
   */
  remove(ownerId: string, id: string, expected: SubtreeCount): Promise<FolderResult<{ documentIds: string[] }>>;
}
