import { ThemeProvider } from "@krizaka/ui/theme";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import Home from "@/app/[locale]/page";
import { LOCALES } from "@/lib/i18n";
import { contactUrl, productsUrl, releaseNotesUrl } from "@/lib/site";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

// Réunion 6 (2026-11-05, krizaka-internal#2629): Kridoc's waiting page has one contact, « Nous écrire » (krizaka.com's form, with
// the product and this site as the source), and « Nos produits » on krizaka.com; its line is the canonical one.
describe("the links of the waiting page", () => {
  it("lead to krizaka.com in the page's language", () => {
    expect(contactUrl("fr")).toBe("https://www.krizaka.com/fr/contact?topic=kridoc&source=kridoc-com");
    expect(contactUrl("en")).toBe("https://www.krizaka.com/en/contact?topic=kridoc&source=kridoc-com");
    expect(productsUrl("fr")).toBe("https://www.krizaka.com/fr#products");
    expect(productsUrl("en")).toBe("https://www.krizaka.com/en#products");
    expect(releaseNotesUrl("fr")).toBe("https://www.krizaka.com/fr/changelog?produit=kridoc");
  });
  it("the footer links no code", async () => {
    for (const locale of LOCALES) {
      const page = createElement(ThemeProvider, null, await Home({ params: Promise.resolve({ locale }) }));
      const html = renderToStaticMarkup(page);
      const footer = html.slice(html.indexOf("<footer"), html.indexOf("</footer>"));
      expect([...footer.matchAll(/href="([^"]*)"/g)].map(([, href]) => href.replaceAll("&amp;", "&"))).toEqual([
        // The column: the contact, the products, the release notes.
        `https://www.krizaka.com/${locale}/contact?topic=kridoc&source=kridoc-com`,
        `https://www.krizaka.com/${locale}#products`,
        `https://www.krizaka.com/${locale}/changelog?produit=kridoc`,
        // The company: its site and its legal pages.
        "https://www.krizaka.com",
        `https://www.krizaka.com/${locale}/privacy`,
        `https://www.krizaka.com/${locale}/terms`,
      ]);
    }
  });
  it("say « Nous écrire », and the footer's « Nos produits · Journal des versions »", () => {
    expect([fr.home.contact, fr.footer.products, fr.footer.releaseNotes]).toEqual([
      "Nous écrire",
      "Nos produits",
      "Journal des versions",
    ]);
    expect([en.home.contact, en.footer.products, en.footer.releaseNotes]).toEqual([
      "Contact us",
      "Our products",
      "Release notes",
    ]);
  });
  it("list French first: the first language is the default one", () => {
    expect(LOCALES[0]).toBe("fr");
  });
  it("say the canonical line, without the jargon", () => {
    expect(fr.home.lead).toBe("Vos documents d'entreprise, rangés et retrouvés.");
    expect(en.home.lead).toBe("Your company documents, filed and found.");
    expect(JSON.stringify({ fr, en })).not.toMatch(/stockage documentaire|document storage/i);
  });
});
