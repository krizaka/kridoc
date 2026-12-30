import { decoyHash, hashPassword, verifyPassword } from "@krizaka/auth";
import { transaction as dbTransaction } from "@krizaka/db";
import { createTestDatabase, endPool, type TestDatabase } from "@krizaka/db/testing";
import { createLimiter, memoryLimitStore } from "@krizaka/rate-limit";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { connectionOf } from "@/lib/db/connection";
import { integrationPools } from "@/lib/db/integration-pool";
import { migrateDatabase } from "@/lib/db/migrations";

import { createAccountSessions } from "./account-sessions";
import { createAccountStore } from "./account-store";
import { type AuthServiceDeps, createAuthService, type PasswordAuditLine } from "./auth-service";
import { createPasswordReplacement } from "./password-replacement";

/** Changing the password of a signed-in account, on a real PostgreSQL. Never skipped: without DATABASE_URL the file fails. */
const url = process.env.DATABASE_URL;
const OLD = "the old long password";
const NEW = "the brand new long password";
const CALLER = { ip: "203.0.113.9", userAgent: "vitest" };
const EMAIL = "changer@example.com";

describe("a signed-in account changes its password", () => {
  const { poolOn, all } = integrationPools(url);
  let testDatabase: TestDatabase;
  let pool: pg.Pool;
  const audit: PasswordAuditLine[] = [];

  const query = async <T = Record<string, unknown>>(text: string, values: unknown[] = []) =>
    (await pool.query(text, values)).rows as T[];

  const build = (overrides: Partial<AuthServiceDeps> = {}) => {
    const clock = { now: () => new Date("2026-12-22T12:00:00Z") };
    const sessions = createAccountSessions({ query, clock, secret: () => "s".repeat(32), sessionDays: 14 });
    const service = createAuthService({
      accounts: createAccountStore(query),
      limiter: createLimiter({
        store: memoryLimitStore(),
        clock,
        limits: {
          signIn: { perIp: 100, perSubject: 100, windowSeconds: 900 },
          signUp: { perIp: 100, windowSeconds: 3600 },
          passwordChange: { perIp: 100, perSubject: 3, windowSeconds: 900 },
        },
      }),
      hash: hashPassword,
      verify: verifyPassword,
      decoy: decoyHash,
      openSession: (id, caller) => sessions.create(id, caller),
      closeSession: (token) => sessions.revoke(token),
      replacePassword: createPasswordReplacement({
        transaction: (work) => dbTransaction(() => connectionOf(pool), work),
        sessionsOn: (run) =>
          createAccountSessions({ query: run, clock, secret: () => "s".repeat(32), sessionDays: 14 }),
      }),
      audit: (line) => void audit.push(line),
      signupOpen: false,
      maxFailedSignIns: 50,
      ...overrides,
    });
    return { service, sessions };
  };

  const freshAccount = async (email: string) => {
    await createAccountStore(query).create({ email, passwordHash: await hashPassword(OLD), locale: "en" });
  };

  beforeAll(async () => {
    testDatabase = await createTestDatabase({
      prefix: "kridoc_pwd",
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

  it("changes the password and keeps only the current session", async () => {
    await freshAccount(EMAIL);
    const { service, sessions } = build();
    const here = await service.signIn({ email: EMAIL, password: OLD }, CALLER);
    const elsewhere = await service.signIn({ email: EMAIL, password: OLD }, CALLER);

    await service.changePassword(
      { current: OLD, next: NEW },
      { accountId: here.account.id, token: here.token, caller: CALLER },
    );

    expect(await sessions.resolve(here.token)).not.toBeNull();
    expect(await sessions.resolve(elsewhere.token)).toBeNull();
    await expect(service.signIn({ email: EMAIL, password: OLD }, CALLER)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    expect((await service.signIn({ email: EMAIL, password: NEW }, CALLER)).account.email).toBe(EMAIL);
  });

  it("refuses a wrong current password and a weak new one", async () => {
    await freshAccount("weak@example.com");
    const { service, sessions } = build();
    const here = await service.signIn({ email: "weak@example.com", password: OLD }, CALLER);
    const other = await service.signIn({ email: "weak@example.com", password: OLD }, CALLER);
    const context = { accountId: here.account.id, token: here.token, caller: CALLER };
    const before = await query<{ password_hash: string }>("SELECT password_hash FROM account WHERE id = $1", [
      here.account.id,
    ]);

    await expect(service.changePassword({ current: "not the password", next: NEW }, context)).rejects.toMatchObject({
      code: "CURRENT_PASSWORD_WRONG",
    });
    await expect(service.changePassword({ current: OLD, next: "short" }, context)).rejects.toMatchObject({
      code: "PASSWORD_TOO_SHORT",
    });

    const after = await query<{ password_hash: string }>("SELECT password_hash FROM account WHERE id = $1", [
      here.account.id,
    ]);
    expect(after).toEqual(before);
    expect(await sessions.resolve(other.token)).not.toBeNull();
    // Two refusals counted: a third try is the last allowed, the fourth is limited even with the right words.
    await expect(service.changePassword({ current: "nope nope nope", next: NEW }, context)).rejects.toMatchObject({
      code: "CURRENT_PASSWORD_WRONG",
    });
    await expect(service.changePassword({ current: OLD, next: NEW }, context)).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
  });

  it("the audit line carries no secret", async () => {
    await freshAccount("audit@example.com");
    audit.length = 0;
    const { service } = build();
    const here = await service.signIn({ email: "audit@example.com", password: OLD }, CALLER);
    const context = { accountId: here.account.id, token: here.token, caller: CALLER };
    await expect(service.changePassword({ current: "wrong wrong wrong", next: NEW }, context)).rejects.toThrow();
    await service.changePassword({ current: OLD, next: NEW }, context);

    expect(audit.map((line) => line.action)).toEqual(["account.password.refused", "account.password.changed"]);
    const written = JSON.stringify(audit);
    const [row] = await query<{ password_hash: string }>("SELECT password_hash FROM account WHERE id = $1", [
      here.account.id,
    ]);
    for (const secret of [OLD, NEW, "wrong wrong wrong", row!.password_hash]) expect(written).not.toContain(secret);
  });

  it("keeps the old hash and both sessions when closing the others fails", async () => {
    await freshAccount("atomic@example.com");
    const { service, sessions } = build();
    const here = await service.signIn({ email: "atomic@example.com", password: OLD }, CALLER);
    const other = await service.signIn({ email: "atomic@example.com", password: OLD }, CALLER);
    const hashOf = async () =>
      (await query<{ password_hash: string }>("SELECT password_hash FROM account WHERE id = $1", [here.account.id]))[0]!
        .password_hash;
    const before = await hashOf();
    const failing = build({
      replacePassword: createPasswordReplacement({
        transaction: (work) => dbTransaction(() => connectionOf(pool), work),
        sessionsOn: () => ({
          revokeOthers: async () => {
            throw new Error("closing failed");
          },
        }),
      }),
    }).service;

    await expect(
      failing.changePassword(
        { current: OLD, next: NEW },
        { accountId: here.account.id, token: here.token, caller: CALLER },
      ),
    ).rejects.toThrow("closing failed");

    expect(await hashOf()).toBe(before);
    expect(await sessions.resolve(here.token)).not.toBeNull();
    expect(await sessions.resolve(other.token)).not.toBeNull();
  });

  it("audits an attempt the limit refused", async () => {
    await freshAccount("limited@example.com");
    audit.length = 0;
    const { service } = build();
    const here = await service.signIn({ email: "limited@example.com", password: OLD }, CALLER);
    const context = { accountId: here.account.id, token: here.token, caller: CALLER };
    for (let attempt = 0; attempt < 3; attempt += 1)
      await expect(service.changePassword({ current: "nope nope nope", next: NEW }, context)).rejects.toThrow();
    await expect(service.changePassword({ current: OLD, next: NEW }, context)).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });

    expect(audit.at(-1)).toEqual({
      action: "account.password.refused",
      accountId: here.account.id,
      reason: "RATE_LIMITED",
    });
  });
});
