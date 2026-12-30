import { sniffType } from "@krizaka/storage";
import { describe, expect, it } from "vitest";

import { documentTypes } from "@/lib/home/storage-bounds";
import { LOCALES } from "@/lib/i18n";
import { STORAGE_SETTING, storageSettings } from "@/lib/storage/storage-settings";

import { homeHtml, sectionOf, textOf } from "./home-test-kit";

/* « Ce que vos clients vous demanderont. » (krizaka-internal#8086): four answers to give a client, and the rules with their bounds. */
const RULES = {
  fr: [
    ["Conservation", "30 à 3650 jours"],
    ["Fichier le plus gros", "1 à 100 Mo"],
    ["Types acceptés", "PDF, PNG, JPEG, WebP"],
  ],
  en: [
    ["Retention", "30 to 3650 days"],
    ["Largest file", "1 to 100 MB"],
    ["Accepted types", "PDF, PNG, JPEG, WebP"],
  ],
} as const;

const DEFAULT_ANSWER = {
  fr: "Quand la durée de conservation est passée. Sans réglage, elle est de 3650 jours, soit dix ans.",
  en: "Once the retention period has passed. Unless it is set, it is 3650 days, ten years.",
} as const;

/** The first bytes that make a file of each type the page names, by its name there. */
const SMALL_FILES: Readonly<Record<string, Buffer>> = {
  PDF: Buffer.from("%PDF-1.7\n"),
  PNG: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  JPEG: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  WebP: Buffer.from("RIFF\0\0\0\0WEBPVP8 "),
};

/** The lists of the section, each as its pairs of a term and what it says. */
const listsOf = (section: string) =>
  [...section.matchAll(/<dl\b[\s\S]*?<\/dl>/g)].map(([list]) =>
    [...list.matchAll(/<dt\b[\s\S]*?<\/dd>/g)].map(([pair]) => pair.split("</dt>").map(textOf)),
  );

const answersOf = async (locale: (typeof LOCALES)[number]) => listsOf(sectionOf(await homeHtml(locale), "reponses"));

describe("what your clients will ask you", () => {
  it("the rules are read from the storage settings", async () => {
    const retention = storageSettings.defOf(STORAGE_SETTING.retentionDays);
    const size = storageSettings.defOf(STORAGE_SETTING.maxMb);
    expect([retention.default, retention.min, retention.max, size.min, size.max]).toEqual([3650, 30, 3650, 1, 100]);
    for (const locale of LOCALES) {
      const [questions = [], rules] = await answersOf(locale);
      expect(questions).toHaveLength(4);
      expect(questions[2]?.[1]).toBe(DEFAULT_ANSWER[locale]);
      expect(rules).toEqual(RULES[locale]);
    }
  });

  it("the types named are the ones of the storage settings that a file's bytes can prove", () => {
    const accepted = [storageSettings.defOf(STORAGE_SETTING.allowedTypes).default].flat().map(String);
    const proven = new Set(Object.values(SMALL_FILES).map((bytes) => sniffType(bytes)));
    expect(documentTypes()).toEqual(accepted.filter((type) => proven.has(type)));
    // The two others are for the products' storage: no byte proves them, so the documents never take them.
    expect(accepted.filter((type) => !proven.has(type))).toEqual(["application/octet-stream", "text/plain"]);
  });

  it("each type named is recognised and accepted", async () => {
    const accepted: readonly unknown[] = [storageSettings.defOf(STORAGE_SETTING.allowedTypes).default].flat();
    for (const locale of LOCALES) {
      const [, rules = []] = await answersOf(locale);
      const named = rules[2]?.[1]?.split(", ") ?? [];
      expect(named).toEqual(Object.keys(SMALL_FILES));
      for (const name of named) {
        const type = sniffType(SMALL_FILES[name] ?? Buffer.alloc(0));
        expect(type, name).not.toBeNull();
        expect(accepted, name).toContain(type);
      }
    }
  });
});
