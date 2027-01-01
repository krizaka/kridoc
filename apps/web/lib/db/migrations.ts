import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { type Connect, migrate, type ProductMigration } from "@krizaka/db";
import { isIsoDate, isSlug } from "@krizaka/time";
import pg from "pg";

import { connectionOf } from "./connection";
import { type DatabaseEnv, poolConfig } from "./pool-config";

/** The dated files of Kridoc's schema, applied once each and in name order (skill krizaka-sql). */
export const MIGRATIONS_DIR = fileURLToPath(new URL("../../../../infra/migrations/", import.meta.url));

// @fixed: the advisory-lock key every instance takes while migrating; changing it would let two instances migrate at once
export const MIGRATION_LOCK_KEY = 73717;

const DATE_LENGTH = "YYYY-MM-DD".length;

/** `YYYY-MM-DD-name.sql`: a real calendar date, then a slug. */
const isMigrationName = (name: string): boolean =>
  name.endsWith(".sql") &&
  isIsoDate(name.slice(0, DATE_LENGTH)) &&
  name[DATE_LENGTH] === "-" &&
  isSlug(name.slice(DATE_LENGTH + 1, -".sql".length));

/** The migrations of a folder as the runner takes them (version = file name without `.sql`); a file that is not `YYYY-MM-DD-name.sql` is refused. */
export async function readMigrations(dir: string = MIGRATIONS_DIR): Promise<ProductMigration[]> {
  const files = (await readdir(dir)).filter((name) => !name.startsWith("."));
  const bad = files.filter((name) => !isMigrationName(name));
  if (bad.length > 0) {
    throw new Error(`migration files must be named YYYY-MM-DD-name.sql: ${bad.join(", ")}`);
  }
  files.sort((a, b) => a.localeCompare(b));
  return Promise.all(
    files.map(async (name) => ({
      version: name.slice(0, -".sql".length),
      sql: await readFile(join(dir, name), "utf8"),
    })),
  );
}

// @fixed: how long a release waits for a table or for another release before it gives up, a technical bound: past it the deploy
// stops and the version in service keeps answering, instead of its queries queueing behind a schema change
const LOCK_TIMEOUT_MS = 30_000;

/** What stopped a release. The message carries the database's code only: its own text may quote a row or the connection. */
export class MigrationError extends Error {
  constructor(what: string, cause?: unknown) {
    const code = cause instanceof Error && "code" in cause ? ` (${String(cause.code)})` : "";
    super(`${what}${code}`, { cause });
    this.name = "MigrationError";
  }
}

/** Applies the migrations not applied yet, one transaction each, under an advisory lock; returns the versions applied now. */
export async function migrateDatabase(connect: Connect, dir?: string): Promise<string[]> {
  const applied: string[] = [];
  for (const migration of await readMigrations(dir)) {
    try {
      applied.push(...(await migrate(connect, [migration], { lockKey: MIGRATION_LOCK_KEY })));
    } catch (error) {
      throw new MigrationError(
        `stopped at ${migration.version}, which left no change; the files before it are applied`,
        error,
      );
    }
  }
  return applied;
}

/** What a release needs of the environment: the database, and whether the app is about to use it. */
export type ReleaseEnv = DatabaseEnv & { DATABASE_ENABLED?: "on" | "off" };

/** What a release does to its database, as one line for the deploy's log: migrate in place, or nothing when there is no database. */
export async function migrateRelease(env: ReleaseEnv, dir?: string): Promise<string> {
  if (!env.DATABASE_URL) {
    if (env.DATABASE_ENABLED === "on") throw new MigrationError("the database is on and DATABASE_URL is not set");
    return "db:migrate: DATABASE_URL is not set, there is no database to migrate";
  }
  const pool = new pg.Pool({ ...poolConfig(env), lock_timeout: LOCK_TIMEOUT_MS });
  // A lost connection also rejects the query under way, which is what is reported. Unheard, the event would end the process first.
  const heard = () => undefined;
  pool.on("error", heard);
  pool.on("connect", (client) => client.on("error", heard));
  try {
    await pool.query("SELECT 1").catch((error: unknown) => {
      throw new MigrationError("the database does not answer, nothing was changed", error);
    });
    const applied = await migrateDatabase(() => connectionOf(pool), dir);
    return applied.length === 0 ? "db:migrate: the schema is up to date" : `db:migrate: applied ${applied.join(", ")}`;
  } finally {
    await pool.end();
  }
}
