import type { Query } from "@krizaka/db";
import { createTestDatabase, endPool, type TestDatabase } from "@krizaka/db/testing";
import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { FolderRecord, FolderStore } from "@/lib/storage/folder-port";
import { folderStoreContract } from "@/lib/storage/folder-store.contract";

import { connectionOf } from "./connection";
import { createDocumentStore } from "./document-store";
import { createFolderStore } from "./folder-store";
import { integrationPools } from "./integration-pool";
import { migrateDatabase, MIGRATIONS_DIR, readMigrations } from "./migrations";

/** The folder tree against a real PostgreSQL. Never skipped: without DATABASE_URL the file fails. */

const ANNA = "00000000-0000-4000-8000-0000000000b1";
const BORIS = "00000000-0000-4000-8000-0000000000b2";
const FILE = { title: "Lease", mediaType: "application/pdf", sizeBytes: 1234 };
const MAX = 5;
const TREE_MIGRATION = "2026-12-30-folder-tree";

const created = async (store: FolderStore, ownerId: string, name: string, parentId: string | null = null) => {
  const result = await store.create({ ownerId, parentId, name, maxDepth: MAX });
  if (result.status !== "ok") throw new Error(`could not create ${name}: ${result.status}`);
  return result.value;
};
const parentsOf = async (pool: pg.Pool) =>
  (
    await pool.query<{ name: string; parent: string | null }>(
      `SELECT f.name, p.name AS parent FROM folder f LEFT JOIN folder p ON p.id = f.parent_id ORDER BY f.name`,
    )
  ).rows;

describe("the migration of the folder tree, on a database that holds documents", () => {
  const { poolOn, all } = integrationPools(process.env.DATABASE_URL);
  let testDatabase: TestDatabase;
  let pool: pg.Pool;
  const DOCS = ["00000000-0000-4000-8000-0000000000d1", "00000000-0000-4000-8000-0000000000d2"];
  const DOCUMENT_COLUMNS = `SELECT id, owner_id, title, media_type, size_bytes, created_at FROM document ORDER BY id`;
  let before: unknown[];

  beforeAll(async () => {
    testDatabase = await createTestDatabase({
      prefix: "kridoc",
      connect: (database) => connectionOf(poolOn(database)),
      migrate: async () => {},
    });
    pool = poolOn(testDatabase.name);
    const files = await readMigrations(MIGRATIONS_DIR);
    for (const m of files.filter((x) => x.version < TREE_MIGRATION)) await pool.query(m.sql);
    await pool.query(`INSERT INTO account (id, email, password_hash) VALUES ($1, 'anna@example.com', 'x')`, [ANNA]);
    await pool.query(
      `INSERT INTO document (id, owner_id, title, media_type, size_bytes) VALUES ($1, $3, 'Lease', 'application/pdf', 10), ($2, $3, 'Tax', 'application/pdf', 20)`,
      [DOCS[0], DOCS[1], ANNA],
    );
    before = (await pool.query(DOCUMENT_COLUMNS)).rows;
    await pool.query(files.find((x) => x.version === TREE_MIGRATION)!.sql);
  });

  afterAll(async () => {
    for (const made of all()) await endPool(made);
    await testDatabase?.drop();
  });

  it("leaves every document at the root with its id, title, size and owner unchanged", async () => {
    expect((await pool.query(DOCUMENT_COLUMNS)).rows).toEqual(before);
    expect(before).toHaveLength(2);
    const placed = await pool.query(`SELECT folder_id FROM document`);
    expect(placed.rows.every((row) => row.folder_id === null)).toBe(true);
  });
});

