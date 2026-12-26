import { describe, expect, it } from "vitest";

import { LOCALES } from "@/lib/i18n";
import { STORAGE_SETTING, storageSettings } from "@/lib/storage/storage-settings";

import { homeHtml, sectionOf, textOf } from "./home-test-kit";

/* « Ce que Kridoc fait d'un fichier. » (krizaka-internal#8086): five files, and what Kridoc answers to each. */
const TABS = {
  fr: [
    "Un PDF sain gardé",
    "Un fichier infecté refusé, effacé",
    "Un type non accepté refusé, effacé",
    "Un fichier trop gros refusé, jamais enregistré",
    "L’analyse ne répond pas non vérifié, à réessayer",
  ],
  en: [
    "A clean PDF kept",
    "An infected file refused, erased",
    "A type not accepted refused, erased",
    "A file too large refused, never stored",
    "The scan does not answer not checked, try again",
  ],
} as const;

/** The app's refusals as the page sets them: its words, the typographic apostrophe, the no-break space, the language's quotation marks. */
const REFUSALS = {
  fr: [
    "«\u00a0Ce fichier a été refusé\u00a0: un virus y a été trouvé.\u00a0»",
    "«\u00a0Ce type de fichier n’est pas accepté.\u00a0»",
    "«\u00a0Ce fichier est trop gros.\u00a0»",
    "«\u00a0Le fichier n’a pas pu être vérifié pour le moment. Rien n’a été conservé comme document\u00a0: réessayez dans un instant.\u00a0»",
  ],
  en: [
    "“This file was refused: a virus was found in it.”",
    "“This kind of file is not accepted.”",
    "“This file is too large.”",
    "“The file could not be checked right now. Nothing was kept as a document: please try again shortly.”",
  ],
} as const;

const piecesOf = (html: string, role: string) =>
  html
    .split(/(?=<[a-z]+ [^<>]*role=")/)
    .filter((piece) => new RegExp(`^<[a-z]+ [^<>]*role="${role}"`).test(piece))
    .map((piece) => piece);

describe("what Kridoc does with a file", () => {
  it("five files, the clean one first", async () => {
    for (const locale of LOCALES) {
      const section = sectionOf(await homeHtml(locale), "fichier");
      const tabs = piecesOf(section, "tab");
      expect(tabs.map((tab) => textOf(tab))).toEqual(TABS[locale]);
      expect(tabs.map((tab) => /aria-selected="(\w+)"/.exec(tab)?.[1])).toEqual([
        "true",
        ...Array.from({ length: 4 }, () => "false"),
      ]);
    }
  });

  it("each refusal is the app's sentence", async () => {
    for (const locale of LOCALES) {
      const [clean = "", ...refused] = piecesOf(sectionOf(await homeHtml(locale), "fichier"), "tabpanel").map(textOf);
      expect(clean).toContain({ fr: "Il entre dans vos documents.", en: "It enters your documents." }[locale]);
      expect(refused).toHaveLength(REFUSALS[locale].length);
      for (const [index, sentence] of REFUSALS[locale].entries()) expect(refused[index]).toContain(sentence);
    }
  });

  it("only what was stored is said to be erased", async () => {
    // A file too large is refused before the quarantine (document-service.ts), the others are erased from it (document-intake.ts).
    for (const [locale, stored, erased] of [
      ["fr", "Le fichier n’est pas enregistré.", "Le fichier est effacé."],
      ["en", "The file is not stored.", "The file is erased."],
    ] as const) {
      const panels = piecesOf(sectionOf(await homeHtml(locale), "fichier"), "tabpanel").map(textOf);
      expect(panels.map((panel) => panel.includes(erased))).toEqual([false, true, true, false, false]);
      expect(panels.map((panel) => panel.includes(stored))).toEqual([false, false, false, true, false]);
    }
  });

  it("the largest size is said with the bounds of the storage settings", async () => {
    const { min, max } = storageSettings.defOf(STORAGE_SETTING.maxMb);
    expect([min, max]).toEqual([1, 100]);
    expect(textOf(await homeHtml("fr"))).toContain("La taille maximale se règle entre 1 et 100 Mo.");
    expect(textOf(await homeHtml("en"))).toContain("The largest size is set between 1 and 100 MB.");
  });
});
