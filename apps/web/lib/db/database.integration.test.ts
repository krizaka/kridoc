import { cpSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createTestDatabase, endPool, type TestDatabase } from "@krizaka/db/testing";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { DocumentStore } from "@/lib/storage/document-port";

import { connectionOf } from "./connection";
import { createDocumentStore, LIST_LIMIT } from "./document-store";
import { integrationPools } from "./integration-pool";
import { migrateDatabase, migrateRelease, MIGRATIONS_DIR } from "./migrations";

/**
 * The SQL against a real PostgreSQL (CI's service container; locally a throwaway one, `DATABASE_URL=… pnpm test`). Never skipped:
 * without DATABASE_URL the file fails, it does not pass by doing nothing.
 */
const url = process.env.DATABASE_URL;

const OWNER = "00000000-0000-4000-8000-000000000001";
const STRANGER = "00000000-0000-4000-8000-000000000002";
const FILE = { title: "Lease", mediaType: "application/pdf", sizeBytes: 1234 };

describe("Kridoc's database", () => {
  const { poolOn, all } = integrationPools(url);
  let testDatabase: TestDatabase;
  let pool: pg.Pool;
  let store: DocumentStore;
  let connect: () => ReturnType<typeof connectionOf>;

  beforeAll(async () => {
    testDatabase = await createTestDatabase({
      prefix: "kridoc",
      connect: (database) => connectionOf(poolOn(database)),
      migrate: async (open) => {
        await migrateDatabase(open);
      },
    });
    pool = poolOn(testDatabase.name);
    connect = () => connectionOf(pool);
    store = createDocumentStore(async (text, values = []) => (await pool.query(text, values)).rows);
    // A document belongs to an account (the foreign key of 2026-11-16-accounts-sessions): the two owners of these tests have one.
    await pool.query(
      `INSERT INTO account (id, email, password_hash) VALUES ($1, 'owner@example.com', 'x'), ($2, 'stranger@example.com', 'x')`,
      [OWNER, STRANGER],
    );
  });

  afterAll(async () => {
    for (const made of all()) await endPool(made);
    await testDatabase?.drop();
  });

  it("migrates once, idempotently", async () => {
    expect(await migrateDatabase(connect)).toEqual([]);
  });

  it("stores a document's metadata and reads it back for its owner", async () => {
    const added = await store.add({ ownerId: OWNER, ...FILE });
    expect(added).toMatchObject({ ownerId: OWNER, ...FILE });
    expect(await store.findForOwner(OWNER, added.id)).toEqual(added);
  });

  it("never gives a document to another owner", async () => {
    const added = await store.add({ ownerId: OWNER, ...FILE });
    expect(await store.findForOwner(STRANGER, added.id)).toBeNull();
    expect(await store.listByOwner(STRANGER)).toEqual([]);
  });

  it("lists the owner's documents newest first, within the bound", async () => {
    for (let i = 0; i < 3; i++) await store.add({ ownerId: STRANGER, ...FILE, title: `Doc ${i}` });
    const listed = await store.listByOwner(STRANGER);
    expect(listed.map((d) => d.title)).toEqual(["Doc 2", "Doc 1", "Doc 0"]);
    expect(await store.listByOwner(STRANGER, 2)).toHaveLength(2);
    expect(LIST_LIMIT.max).toBeGreaterThan(LIST_LIMIT.default);
  });

  it("refuses a document whose owner has no account", async () => {
    await expect(store.add({ ownerId: "00000000-0000-4000-8000-0000000000ff", ...FILE })).rejects.toThrow();
  });

  it("keeps the id the caller chose (the key of the bytes is made from it first)", async () => {
    const id = "00000000-0000-4000-8000-0000000000c1";
    expect((await store.add({ id, ownerId: OWNER, ...FILE })).id).toBe(id);
    await expect(store.add({ id, ownerId: OWNER, ...FILE })).rejects.toThrow();
  });

  it("removes a document for its owner only", async () => {
    const added = await store.add({ ownerId: OWNER, ...FILE });
    expect(await store.removeForOwner(STRANGER, added.id)).toBe(false);
    expect(await store.findForOwner(OWNER, added.id)).toEqual(added);
    expect(await store.removeForOwner(OWNER, added.id)).toBe(true);
    expect(await store.findForOwner(OWNER, added.id)).toBeNull();
    expect(await store.removeForOwner(OWNER, added.id)).toBe(false);
  });

  it("refuses what the schema forbids", async () => {
    await expect(store.add({ ownerId: OWNER, ...FILE, title: "" })).rejects.toThrow();
    await expect(store.add({ ownerId: OWNER, ...FILE, sizeBytes: -1 })).rejects.toThrow();
  });
});

