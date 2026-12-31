import { describe, expect, it, vi } from "vitest";

const host = vi.hoisted(() => ({ value: "www.kridoc.com" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: host.value }) }));

import { generateMetadata } from "@/app/[locale]/page";
import { GET } from "@/app/llms.txt/route";
import { llmsText } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

describe("llms.txt", () => {
  it("names the site, links its pages and its sitemap, and leads back to Krizaka", () => {
    const text = llmsText();
    expect(text.startsWith("# ")).toBe(true);
    expect(text).toContain(`${SITE_URL}/en`);
    expect(text).toContain(`${SITE_URL}/sitemap.xml`);
    expect(text).toContain("https://www.krizaka.com");
  });
  it("is served as plain text", async () => {
    const res = GET();
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(await res.text()).toBe(llmsText());
  });
});

import robots from "@/app/robots";
import { CRAWLERS, pageMetadata, siteJsonLd } from "@/lib/seo";

describe("the family SEO contract", () => {
  it("robots.txt names every welcomed crawler", async () => {
    host.value = "www.kridoc.com";
    const rules = (await robots()).rules;
    const agents = (Array.isArray(rules) ? rules : [rules]).map((r) => r.userAgent);
    for (const bot of CRAWLERS) expect(agents).toContain(bot);
  });
  it("robots.txt of the dev host shuts the door", async () => {
    host.value = "dev.kridoc.com";
    expect((await robots()).rules).toEqual({ userAgent: "*", disallow: "/" });
  });
  it("every page has a canonical, social cards and a JSON-LD that leads back to Krizaka", () => {
    const meta = pageMetadata("en");
    expect(meta.alternates?.canonical).toBe(`${SITE_URL}/en`);
    expect(meta.openGraph?.images).toBeDefined();
    expect(meta.twitter).toBeDefined();
    expect(JSON.stringify(siteJsonLd("en"))).toContain("https://www.krizaka.com/#organization");
  });
});

/* krizaka-internal#8010, #8650: the tab, the search result, the card and llms.txt say the promise of the home. */
const PROMISE = {
  fr: {
    title: "Kridoc\u00a0: les documents de vos clients, gardés au Canada",
    lead: "Kridoc contrôlera, chiffrera et gardera au Canada les documents que vos clients vous confient.",
  },
  en: {
    title: "Kridoc: your clients’ documents, kept in Canada",
    lead: "Kridoc will check, encrypt and keep in Canada the documents your clients entrust to you.",
  },
} as const;

describe("the promise outside the page", () => {
  it("the metadata says the validated promise", async () => {
    for (const locale of ["fr", "en"] as const) {
      const { title, lead } = PROMISE[locale];
      const meta = await generateMetadata({ params: Promise.resolve({ locale }) });
      // Absolute: the layout's own title is « Kridoc », and its template would add the name a second time.
      expect(meta.title).toEqual({ absolute: title });
      expect(meta.description).toBe(lead);
      expect(meta.openGraph).toMatchObject({ title, description: lead });
      expect(meta.twitter).toMatchObject({ title, description: lead });
      expect(siteJsonLd(locale)["@graph"][0]?.description).toBe(lead);
    }
    expect([fr.meta.title, en.meta.title]).toEqual([PROMISE.fr.title, PROMISE.en.title]);
    const lines = llmsText().split("\n");
    expect(lines).toContain(`> ${PROMISE.en.lead}`);
    expect(lines).toContain(
      `- [Kridoc (en)](${SITE_URL}/en): Checked, encrypted, kept in Canada. In development. Access is by invitation: sign-up and sign-in are closed, and will open when our goal is reached.`,
    );
  });
});

describe("a site for a product in development", () => {
  it("is French by default for search engines (x-default) and points every card at the drawn image", () => {
    const meta = pageMetadata("fr");
    expect(meta.alternates?.languages).toMatchObject({ "x-default": `${SITE_URL}/fr` });
    expect(JSON.stringify(meta.openGraph?.images)).toContain(`${SITE_URL}/og.png`);
    expect(SITE_URL).toBe("https://www.kridoc.com");
  });
  it("declares a WebSite published by Krizaka, and no software: nothing is built yet", () => {
    const graph = siteJsonLd("fr")["@graph"];
    expect(graph.map((n) => n["@type"])).toEqual(["WebSite"]);
    expect(graph[0].publisher["@id"]).toBe("https://www.krizaka.com/#organization");
  });
});

// The repository turns private and the public pages show no link to the code (krizaka-internal#8051); the licence of the code is unchanged.
describe("llms.txt and the code", () => {
  it("llms.txt links no code", () => {
    const text = llmsText();
    expect(text).not.toMatch(/github|repository|licen[cs]e|## Source/i);
    expect(text).not.toMatch(/Apache|\bMIT\b|open[- ]source|\blibre\b/i);
  });
});
