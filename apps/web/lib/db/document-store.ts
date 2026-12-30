import type { Query } from "@krizaka/db";

import type { DocumentRecord, DocumentStore } from "@/lib/storage/document-port";

// @fixed: the default and the ceiling of one page of documents, a technical bound of the read
export const LIST_LIMIT = { default: 50, max: 200 } as const;

interface Row {
  id: string;
  owner_id: string;
  title: string;
  media_type: string;
  size_bytes: string;
  created_at: Date;
  folder_id: string | null;
}

const COLUMNS = "id, owner_id, title, media_type, size_bytes, created_at, folder_id";

const recordOf = (row: Row): DocumentRecord => ({
  id: row.id,
  ownerId: row.owner_id,
  title: row.title,
  mediaType: row.media_type,
  sizeBytes: Number(row.size_bytes),
  createdAt: row.created_at,
  folderId: row.folder_id,
});

/** The PostgreSQL adapter of the port, on any `Query` (the pool, or the client of a transaction). */
export function createDocumentStore(query: Query): DocumentStore {
  return {
    async add(document) {
      const [row] = await query<Row>(
        `INSERT INTO document (id, owner_id, title, media_type, size_bytes, folder_id) VALUES (COALESCE($1::uuid, gen_random_uuid()), $2, $3, $4, $5, $6) RETURNING ${COLUMNS}`,
        [
          document.id ?? null,
          document.ownerId,
          document.title,
          document.mediaType,
          document.sizeBytes,
          document.folderId ?? null,
        ],
      );
      return recordOf(row!);
    },
    async listByOwner(ownerId, limit = LIST_LIMIT.default) {
      const bounded = Math.min(Math.max(1, Math.trunc(limit)), LIST_LIMIT.max);
      const rows = await query<Row>(
        `SELECT ${COLUMNS} FROM document WHERE owner_id = $1 ORDER BY created_at DESC, id LIMIT $2`,
        [ownerId, bounded],
      );
      return rows.map(recordOf);
    },
    async listInFolder(ownerId, folderId, limit = LIST_LIMIT.default) {
      const bounded = Math.min(Math.max(1, Math.trunc(limit)), LIST_LIMIT.max);
      const rows = await query<Row>(
        `SELECT ${COLUMNS} FROM document WHERE owner_id = $1 AND folder_id IS NOT DISTINCT FROM $2::uuid ORDER BY created_at DESC, id LIMIT $3`,
        [ownerId, folderId, bounded],
      );
      return rows.map(recordOf);
    },
    async moveForOwner(ownerId, id, folderId) {
      // The target must be the owner's folder: the composite foreign key refuses any other, this reads as `false` first.
      const rows = await query(
        `UPDATE document SET folder_id = $3 WHERE owner_id = $1 AND id = $2 AND ($3::uuid IS NULL OR EXISTS (SELECT 1 FROM folder WHERE owner_id = $1 AND id = $3)) RETURNING id`,
        [ownerId, id, folderId],
      );
      return rows.length > 0;
    },
    async findForOwner(ownerId, id) {
      const [row] = await query<Row>(`SELECT ${COLUMNS} FROM document WHERE owner_id = $1 AND id = $2`, [ownerId, id]);
      return row ? recordOf(row) : null;
    },
    async removeForOwner(ownerId, id) {
      const rows = await query(`DELETE FROM document WHERE owner_id = $1 AND id = $2 RETURNING id`, [ownerId, id]);
      return rows.length > 0;
    },
  };
}
