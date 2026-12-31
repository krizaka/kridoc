import { describe, expect, it } from "vitest";

import { homeHtml, linksOf, pieceOf, textOf } from "@/components/home/home-test-kit";
import { LOCALES } from "@/lib/i18n";
import { CONTACT_SOURCE, contactUrl } from "@/lib/site";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

// The home has one contact, krizaka.com's form with the product and this site as the source (réunion 6, 2026-11-05,
// krizaka-internal#2629), and a footer that holds the page's sections, the publisher and the legal line (krizaka-internal#8010, #8086, #8088).
const FOOTER = {
  fr: {
    page: "Sur cette page Le contrôle Où ils sont gardés Les règles",
    publisher: "Éditeur Nous contacter Krizaka",
    legal: "Confidentialité Conditions",
  },
  en: {
    page: "On this page The checks Where they are kept The rules",
    publisher: "Publisher Contact us Krizaka",
    legal: "Privacy Terms",
  },
} as const;

describe("the links of the home", () => {
  it("lead to krizaka.com in the page's language", () => {
    expect(contactUrl("fr", CONTACT_SOURCE.home)).toBe(
      "https://www.krizaka.com/fr/contact?topic=kridoc&source=kridoc-home",
    );
    expect(contactUrl("en", CONTACT_SOURCE.home)).toBe(
      "https://www.krizaka.com/en/contact?topic=kridoc&source=kridoc-home",
    );
  });
  it("the footer holds the validated links only", async () => {
    for (const locale of LOCALES) {
      const footer = pieceOf(await homeHtml(locale), "<footer", "</footer>");
      expect(linksOf(footer)).toEqual([
        "#fichier",
        "#lieux",
        "#regles",
        `https://www.krizaka.com/${locale}/contact?topic=kridoc&source=kridoc-com`,
        `https://www.krizaka.com/${locale}`,
        // The company's mark, then its legal pages.
        "https://www.krizaka.com",
        `https://www.krizaka.com/${locale}/privacy`,
        `https://www.krizaka.com/${locale}/terms`,
      ]);
      const { page, publisher, legal } = FOOTER[locale];
      expect(textOf(footer)).toBe(
        `${page} ${publisher} Technologies Krizaka Inc. · NEQ 1182652231 · Montréal ${legal}`,
      );
    }
  });
  it("say « Nous contacter »", () => {
    expect([fr.home.contact, en.home.contact]).toEqual(["Nous contacter", "Contact us"]);
  });
  it("list French first: the first language is the default one", () => {
    expect(LOCALES[0]).toBe("fr");
  });
  it("never say the jargon", () => {
    expect(JSON.stringify({ fr, en })).not.toMatch(/stockage documentaire|document storage/i);
  });
});
