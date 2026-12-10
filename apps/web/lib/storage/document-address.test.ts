import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { documentAuditOf, documentIdOfKey, documentKeyOf, isDocumentId } from "./document-address";

const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("document address", () => {
  it("round-trips an id through its key", () => {
    expect(documentIdOfKey(documentKeyOf(ID))).toBe(ID);
  });

  it("reads a key that is not a document's as null", () => {
    expect(documentIdOfKey("avatars/me.png")).toBeNull();
    expect(documentIdOfKey("documents/not-an-id")).toBeNull();
    expect(documentIdOfKey(ID)).toBeNull();
  });

  it("accepts a uuid in either case, one rule", () => {
    expect(isDocumentId(ID)).toBe(true);
    expect(isDocumentId(ID.toUpperCase())).toBe(true);
    expect(isDocumentId("nope")).toBe(false);
  });

  it("builds the audit identity from the key", () => {
    const audit = documentAuditOf("owner-1", ID);
    expect(audit.tenantId).toContain("owner-1");
    expect(audit.keyHash).not.toContain(ID);
  });
});

const HERE = dirname(fileURLToPath(import.meta.url));
const sourceOf = (file: string) => readFileSync(join(HERE, file), "utf8");
const countIn = (needle: string): number =>
  readdirSync(HERE)
    .filter((file) => file.endsWith(".ts") && !file.includes(".test."))
    .reduce((total, file) => total + sourceOf(file).split(needle).length - 1, 0);

describe("document address codec: every valid id", () => {
  const SAMPLES = 500;
  const ids = Array.from({ length: SAMPLES }, (_, i) => {
    const id = randomUUID();
    return i % 2 === 0 ? id : id.toUpperCase();
  });

  it("round-trips every id isDocumentId accepts", () => {
    for (const id of ids) {
      expect(isDocumentId(id)).toBe(true);
      expect(documentIdOfKey(documentKeyOf(id))).toBe(id);
    }
  });

  it("reads a key under another prefix as null, even with a valid id", () => {
    for (const id of ids.slice(0, 20)) expect(documentIdOfKey(`quarantine/${id}`)).toBeNull();
  });
});

describe("the address is built in one place", () => {
  it("keeps the retention sweep free of key parsing", () => {
    const sweep = sourceOf("retention-sweep.ts");
    expect(sweep).not.toMatch(/uuid|[0-9a-f]\{8\}/i);
    expect(sweep).not.toContain("slice(");
    expect(sweep).not.toContain("startsWith(");
  });

  it("has one tenant derivation and one audit key hash of a document key", () => {
    expect(countIn("accountTenantOf(")).toBe(1);
    expect(countIn("keyHashOf(documentKeyOf(")).toBe(1);
    expect(countIn("keyHashOf(objectKeyOf(")).toBe(0);
  });
});
