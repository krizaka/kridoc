import { describe, expect, it } from "vitest";

import { LOCALES } from "@/lib/i18n";

import { homeHtml, sectionOf, textOf } from "./home-test-kit";

/* Where the documents will be kept (krizaka-internal#8716): the words of the mockup, and no choice offered. */
const SAID = {
  fr: {
    planned:
      /Montréal Lieu prévu C’est là que vos documents seront gardés à l’ouverture\. Ce stockage n’est pas encore en service\./,
    later: "Possible plus tard",
    noChoice: ["vous ne choisissez pas encore", "Aucun de ces lieux ne se choisit aujourd’hui dans Kridoc."],
  },
  en: {
    planned:
      /Montréal Planned place This is where your documents will be kept when Kridoc opens\. This storage is not in service yet\./,
    later: "Possible later",
    noChoice: ["you do not choose yet", "None of these places can be chosen in Kridoc today."],
  },
} as const;

const placesOf = async (locale: (typeof LOCALES)[number]) => sectionOf(await homeHtml(locale), "lieux");

describe("where the documents will be kept", () => {
  it("Montréal is planned and the others are possible later", async () => {
    for (const locale of LOCALES) {
      const text = textOf(await placesOf(locale));
      expect(text).toMatch(SAID[locale].planned);
      for (const city of ["Toronto", "Calgary", "Paris"]) expect(text).toContain(`${city} ${SAID[locale].later}`);
    }
  });

  it("no place can be chosen today", async () => {
    for (const locale of LOCALES) {
      const html = await placesOf(locale);
      for (const words of SAID[locale].noChoice) expect(textOf(html)).toContain(words);
      expect(html).not.toMatch(/<(?:button|a|input|select)\b|role=|tabindex/i);
    }
  });
});
