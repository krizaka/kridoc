import { memoryObjectStore, type ScanResult } from "@krizaka/storage";
import { describe, expect, it } from "vitest";

import { FILE_CASES, FILE_GATES, type FileCase, type FileGate, stopOf } from "@/lib/home/file-cases";
import { fileSizeBounds } from "@/lib/home/storage-bounds";
import { typeset } from "@/lib/home/typeset";
import { getDictionary, LOCALES } from "@/lib/i18n";
import { createDocumentService } from "@/lib/storage/document-service";
import { DocumentError } from "@/lib/storage/errors";
import { memoryDocumentStore } from "@/lib/storage/memory-document-store";
import { storageRulesOf, storageSettings } from "@/lib/storage/storage-settings";

import { homeHtml, sectionOf, textOf } from "./home-test-kit";

/* The lane of the home (krizaka-internal#8650): five files, and what Kridoc does with each. The app's own intake is the judge. */
const OWNER = "00000000-0000-4000-8000-00000000000a";
const PDF = new TextEncoder().encode("%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n");
/** A spreadsheet is a zip: its first bytes are no type Kridoc keeps, whatever its name says. */
const SPREADSHEET = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
const CLEAN: ScanResult = { status: "clean" };

const rules = storageRulesOf({ get: async (key) => storageSettings.defOf(key).default as never });

async function fileOf(file: FileCase): Promise<{ bytes: Uint8Array; verdict: ScanResult }> {
  switch (file) {
    case "infected":
      return { bytes: PDF, verdict: { status: "infected", name: "Test" } };
    case "type":
      return { bytes: SPREADSHEET, verdict: CLEAN };
    case "big":
      return { bytes: new Uint8Array((await rules()).maxBytes + 1), verdict: CLEAN };
    case "held":
      return { bytes: PDF, verdict: { status: "error", reason: "unreadable answer" } };
    default:
      return { bytes: PDF, verdict: CLEAN };
  }
}

/** The file through the app's own service: the checks it met, in order, the refusal, and what is left of it. */
async function handOver(file: FileCase) {
  const { bytes, verdict } = await fileOf(file);
  // The size is judged first, before any byte is read or stored.
  const met: FileGate[] = ["size"];
  const quarantine = memoryObjectStore();
  const kept = memoryObjectStore();
  let written = false;
  const service = createDocumentService({
    documents: memoryDocumentStore(),
    objects: {
      of: () => ({
        ...kept,
        put: (...args: Parameters<typeof kept.put>) => {
          met.push("seal");
          return kept.put(...args);
        },
      }),
      shred: async () => {},
    } as never,
    quarantine: {
      ...quarantine,
      put: (...args: Parameters<typeof quarantine.put>) => {
        written = true;
        return quarantine.put(...args);
      },
      // The bytes are read to know their type.
      get: (key: string) => {
        met.push("type");
        return quarantine.get(key);
      },
    } as never,
    scanner: {
      scan: async () => {
        met.push("scan");
        return verdict;
      },
    },
    newId: () => "00000000-0000-4000-8000-100000000001",
    rules,
    audit: async () => {},
  });
  const error = await service.upload(OWNER, { bytes, name: "exemple.pdf" }).then(
    () => null,
    (refusal: unknown) => (refusal instanceof DocumentError ? refusal.code : refusal),
  );
  return { met, error, written, waiting: (await quarantine.list("")).length, kept: (await kept.list("")).length };
}

const radiosOf = (section: string) =>
  [...section.matchAll(/<button\b[^>]*role="radio"[^>]*>[\s\S]*?<\/button>/g)].map(([radio]) => radio);

describe("the lane of the home", () => {
  it("each case stops at the check the code names", async () => {
    for (const file of FILE_CASES) {
      const stop = stopOf(file);
      const { met, error, waiting, kept } = await handOver(file);
      expect(met, file).toEqual(FILE_GATES.slice(0, stop ? FILE_GATES.indexOf(stop.gate) + 1 : undefined));
      expect(error, file).toBe(stop?.error ?? null);
      // Accepted: in the documents. Refused: in neither store. Pending: it waits apart.
      expect({ waiting, kept }, file).toEqual({ waiting: stop?.outcome === "pending" ? 1 : 0, kept: stop ? 0 : 1 });
    }
  });

  it("a file too big is never written, not even apart", async () => {
    for (const file of FILE_CASES) expect((await handOver(file)).written, file).toBe(file !== "big");
  });

  it("five files to pick, the accepted one first", async () => {
    for (const locale of LOCALES) {
      const { cases } = getDictionary(locale).home.file;
      const radios = radiosOf(sectionOf(await homeHtml(locale), "fichier"));
      expect(radios.map(textOf)).toEqual(FILE_CASES.map((file) => cases[file].tab));
      expect(radios.map((radio) => /aria-checked="(\w+)"/.exec(radio)?.[1])).toEqual([
        "true",
        ...Array.from({ length: 4 }, () => "false"),
      ]);
    }
  });

  it("the example said too big is over every limit an administrator may set", () => {
    for (const locale of LOCALES) {
      const { cases } = getDictionary(locale).home.file;
      const megabytes = Number.parseInt(cases.big.size, 10);
      expect(cases.big.size).toMatch(/M[oB]$/);
      expect(megabytes).toBeGreaterThan(fileSizeBounds().max);
      for (const file of FILE_CASES.filter((it) => it !== "big")) expect(cases[file].size).toMatch(/K[oB]$/);
    }
  });

  it("quotes the app's own sentence, word for word", () => {
    const { errors } = getDictionary("fr").documents;
    expect(typeset(errors.FILE_INFECTED)).toBe("Ce fichier a été refusé\u00a0: un virus y a été trouvé.");
    expect(typeset(errors.FILE_TYPE_REFUSED)).toBe("Ce type de fichier n’est pas accepté.");
  });
});
