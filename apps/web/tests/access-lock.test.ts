import { readdirSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Closed, nothing is read: a door that reaches the database before it refuses fails here. What the database holds is an administrator's.
const touched = vi.hoisted(() => ({ times: 0 }));
vi.mock("@/lib/db/connection", () => ({
  databaseOf: () => {
    touched.times += 1;
    const query = async () => [{ id: "a", role: "ADMIN", status: "ACTIVE" }];
    return { query, transaction: async (work: (q: typeof query) => unknown) => work(query) };
  },
}));

import { accountsRuntime } from "@/app/accounts-edge";
import { documentsRuntime } from "@/app/documents-edge";
import { storageAdminRuntime } from "@/app/storage-admin-edge";
import { storageApiRuntime } from "@/app/storage-api-edge";
import { ACCESS_CLOSED } from "@/lib/access";
import { SESSION_COOKIE } from "@/lib/auth/session-cookie";

const API = join(__dirname, "../app/api");
const METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"] as const;
/** It lets nobody in and the platform reads it: served whatever the access. */
const NO_DOOR = new Set(["healthz/route.ts"]);

const files = readdirSync(API, { recursive: true, encoding: "utf8" }).filter((f) => /(^|\/)route\.tsx?$/.test(f));
const paramsOf = (file: string) =>
  file.includes("[...key]") ? { key: ["a.pdf"] } : { id: "00000000-0000-4000-8000-00000000000a" };
const requestOf = (file: string, method: string) =>
  new Request(`https://www.kridoc.com/api/${file.replace(/\/route\.tsx?$/, "")}`, {
    method,
    headers: { authorization: `Bearer kst1.${"a".repeat(43)}`, cookie: `${SESSION_COOKIE}=an-administrator` },
    ...(method === "GET" || method === "HEAD" ? {} : { body: "{}" }),
  });

/** What every door answers, asked as an administrator: « <method> <file> <status> <body> ». */
async function answers(): Promise<string[]> {
  const found: string[] = [];
  for (const file of files.filter((f) => !NO_DOOR.has(f))) {
    const route = (await import(join(API, file))) as Record<string, unknown>;
    for (const method of METHODS) {
      const call = route[method];
      if (typeof call !== "function") continue;
      const answer = (await call(requestOf(file, method), { params: Promise.resolve(paramsOf(file)) })) as Response;
      found.push(`${method} ${file} ${answer.status} ${await answer.text()}`);
    }
  }
  return found;
}

beforeEach(() => {
  touched.times = 0;
  // Every feature on: what refuses is the access, never a switch that is off.
  vi.stubEnv("DATABASE_ENABLED", "on");
  vi.stubEnv("DATABASE_URL", "postgresql://localhost:1/none");
  vi.stubEnv("AUTH_SESSION_SECRET", "s".repeat(32));
  vi.stubEnv("MEDIA_STORAGE_ENABLED", "on");
});
afterEach(() => vi.unstubAllEnvs());

describe("closed: the second lock, each way in by itself (krizaka-internal#8050)", () => {
  it("each way in refuses by itself when closed", async () => {
    for (const access of [undefined, "closed"]) {
      vi.stubEnv("APP_ACCESS", access);
      const all = await answers();
      expect(all.length).toBeGreaterThan(15);
      const open = all.filter((answer) => !/ 403 /.test(answer) || !answer.includes(ACCESS_CLOSED));
      expect(open, String(access)).toEqual([]);
      for (const runtime of [accountsRuntime, documentsRuntime, storageAdminRuntime, storageApiRuntime])
        expect(() => runtime(), runtime.name).toThrow(ACCESS_CLOSED);
    }
    expect(touched.times).toBe(0);
  });

  it("by invitation the same doors reach their work: what shut them was the access", async () => {
    vi.stubEnv("APP_ACCESS", "invitation");
    const all = await answers();
    expect(all.filter((answer) => answer.includes(ACCESS_CLOSED))).toEqual([]);
    expect(touched.times).toBeGreaterThan(0);
  });
});
