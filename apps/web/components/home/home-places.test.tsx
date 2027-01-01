import { describe, expect, it } from "vitest";

import { LOCALES } from "@/lib/i18n";

import { homeHtml, sectionOf, textOf } from "./home-test-kit";

/* Where the documents will be kept (krizaka-internal#8716, #8729): the one planned place, in words, and no choice offered. */
const SAID = {
  fr: "Montréal · Lieu prévu C’est là que vos documents seront gardés à l’ouverture. Ce stockage n’est pas encore en service.",
  en: "Montréal · Planned place This is where your documents will be kept when Kridoc opens. This storage is not in service yet.",
} as const;

const placesOf = async (locale: (typeof LOCALES)[number]) => sectionOf(await homeHtml(locale), "lieux");

describe("where the documents will be kept", () => {
  it("names Montréal alone, as planned and not in service", async () => {
    for (const locale of LOCALES) {
      const text = textOf(await placesOf(locale));
      expect(text).toContain(SAID[locale]);
      expect(text).not.toMatch(/Toronto|Calgary|Paris/);
    }
  });

  it("offers nothing to choose, and no map", async () => {
    for (const locale of LOCALES) {
      expect(await placesOf(locale)).not.toMatch(/<(?:button|a|input|select|svg)\b|role=|tabindex/i);
    }
  });
});
