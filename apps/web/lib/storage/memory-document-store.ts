import type { DocumentRecord, DocumentStore, NewDocument } from "./document-port";

// @fixed: the date every in-memory row carries, so a test can compare whole records
const AT = new Date("2026-11-15T10:00:00Z");

/** The metadata port in memory (tests), with the same owner rule as the SQL adapter (lib/db/document-store.ts, tested on PostgreSQL). */
export function memoryDocumentStore(): DocumentStore & {
  failNextAdd(): void;
  all(): DocumentRecord[];
  drop(ids: readonly string[]): void;
  /** For the memory folder store only (the one door to move a document is `FolderStore.moveDocument`): sets the folder of a row. */
  place(id: string, folderId: string | null): void;
} {
  const rows = new Map<string, DocumentRecord>();
  let fail = false;
  return {
    all: () => [...rows.values()],
    place(id, folderId) {
      const row = rows.get(id);
      if (row) rows.set(id, { ...row, folderId });
    },
    drop(ids) {
      for (const id of ids) rows.delete(id);
    },
    failNextAdd: () => {
      fail = true;
    },
    async add(document: NewDocument) {
      if (fail) {
        fail = false;
        throw new Error("the database refused the insert");
      }
      const record = {
        ...document,
        id: document.id ?? `id-${rows.size}`,
        createdAt: AT,
        folderId: document.folderId ?? null,
      };
      rows.set(record.id, record);
      return record;
    },
    listByOwner: async (ownerId) => [...rows.values()].filter((r) => r.ownerId === ownerId),
    listInFolder: async (ownerId, folderId) =>
      [...rows.values()].filter((r) => r.ownerId === ownerId && r.folderId === folderId),
    findForOwner: async (ownerId, id) => (rows.get(id)?.ownerId === ownerId ? rows.get(id)! : null),
    async removeForOwner(ownerId, id) {
      if (rows.get(id)?.ownerId !== ownerId) return false;
      return rows.delete(id);
    },
  };
}
