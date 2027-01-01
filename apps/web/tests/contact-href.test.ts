import { org } from "@krizaka/org";
import { describe, expect, it } from "vitest";

import { homeHtml, linksOf } from "@/components/home/home-test-kit";
import { LOCALES } from "@/lib/i18n";
import { CONTACT_SOURCE, contactUrl } from "@/lib/site";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

// One contact path (rule one-contact-path; réunion 6, 2026-11-05): « Nous écrire » / « Contact us » leads to krizaka.com/{fr|en}/contact
// with the topic (the product) and the source (this site). The address is the org's contact page, never typed here.
describe("one-contact-path: every contact link goes to krizaka.com's contact page with topic and source", () => {
  it.each(LOCALES)("%s: the contact href is the org's contact page, with topic and source", (locale) => {
    const url = new URL(contactUrl(locale, CONTACT_SOURCE.home));
    expect(`${url.origin}${url.pathname}`).toBe(org.contact.page[locale]);
    expect(url.origin).toBe("https://www.krizaka.com");
    expect(url.pathname).toBe(`/${locale}/contact`);
    expect(url.searchParams.get("topic")).toBe("kridoc");
    expect(url.searchParams.get("source")).toBe("kridoc-home");
  });
  it("every contact link of the home is the one contact address", async () => {
    for (const locale of LOCALES) {
      const html = await homeHtml(locale);
      // The bar's action, the hero's and the closing's are counted as the home's (krizaka-internal#8650), the footer's entry as the site's.
      const { home, site } = CONTACT_SOURCE;
      expect(linksOf(html).filter((href) => href.includes("/contact"))).toEqual(
        [home, home, home, site].map((source) => contactUrl(locale, source)),
      );
      expect(html).not.toContain("mailto:");
    }
    expect(JSON.stringify({ fr, en })).not.toMatch(/mailto:|[\w.-]+@[\w-]+\.\w+/);
  });
});