describe("the folder tree", () => {
  const { poolOn, all } = integrationPools(process.env.DATABASE_URL);
  let testDatabase: TestDatabase;
  let pool: pg.Pool;
  let store: FolderStore;
  let query: Query;

  beforeAll(async () => {
    testDatabase = await createTestDatabase({
      prefix: "kridoc",
      connect: (database) => connectionOf(poolOn(database)),
      migrate: async (open) => {
        await migrateDatabase(open);
      },
    });
    pool = poolOn(testDatabase.name);
    store = createFolderStore(() => connectionOf(pool));
    query = async <T = Record<string, unknown>>(text: string, values: unknown[] = []) =>
      (await pool.query(text, values)).rows as T[];
    await pool.query(
      `INSERT INTO account (id, email, password_hash) VALUES ($1, 'anna@example.com', 'x'), ($2, 'boris@example.com', 'x')`,
      [ANNA, BORIS],
    );
  });

  afterAll(async () => {
    for (const made of all()) await endPool(made);
    await testDatabase?.drop();
  });

  it("refuses, even by plain SQL, a folder or a document under another account's folder", async () => {
    const annas = await created(store, ANNA, "Anna's");
    await expect(
      pool.query(`INSERT INTO folder (owner_id, parent_id, name) VALUES ($1, $2, 'Intruder')`, [BORIS, annas.id]),
    ).rejects.toThrow(/folder_parent_fk/);
    await expect(
      pool.query(
        `INSERT INTO document (owner_id, folder_id, title, media_type, size_bytes) VALUES ($1, $2, 'x', 'text/plain', 1)`,
        [BORIS, annas.id],
      ),
    ).rejects.toThrow(/document_folder_fk/);
    const documents = createDocumentStore(query);
    const own = await documents.add({ ownerId: BORIS, ...FILE });
    expect((await store.moveDocument(BORIS, own.id, annas.id)).status).toBe("not-found");
    expect((await store.create({ ownerId: BORIS, parentId: annas.id, name: "x", maxDepth: MAX })).status).toBe(
      "not-found",
    );
  });

  it("answers « cycle » when a folder is moved under itself or a descendant, and leaves the tree unchanged", async () => {
    const top = await created(store, ANNA, "cyc-top");
    const mid = await created(store, ANNA, "cyc-mid", top.id);
    const leaf = await created(store, ANNA, "cyc-leaf", mid.id);
    const tree = async () => (await parentsOf(pool)).filter((row) => row.name.startsWith("cyc-"));
    const snapshot = await tree();
    expect((await store.move(ANNA, top.id, top.id, MAX)).status).toBe("cycle");
    expect((await store.move(ANNA, top.id, leaf.id, MAX)).status).toBe("cycle");
    expect((await store.move(ANNA, mid.id, leaf.id, MAX)).status).toBe("cycle");
    expect(await tree()).toEqual(snapshot);
    expect((await store.move(ANNA, leaf.id, null, MAX)).status).toBe("ok");
  });

  it("answers « too deep » when a creation or a move passes the depth it is given, and changes nothing", async () => {
    let parent: FolderRecord | null = null;
    for (let level = 1; level <= 3; level++) parent = await created(store, ANNA, `deep-${level}`, parent?.id ?? null);
    const input = (maxDepth: number) => ({ ownerId: ANNA, parentId: parent!.id, name: "deep-x", maxDepth });
    expect((await store.create(input(3))).status).toBe("too-deep");
    expect((await store.create(input(4))).status).toBe("ok");
    const tall = await created(store, ANNA, "deep-tall");
    await created(store, ANNA, "deep-tall-child", tall.id);
    const snapshot = await parentsOf(pool);
    expect((await store.move(ANNA, tall.id, parent!.id, 4)).status).toBe("too-deep");
    expect(await parentsOf(pool)).toEqual(snapshot);
    expect((await store.move(ANNA, tall.id, parent!.id, 5)).status).toBe("ok");
  });

  it("applies one of two simultaneous moves that would make a loop, and the other answers « cycle »", async () => {
    for (let round = 0; round < 5; round++) {
      const a = await created(store, ANNA, `race-a-${round}`);
      const b = await created(store, ANNA, `race-b-${round}`);
      const results = await Promise.all([store.move(ANNA, a.id, b.id, MAX), store.move(ANNA, b.id, a.id, MAX)]);
      expect(results.map((r) => r.status).sort()).toEqual(["cycle", "ok"]);
      const loops = await pool.query(
        `SELECT 1 FROM folder x JOIN folder y ON x.parent_id = y.id AND y.parent_id = x.id`,
      );
      expect(loops.rowCount).toBe(0);
    }
  });

  it("counts a subtree's folders (itself included) and documents, and deletes nothing when the counts differ", async () => {
    const documents = createDocumentStore(query);
    const top = await created(store, ANNA, "del-top");
    const child = await created(store, ANNA, "del-child", top.id);
    const inTop = await documents.add({ ownerId: ANNA, ...FILE, folderId: top.id });
    const inChild = await documents.add({ ownerId: ANNA, ...FILE, folderId: child.id });
    expect(await store.count(ANNA, top.id)).toEqual({ folders: 2, documents: 2 });
    expect(await store.count(BORIS, top.id)).toBeNull();

    expect((await store.remove(ANNA, top.id, { folders: 2, documents: 1 })).status).toBe("changed");
    expect((await store.remove(ANNA, top.id, { folders: 1, documents: 2 })).status).toBe("changed");
    expect((await store.remove(BORIS, top.id, { folders: 2, documents: 2 })).status).toBe("not-found");
    expect(await store.count(ANNA, top.id)).toEqual({ folders: 2, documents: 2 });
    expect(await documents.listInFolder(ANNA, child.id)).toHaveLength(1);

    const erased = await store.remove(ANNA, top.id, { folders: 2, documents: 2 });
    expect(erased.status).toBe("ok");
    expect(erased.status === "ok" && erased.value.documentIds.sort()).toEqual([inTop.id, inChild.id].sort());
    expect(await store.find(ANNA, top.id)).toBeNull();
    expect(await documents.findForOwner(ANNA, inChild.id)).toBeNull();
  });

  it("lists a folder's children and documents, bounded, and moves a document", async () => {
    const documents = createDocumentStore(query);
    const box = await created(store, BORIS, "Box");
    await created(store, BORIS, "apple", box.id);
    await created(store, BORIS, "Banana", box.id);
    expect((await store.listChildren(BORIS, box.id)).map((f) => f.name)).toEqual(["apple", "Banana"]);
    expect(await store.listChildren(BORIS, box.id, 1)).toHaveLength(1);
    const doc = await documents.add({ ownerId: BORIS, ...FILE });
    expect((await store.moveDocument(BORIS, doc.id, box.id)).status).toBe("ok");
    expect((await documents.listInFolder(BORIS, box.id)).map((d) => d.id)).toEqual([doc.id]);
    expect((await store.moveDocument(BORIS, doc.id, null)).status).toBe("ok");
    expect((await documents.listInFolder(BORIS, null)).map((d) => d.id)).toContain(doc.id);
  });

  it("deletes an account whose documents sit in nested folders with its folders and documents, no foreign key refusing", async () => {
    const documents = createDocumentStore(query);
    const owner = "00000000-0000-4000-8000-0000000000b3";
    await pool.query(`INSERT INTO account (id, email, password_hash) VALUES ($1, 'carol@example.com', 'x')`, [owner]);
    const one = await created(store, owner, "one");
    const two = await created(store, owner, "two", one.id);
    const three = await created(store, owner, "three", two.id);
    await documents.add({ ownerId: owner, ...FILE, folderId: three.id });
    await documents.add({ ownerId: owner, ...FILE, folderId: one.id });
    await pool.query(`DELETE FROM account WHERE id = $1`, [owner]);
    expect((await pool.query(`SELECT 1 FROM folder WHERE owner_id = $1`, [owner])).rowCount).toBe(0);
    expect((await pool.query(`SELECT 1 FROM document WHERE owner_id = $1`, [owner])).rowCount).toBe(0);
  });
});

