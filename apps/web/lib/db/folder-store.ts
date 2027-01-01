import { type Connect, type Query, transaction } from "@krizaka/db";

import {
  FOLDER_LIST_LIMIT,
  type FolderRecord,
  type FolderResult,
  type FolderStore,
  type SubtreeCount,
} from "@/lib/storage/folder-port";

interface Row {
  id: string;
  owner_id: string;
  parent_id: string | null;
  name: string;
  created_at: Date;
  updated_at: Date;
}

const COLUMNS = "id, owner_id, parent_id, name, created_at, updated_at";

const recordOf = (row: Row): FolderRecord => ({
  id: row.id,
  ownerId: row.owner_id,
  parentId: row.parent_id,
  name: row.name,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

// @fixed: PostgreSQL's SQLSTATE for a foreign-key violation (an owner or a parent that is no longer there)
const FOREIGN_KEY_VIOLATION = "23503";

/** A write that hit a foreign key (the owner's account or the parent folder is gone) is a folder not found, never a 500. */
async function orNotFound<T>(work: Promise<FolderResult<T>>): Promise<FolderResult<T>> {
  try {
    return await work;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === FOREIGN_KEY_VIOLATION)
      return { status: "not-found" };
    throw error;
  }
}

const ok = <T>(value: T): FolderResult<T> => ({ status: "ok", value });

/** A folder and everything under it: the one subtree every count and delete walks (the tree has no loop, so the walk ends). */
const SUBTREE = `WITH RECURSIVE sub(id) AS (
  SELECT id FROM folder WHERE owner_id = $1 AND id = $2
  UNION ALL
  SELECT f.id FROM folder f JOIN sub ON f.parent_id = sub.id WHERE f.owner_id = $1
)`;

/** One writer per account's tree at a time: every write that changes its shape takes this first, and releases it at commit. */
async function lockTree(run: Query, ownerId: string): Promise<void> {
  await run(`SELECT pg_advisory_xact_lock(hashtextextended('kridoc.folder-tree:' || $1::text, 0))`, [ownerId]);
}

/** The chain from a folder up to the root (itself first), at most `bound` long; empty when the folder is not the owner's. */
async function chainUp(run: Query, ownerId: string, id: string, bound: number): Promise<string[]> {
  const rows = await run<{ id: string }>(
    `WITH RECURSIVE up(id, parent_id, level) AS (
       SELECT id, parent_id, 1 FROM folder WHERE owner_id = $1 AND id = $2
       UNION ALL
       SELECT f.id, f.parent_id, up.level + 1 FROM folder f JOIN up ON f.id = up.parent_id WHERE f.owner_id = $1 AND up.level < $3
     )
     SELECT id FROM up ORDER BY level`,
    [ownerId, id, bound],
  );
  return rows.map((row) => row.id);
}

/** How many levels a folder's subtree has, itself included, counting at most `bound`. */
async function heightOf(run: Query, ownerId: string, id: string, bound: number): Promise<number> {
  const [row] = await run<{ height: number }>(
    `WITH RECURSIVE down(id, level) AS (
       SELECT id, 1 FROM folder WHERE owner_id = $1 AND id = $2
       UNION ALL
       SELECT f.id, down.level + 1 FROM folder f JOIN down ON f.parent_id = down.id WHERE f.owner_id = $1 AND down.level < $3
     )
     SELECT COALESCE(max(level), 0)::int AS height FROM down`,
    [ownerId, id, bound],
  );
  return row?.height ?? 0;
}

/** The depth a folder would have under `parentId` (0 at the root), or `not-found` when the parent is not the owner's. */
async function depthUnder(run: Query, ownerId: string, parentId: string | null, maxDepth: number) {
  if (parentId === null) return { chain: [] as string[] };
  const chain = await chainUp(run, ownerId, parentId, maxDepth + 1);
  return chain.length === 0 ? null : { chain };
}

async function createIn(
  run: Query,
  input: { ownerId: string; parentId: string | null; name: string; maxDepth: number },
): Promise<FolderResult<FolderRecord>> {
  await lockTree(run, input.ownerId);
  const parent = await depthUnder(run, input.ownerId, input.parentId, input.maxDepth);
  if (!parent) return { status: "not-found" };
  if (parent.chain.length + 1 > input.maxDepth) return { status: "too-deep" };
  const [row] = await run<Row>(
    `INSERT INTO folder (owner_id, parent_id, name) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
    [input.ownerId, input.parentId, input.name],
  );
  return ok(recordOf(row!));
}

async function moveIn(
  run: Query,
  ownerId: string,
  id: string,
  parentId: string | null,
  maxDepth: number,
): Promise<FolderResult<FolderRecord>> {
  await lockTree(run, ownerId);
  const [moved] = await run<Row>(`SELECT ${COLUMNS} FROM folder WHERE owner_id = $1 AND id = $2`, [ownerId, id]);
  if (!moved) return { status: "not-found" };
  const target = await depthUnder(run, ownerId, parentId, maxDepth);
  if (!target) return { status: "not-found" };
  if (target.chain.includes(id)) return { status: "cycle" };
  const height = await heightOf(run, ownerId, id, maxDepth + 1);
  if (target.chain.length + height > maxDepth) return { status: "too-deep" };
  const [row] = await run<Row>(
    `UPDATE folder SET parent_id = $3, updated_at = now() WHERE owner_id = $1 AND id = $2 RETURNING ${COLUMNS}`,
    [ownerId, id, parentId],
  );
  return ok(recordOf(row!));
}

async function countIn(run: Query, ownerId: string, id: string): Promise<SubtreeCount | null> {
  const [row] = await run<{ folders: number; documents: number }>(
    `${SUBTREE}
     SELECT (SELECT count(*) FROM sub)::int AS folders,
            (SELECT count(*) FROM document d WHERE d.owner_id = $1 AND d.folder_id IN (SELECT id FROM sub))::int AS documents`,
    [ownerId, id],
  );
  return row && row.folders > 0 ? { folders: row.folders, documents: row.documents } : null;
}

async function removeIn(
  run: Query,
  ownerId: string,
  id: string,
  expected: SubtreeCount,
): Promise<FolderResult<{ documentIds: string[] }>> {
  await lockTree(run, ownerId);
  await run(`${SUBTREE} SELECT id FROM folder WHERE id IN (SELECT id FROM sub) FOR UPDATE`, [ownerId, id]);
  const now = await countIn(run, ownerId, id);
  if (!now) return { status: "not-found" };
  if (now.folders !== expected.folders || now.documents !== expected.documents) return { status: "changed" };
  const erased = await run<{ id: string }>(
    `${SUBTREE},
     gone AS (DELETE FROM document WHERE owner_id = $1 AND folder_id IN (SELECT id FROM sub) RETURNING id),
     emptied AS (DELETE FROM folder WHERE owner_id = $1 AND id IN (SELECT id FROM sub) RETURNING id)
     SELECT id FROM gone`,
    [ownerId, id],
  );
  return ok({ documentIds: erased.map((row) => row.id) });
}

async function moveDocumentIn(
  run: Query,
  ownerId: string,
  documentId: string,
  folderId: string | null,
): Promise<FolderResult<null>> {
  await lockTree(run, ownerId);
  if (folderId !== null) {
    const found = await run(`SELECT 1 FROM folder WHERE owner_id = $1 AND id = $2`, [ownerId, folderId]);
    if (found.length === 0) return { status: "not-found" };
  }
  const moved = await run(`UPDATE document SET folder_id = $3 WHERE owner_id = $1 AND id = $2 RETURNING id`, [
    ownerId,
    documentId,
    folderId,
  ]);
  return moved.length > 0 ? ok(null) : { status: "not-found" };
}

/** The PostgreSQL adapter of the folder port: every query is on one owner, every write is one transaction under the tree's lock. */
export function createFolderStore(connect: Connect): FolderStore {
  const within = <T>(work: (run: Query) => Promise<T>) => transaction(connect, work);
  return {
    create: (input) => orNotFound(within((run) => createIn(run, input))),
    move: (ownerId, id, parentId, maxDepth) =>
      orNotFound(within((run) => moveIn(run, ownerId, id, parentId, maxDepth))),
    rename: (ownerId, id, name) =>
      orNotFound(
        within(async (run) => {
          await lockTree(run, ownerId);
          const [row] = await run<Row>(
            `UPDATE folder SET name = $3, updated_at = now() WHERE owner_id = $1 AND id = $2 RETURNING ${COLUMNS}`,
            [ownerId, id, name],
          );
          return row ? ok(recordOf(row)) : { status: "not-found" };
        }),
      ),
    listChildren: (ownerId, parentId, limit = FOLDER_LIST_LIMIT.default) =>
      within(async (run) => {
        const bounded = Math.min(Math.max(1, Math.trunc(limit)), FOLDER_LIST_LIMIT.max);
        // Two forms, not `IS NOT DISTINCT FROM`: only `=` and `IS NULL` use the children index.
        const rows =
          parentId === null
            ? await run<Row>(
                `SELECT ${COLUMNS} FROM folder WHERE owner_id = $1 AND parent_id IS NULL ORDER BY lower(name), id LIMIT $2`,
                [ownerId, bounded],
              )
            : await run<Row>(
                `SELECT ${COLUMNS} FROM folder WHERE owner_id = $1 AND parent_id = $2 ORDER BY lower(name), id LIMIT $3`,
                [ownerId, parentId, bounded],
              );
        return rows.map(recordOf);
      }),
    ancestors: (ownerId, id, limit) =>
      within(async (run) => {
        const rows = await run<Row>(
          `WITH RECURSIVE up(id, parent_id, level) AS (
             SELECT id, parent_id, 1 FROM folder WHERE owner_id = $1 AND id = $2
             UNION ALL
             SELECT f.id, f.parent_id, up.level + 1 FROM folder f JOIN up ON f.id = up.parent_id WHERE f.owner_id = $1 AND up.level <= $3
           )
           SELECT f.id, f.owner_id, f.parent_id, f.name, f.created_at, f.updated_at FROM up JOIN folder f ON f.id = up.id WHERE up.level > 1 ORDER BY up.level DESC`,
          [ownerId, id, limit],
        );
        return rows.map(recordOf);
      }),
    find: (ownerId, id) =>
      within(async (run) => {
        const [row] = await run<Row>(`SELECT ${COLUMNS} FROM folder WHERE owner_id = $1 AND id = $2`, [ownerId, id]);
        return row ? recordOf(row) : null;
      }),
    moveDocument: (ownerId, documentId, folderId) =>
      within((run) => moveDocumentIn(run, ownerId, documentId, folderId)),
    count: (ownerId, id) => within((run) => countIn(run, ownerId, id)),
    remove: (ownerId, id, expected) => within((run) => removeIn(run, ownerId, id, expected)),
  };
}
