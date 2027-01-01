import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createTestDatabase, endPool, type TestDatabase } from "@krizaka/db/testing";
import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { connectionOf } from "./connection";
import { integrationPools } from "./integration-pool";
import { migrateRelease, MIGRATIONS_DIR, readMigrations } from "./migrations";

const folderWith = (files: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), "kridoc-migrations-"));
  mkdirSync(dir, { recursive: true });
  for (const [name, sql] of Object.entries(files)) writeFileSync(join(dir, name), sql);
  return `${dir}/`;
};

describe("readMigrations", () => {
  it("reads the dated files in name order, the version being the name without .sql", async () => {
    const dir = folderWith({ "2026-12-01-b.sql": "SELECT 2", "2026-11-15-a.sql": "SELECT 1" });
    expect(await readMigrations(dir)).toEqual([
      { version: "2026-11-15-a", sql: "SELECT 1" },
      { version: "2026-12-01-b", sql: "SELECT 2" },
    ]);
  });
  it("refuses a file that is not YYYY-MM-DD-name.sql", async () => {
    await expect(readMigrations(folderWith({ "V1__x.sql": "", "2026-02-30-x.sql": "" }))).rejects.toThrow(
      /YYYY-MM-DD-name\.sql: 2026-02-30-x\.sql, V1__x\.sql/,
    );
  });
  it("finds Kridoc's own migrations, the first being the document metadata", async () => {
    expect((await readMigrations(MIGRATIONS_DIR))[0]?.version).toBe("2026-11-15-document-metadata");
  });
});

describe("migrateRelease", () => {
  it("no database, nothing to migrate", async () => {
    // The folder does not exist: nothing is read and nothing is opened.
    expect(await migrateRelease({}, "/nowhere/")).toBe(
      "db:migrate: DATABASE_URL is not set, there is no database to migrate",
    );
  });
  it("refuses a database turned on without its address: the new version would serve on an old schema", async () => {
    await expect(migrateRelease({ DATABASE_ENABLED: "on" })).rejects.toThrow(
      "the database is on and DATABASE_URL is not set",
    );
  });
});

/** The key-ownership migration on a real PostgreSQL, with rows from before it. Never skipped: without DATABASE_URL it fails. */
describe("the account-owner migration of the API keys", () => {
  const { poolOn, all } = integrationPools(process.env.DATABASE_URL);
  let testDatabase: TestDatabase;
  let pool: pg.Pool;
  const ADMIN = "00000000-0000-4000-8000-0000000000a1";
  const CLIENT = "00000000-0000-4000-8000-0000000000c1";
  const KEY = "00000000-0000-4000-8000-0000000000e1";
  const BEFORE = "2026-12-10-api-keys-account-owner";

  beforeAll(async () => {
    testDatabase = await createTestDatabase({
      prefix: "kridoc",
      connect: (database) => connectionOf(poolOn(database)),
      migrate: async () => {},
    });
    pool = poolOn(testDatabase.name);
    const files = await readMigrations(MIGRATIONS_DIR);
    for (const m of files.filter((x) => x.version < BEFORE)) await pool.query(m.sql);
    await pool.query(
      `INSERT INTO account (id, email, password_hash, role) VALUES ($1, 'admin@example.com', 'x', 'ADMIN'), ($2, 'user@example.com', 'x', 'USER')`,
      [ADMIN, "00000000-0000-4000-8000-0000000000a2"],
    );
    await pool.query(
      `INSERT INTO storage_client (id, product, tenant_id, token_hash, scopes, created_at)
       VALUES ($1, 'verikora', 'verikora-test', repeat('a', 64), ARRAY['put'], now())`,
      [CLIENT],
    );
    await pool.query(
      `INSERT INTO api_keys (id, owner_id, name, public_id, secret_hash, scopes, created_at)
       VALUES ($1, $2, 'verikora', '0123456789ab', repeat('b', 64), ARRAY['put'], now())`,
      [KEY, CLIENT],
    );
    const migration = files.find((x) => x.version === BEFORE);
    await pool.query(migration!.sql);
  });

  afterAll(async () => {
    for (const made of all()) await endPool(made);
    await testDatabase?.drop();
  });

  it("attaches the existing client and its key to the bootstrap admin account", async () => {
    const client = await pool.query("SELECT account_id FROM storage_client WHERE id = $1", [CLIENT]);
    const key = await pool.query("SELECT owner_id FROM api_keys WHERE id = $1", [KEY]);
    expect(client.rows[0].account_id).toBe(ADMIN);
    expect(key.rows[0].owner_id).toBe(ADMIN);
  });

  it("makes the key follow its account: deleting the account deletes its keys", async () => {
    await pool.query("DELETE FROM storage_client");
    await pool.query("DELETE FROM account WHERE id = $1", [ADMIN]);
    expect((await pool.query("SELECT 1 FROM api_keys")).rowCount).toBe(0);
  });
});