describe("the folder port contract on PostgreSQL", () => {
  const { poolOn, all } = integrationPools(process.env.DATABASE_URL);
  let testDatabase: TestDatabase;
  let pool: pg.Pool;

  beforeAll(async () => {
    testDatabase = await createTestDatabase({
      prefix: "kridoc",
      connect: (database) => connectionOf(poolOn(database)),
      migrate: async (open) => {
        await migrateDatabase(open);
      },
    });
    pool = poolOn(testDatabase.name);
  });

  afterAll(async () => {
    for (const made of all()) await endPool(made);
    await testDatabase?.drop();
  });

  it("answers not-found, never a raw error, when the owner has no account row (a foreign-key violation)", async () => {
    const ghost = "00000000-0000-4000-8000-0000000000ff";
    const store = createFolderStore(() => connectionOf(pool));
    expect((await store.create({ ownerId: ghost, parentId: null, name: "x", maxDepth: MAX })).status).toBe("not-found");
  });

  // Each case gets its own three accounts, so the cases never see each other's folders.
  let round = 0;
  folderStoreContract("PostgreSQL adapter", async () => {
    round += 1;
    const owners = [1, 2, 3].map((n) => `00000000-0000-4000-8000-${String(round).padStart(6, "0")}0000${n}0`) as [
      string,
      string,
      string,
    ];
    for (const [n, id] of owners.entries()) {
      await pool.query(`INSERT INTO account (id, email, password_hash) VALUES ($1, $2, 'x')`, [
        id,
        `contract-${round}-${n}@example.com`,
      ]);
    }
    const query: Query = async <T = Record<string, unknown>>(text: string, values: unknown[] = []) =>
      (await pool.query(text, values)).rows as T[];
    return { store: createFolderStore(() => connectionOf(pool)), documents: createDocumentStore(query), owners };
  });
});
