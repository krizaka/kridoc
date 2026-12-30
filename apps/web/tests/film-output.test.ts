import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { partsOf, writeManifest } from "@/e2e/film/encode.mts";
import { filmsFolder, folderRefusal, manifestOf, missingTools } from "@/e2e/film/output.mts";
import { openingShelf } from "@/e2e/film/shelf.mts";
import { filesOf, onlyTake, TAKES } from "@/e2e/film/takes.mts";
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

  /** A folder of made-up films: each file holds its own name. */
  function shot(name: string): string {
    const folder = join(outside, name);
    const { cdn } = partsOf(folder);
    mkdirSync(cdn, { recursive: true });
    for (const file of TAKES.flatMap((take) => Object.values(filesOf(take)))) writeFileSync(join(cdn, file), file);
    return folder;
  }
  const hashesOf = (folder: string): Record<string, string> =>
    JSON.parse(readFileSync(manifestOf(folder), "utf8")).files;

  it("a take shot again changes its hashes in the manifest, and only its own", () => {
    const folder = shot("again");
    writeManifest(folder, "9.0.0");
    const before = hashesOf(folder);
    expect(Object.keys(before)).toHaveLength(48);

    writeFileSync(join(partsOf(folder).cdn, "kridoc-web-due-wide-light-fr.mp4"), "shot again");
    writeManifest(folder, "9.0.0");
    const after = hashesOf(folder);
    expect(Object.keys(after).filter((name) => after[name] !== before[name])).toEqual([
      "products/kridoc/home/kridoc-web-due-wide-light-fr.mp4",
    ]);
  });

  it("no manifest is written while a film is missing", () => {
    const folder = shot("partial");
    rmSync(join(partsOf(folder).cdn, "kridoc-web-due-wide-light-fr.mp4"));
    writeManifest(folder, "9.0.0");
    expect(existsSync(manifestOf(folder))).toBe(false);
  });

  it("films of two runs are never mixed", () => {
    const empty = join(outside, "empty");
    mkdirSync(empty);
    expect(folderRefusal(empty, "9.0.0", false)).toBeNull();
    expect(folderRefusal(empty, "9.0.0", true)).toBeNull();

    const used = shot("used");
    expect(folderRefusal(used, "9.0.0", true)).toContain("no whole set");
    writeManifest(used, "9.0.0");
    expect(folderRefusal(used, "9.0.0", false)).toContain("not empty");
    expect(folderRefusal(used, "9.0.0", true)).toBeNull();
    expect(folderRefusal(used, "9.1.0", true)).toContain("shot on @krizaka/ui 9.0.0");
  });

  it("one take is named as the home names it", () => {
    expect(onlyTake(undefined)).toBeNull();
    expect(onlyTake("kridoc-web-due-wide-light-fr")).toBe("kridoc-web-due-wide-light-fr");
    expect(() => onlyTake("due-wide")).toThrow("names no take");
  });

  it("the recorder names every tool that is missing", () => {
    const all = { database: "postgres://localhost/any", docker: "/docker", ffmpeg: "/ffmpeg", ffprobe: "/ffprobe" };
    expect(missingTools(all)).toEqual([]);
    expect(missingTools({ ...all, ffmpeg: undefined })).toEqual([expect.stringContaining("ffmpeg")]);
    expect(missingTools({})).toHaveLength(4);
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