/** A release on a database that already holds documents: what the deploy's `db:migrate` does (krizaka-internal#8745). */
describe("a release on a database in service", () => {
  const { poolOn, all } = integrationPools(url);
  const names = readdirSync(MIGRATIONS_DIR).sort((a, b) => a.localeCompare(b));
  /** The version before the folders (2026-12-30-folder-tree), the last schema a running Kridoc could have. */
  const EARLIER = names.filter((name) => name < "2026-12-30");
  const LATER = names.filter((name) => name >= "2026-12-30").map((name) => name.slice(0, -".sql".length));
  let testDatabase: TestDatabase;
  let pool: pg.Pool;
  let target: string;

  const folderOf = (files: readonly string[], extra: Record<string, string> = {}) => {
    const dir = mkdtempSync(join(tmpdir(), "kridoc-release-"));
    for (const name of files) cpSync(join(MIGRATIONS_DIR, name), join(dir, name));
    for (const [name, sql] of Object.entries(extra)) writeFileSync(join(dir, name), sql);
    return dir;
  };
  const rows = async (sql: string) => (await pool.query(sql)).rows;
  const DOCUMENTS = "SELECT id, owner_id, title, media_type, size_bytes, created_at FROM document ORDER BY title";
  const VERSIONS = "SELECT version FROM schema_migrations ORDER BY version";
  /** The insert of the version in service before this release: it does not know the folders. */
  const addAsBefore = (title: string) =>
    pool.query("INSERT INTO document (owner_id, title, media_type, size_bytes) VALUES ($1, $2, 'application/pdf', 1)", [
      OWNER,
      title,
    ]);

  beforeAll(async () => {
    testDatabase = await createTestDatabase({
      prefix: "kridoc",
      connect: (database) => connectionOf(poolOn(database)),
      migrate: async (open) => {
        await migrateDatabase(open, folderOf(EARLIER));
      },
    });
    pool = poolOn(testDatabase.name);
    const address = new URL(url!);
    address.pathname = `/${testDatabase.name}`;
    target = address.toString();
    await pool.query("INSERT INTO account (id, email, password_hash) VALUES ($1, 'owner@example.com', 'x')", [OWNER]);
    for (const title of ["Lease", "Minutes", "Quote"]) await addAsBefore(title);
  });

  afterAll(async () => {
    for (const made of all()) await endPool(made);
    await testDatabase?.drop();
  });

  it("a failed migration changes nothing", async () => {
    const before = { documents: await rows(DOCUMENTS), versions: await rows(VERSIONS) };
    const broken = folderOf(EARLIER, {
      "2026-12-29-broken.sql":
        "ALTER TABLE document ADD COLUMN half text; UPDATE document SET title = 'x'; SELECT 1 / 0;",
    });
    await expect(migrateRelease({ DATABASE_URL: target }, broken)).rejects.toThrow(
      /^stopped at 2026-12-29-broken, .*\(22012\)$/,
    );
    expect({ documents: await rows(DOCUMENTS), versions: await rows(VERSIONS) }).toEqual(before);
    expect(
      await rows("SELECT 1 FROM information_schema.columns WHERE table_name = 'document' AND column_name = 'half'"),
    ).toEqual([]);
  });

  it("a connection lost on the way is an answer, not a crash", async () => {
    const dir = folderOf(EARLIER, { "2026-12-29-lost.sql": "SELECT pg_terminate_backend(pg_backend_pid());" });
    await expect(migrateRelease({ DATABASE_URL: target }, dir)).rejects.toThrow(/^stopped at 2026-12-29-lost/);
  });

  it("a later version keeps the rows", async () => {
    const before = await rows(DOCUMENTS);
    expect(before).toHaveLength(3);
    expect(await migrateRelease({ DATABASE_URL: target })).toBe(`db:migrate: applied ${LATER.join(", ")}`);
    expect(await rows(DOCUMENTS)).toEqual(before);
    expect(await migrateRelease({ DATABASE_URL: target })).toBe("db:migrate: the schema is up to date");
  });

  it("the version before still writes on the new schema, so a release can go back", async () => {
    await addAsBefore("Written by the version before");
    expect(await rows("SELECT folder_id FROM document WHERE title LIKE 'Written%'")).toEqual([{ folder_id: null }]);
  });
});
