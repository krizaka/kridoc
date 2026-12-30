import { memoryObjectStore, memoryTenantKeyStore } from "@krizaka/storage";
import { describe, expect, it } from "vitest";

import { ownerObjectsOf } from "@/lib/storage/document-vault";
import { sweepStorage } from "@/lib/storage/retention-sweep";

import { erasedFrom, retentionOf } from "./retention-date";

const ADDED = "2026-12-22T15:04:00.000Z";
const BOUNDS = { min: 30, max: 3650 };

/** One run of the retention job at an instant, over one document: how many it erases. */
async function erasedAt(now: string, retentionDays: number): Promise<number> {
  const clock = { now: () => new Date(now) };
  const audit = async () => {};
  const { expired } = await sweepStorage({
    store: {
      // The semantics of lib/db/retention-store.ts: strictly older than the cutoff.
      expired: async (cutoff) =>
        new Date(ADDED) < cutoff
          ? [{ id: "00000000-0000-4000-8000-100000000001", ownerId: "00000000-0000-4000-8000-000000000001" }]
          : [],
      remove: async () => true,
      ownersAfter: async () => [],
      existing: async () => new Set(),
    },
    cursor: { read: async () => null, write: async () => {} },
    objects: ownerObjectsOf(memoryObjectStore(), {
      rootKey: Buffer.alloc(32, 7).toString("base64"),
      keys: memoryTenantKeyStore(),
      clock,
      audit,
    }),
    rules: async () => ({
      maxBytes: 1,
      types: [],
      signedUrlSeconds: 1,
      retentionDays,
      quotaBytes: 1,
      quotaObjects: 1,
      scanTimeoutSeconds: 30,
    }),
    audit,
    clock,
    limits: { expired: 10, owners: 10, objectsPerOwner: 10 },
  });
  return expired;
}

describe("the day a document is erased", () => {
  it("the default retention erases ten years later", () => {
    expect(erasedFrom(ADDED, 3650)).toBe("2036-12-19");
  });

  it("the day of erasure is the day in Montréal", () => {
    // Added at 21:30 on 22 December in Montréal, erased 30 days later at the same hour: 21 January, not the UTC 22nd.
    expect(erasedFrom("2026-12-23T02:30:00.000Z", 30)).toBe("2027-01-21");
  });

  it("the date follows the cutoff of the retention job", async () => {
    for (const [days, eve, day, next] of [
      [3650, "2036-12-18", "2036-12-19", "2036-12-20"],
      [30, "2027-01-20", "2027-01-21", "2027-01-22"],
    ] as const) {
      expect(erasedFrom(ADDED, days)).toBe(day);
      expect(await erasedAt(`${eve}T23:59:59.000Z`, days)).toBe(0);
      // On the day itself the hour decides: the document was added at 15:04, so a run at noon keeps it and one at 16:00 erases it.
      expect(await erasedAt(`${day}T12:00:00.000Z`, days)).toBe(0);
      expect(await erasedAt(`${day}T16:00:00.000Z`, days)).toBe(1);
      expect(await erasedAt(`${next}T00:00:00.000Z`, days)).toBe(1);
    }
  });
});

describe("the retention a visitor types", () => {
  it.each([
    ["30", 30],
    [" 3650 ", 3650],
    ["365", 365],
    ["29", null],
    ["3651", null],
    ["12a", null],
    ["1e3", null],
    ["-30", null],
    ["", null],
  ])("« %s » is read as %s", (typed, days) => {
    expect(retentionOf(typed, BOUNDS)).toBe(days);
  });
});
