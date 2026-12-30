import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { dayOf } from "./day";

const APP_ROOT = fileURLToPath(new URL("../", import.meta.url));
const SCREENS = ["app", "components", "lib/home"];
/** An ISO instant cut as text: that is the UTC day, one day early or late in the evening. */
const CUT_AS_TEXT = /\.slice\(0,\s*(?:10|\w*DAY\w*)\)|\.split\("T"\)|\.substring\(0,\s*10\)/;

const sourcesOf = (folder: string): string[] =>
  readdirSync(join(APP_ROOT, folder), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."))
    .map((file) => join(folder, file));

describe("the day a person reads", () => {
  it("an evening in Montréal keeps its day", () => {
    // 21:30 on 22 December in Montréal: the UTC day is already the 23rd.
    expect(dayOf("2026-12-23T02:30:00.000Z")).toBe("2026-12-22");
  });

  it("the change to summer time does not move the day", () => {
    // 23:30 in July is UTC-4, 23:30 in December is UTC-5.
    expect(dayOf("2026-07-02T03:30:00.000Z")).toBe("2026-07-01");
    expect(dayOf("2026-07-02T04:00:00.000Z")).toBe("2026-07-02");
    expect(dayOf("2026-12-02T04:30:00.000Z")).toBe("2026-12-01");
  });

  it("no screen cuts an instant as text", () => {
    const files = SCREENS.flatMap(sourcesOf);
    expect(files.length).toBeGreaterThan(20);
    expect(files.filter((file) => CUT_AS_TEXT.test(readFileSync(join(APP_ROOT, file), "utf8")))).toEqual([]);
  });
});
