import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { dayApart, filmsFolder, missingTools } from "@/e2e/film/output.mts";
import { openingShelf } from "@/e2e/film/shelf.mts";
import { ENDED_LEASE_ADDED, exampleDocuments } from "@/lib/home/example-documents";
import { getDictionary, LOCALES } from "@/lib/i18n";

const REPOSITORY = fileURLToPath(new URL("../../../", import.meta.url));

describe("the recorder of the home's films", () => {
  let outside = "";
  beforeAll(() => {
    outside = mkdtempSync(join(tmpdir(), "kridoc-films-test-"));
    mkdirSync(join(outside, "films"));
    symlinkSync(join(REPOSITORY, "apps"), join(outside, "link"));
  });
  afterAll(() => rmSync(outside, { recursive: true, force: true }));

  it("films are never written in the repository", () => {
    expect(() => filmsFolder(undefined, REPOSITORY)).toThrow("HOME_FILMS_DIR");
    expect(() => filmsFolder("", REPOSITORY)).toThrow("HOME_FILMS_DIR");
    expect(() => filmsFolder(join(outside, "nowhere"), REPOSITORY)).toThrow("does not exist");
    // The repository itself, a folder of it, and a link that leads to one.
    for (const inside of [REPOSITORY, join(REPOSITORY, "apps/web/e2e"), join(outside, "link")])
      expect(() => filmsFolder(inside, REPOSITORY)).toThrow("inside the repository");
    expect(filmsFolder(join(outside, "films"), REPOSITORY)).toMatch(/kridoc-films-test-.*films$/);
  });

  it("the recorder names every tool that is missing", () => {
    const all = { database: "postgres://localhost/any", docker: "/docker", ffmpeg: "/ffmpeg", ffprobe: "/ffprobe" };
    expect(missingTools(all)).toEqual([]);
    expect(missingTools({ ...all, ffmpeg: undefined })).toEqual([expect.stringContaining("ffmpeg")]);
    expect(missingTools({})).toHaveLength(4);
  });

  it("a take is not shot while the app writes another day than the one in Montréal", () => {
    // The Documents screen writes the UTC day: from 19:00 in winter and 20:00 in summer, it is tomorrow in Montréal.
    expect(dayApart(new Date("2026-12-26T00:30:00Z"))).toContain("2026-12-26");
    expect(dayApart(new Date("2026-12-26T00:30:00Z"))).toContain("2026-12-25");
    expect(dayApart(new Date("2026-12-26T05:00:00Z"))).toBeNull();
    expect(dayApart(new Date("2026-12-26T23:59:00Z"))).toBeNull();
    expect(dayApart(new Date("2026-07-02T00:30:00Z"))).toContain("2026-07-01");
  });

  it("the films and the first screen show the same documents", () => {
    for (const locale of LOCALES) {
      const titles = getDictionary(locale).home.documents;
      const [lease, ...shelf] = exampleDocuments(locale, titles);
      const shown = (documents: { title: string; mediaType: string; addedAt: string | null }[]) =>
        documents.map(({ title, mediaType, addedAt }) => [title, mediaType, addedAt]);
      const first = shelf.map(({ title, mediaType, createdAt }) => [title, mediaType, createdAt]);

      const arrive = openingShelf("arrive", "wide", locale);
      expect(shown(arrive.before)).toEqual(first);
      expect(shown(arrive.arriving)).toEqual([[lease?.title, lease?.mediaType, null]]);
      // Three cards of a phone fit above the page's pause control: two on the shelf, then the lease.
      const onPhone = openingShelf("arrive", "phone", locale).before;
      expect(onPhone).toHaveLength(2);
      for (const document of shown(onPhone)) expect(first).toContainEqual(document);

      const due = openingShelf("due", "wide", locale);
      expect(due.arriving).toEqual([]);
      const [kept, second, ended] = due.before;
      expect(shown(kept && second ? [kept, second] : [])).toEqual([
        [lease?.title, lease?.mediaType, lease?.createdAt],
        first[0],
      ]);
      expect(ended).toMatchObject({ title: titles.endedLease });
      expect(ended?.addedAt?.slice(0, 10)).toBe(ENDED_LEASE_ADDED);
    }
  });
});
