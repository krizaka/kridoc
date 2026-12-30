import { afterEach, describe, expect, it, vi } from "vitest";

import setup from "@/e2e/database.setup.mts";
import { localDatabase } from "@/e2e/local-database.mts";

const REMOTE = "postgres://demo@db.example.com:5432/postgres";

describe("the database of the journeys and of the recorder", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("a database on another machine is refused", () => {
    for (const elsewhere of [
      REMOTE,
      "postgres://demo@10.0.0.4/postgres",
      "postgres://demo@localhost.example.com/postgres",
      // The driver follows `host`, not the address before it.
      "postgres://demo@localhost/postgres?host=db.example.com",
      "postgres:///postgres",
    ])
      expect(() => localDatabase(elsewhere), elsewhere).toThrow("not on this machine");
    expect(() => localDatabase("")).toThrow("not set");
    expect(() => localDatabase("somewhere")).toThrow("not an address");
  });

  it("a refusal never writes the address, which holds a password", () => {
    expect(() => localDatabase("postgres://demo:hidden-word@db.example.com/x")).not.toThrow("hidden-word");
  });

  it("a database on this machine is accepted", () => {
    for (const here of ["localhost:5432", "127.0.0.1:55432", "[::1]:5432"])
      expect(localDatabase(`postgres://demo@${here}/postgres`).pathname).toBe("/postgres");
  });

  it("the set-up that drops the database refuses before it connects", async () => {
    vi.stubEnv("DATABASE_URL", REMOTE);
    await expect(setup()).rejects.toThrow("not on this machine");
  });
});
