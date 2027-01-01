/* Search engines and AI assistants (the Krizaka family contract, krizaka-seo-family, @krizaka/config): canonical, hreflang, social cards
   and the JSON-LD of the site, every node leading back to the Krizaka Organization (the publisher). */
import type { Metadata } from "next";

import { closedState } from "@/lib/home/closed-state";
import { getDictionary, type Locale } from "@/lib/i18n";
import { KRIZAKA_URL, SITE_URL } from "@/lib/site";

export const ORG_ID = `${KRIZAKA_URL}/#organization`;
const ORG = { "@type": "Organization", "@id": ORG_ID, name: "Krizaka", url: KRIZAKA_URL };
/** The social card, drawn at build by app/og.png/route.tsx. */
export const OG_IMAGE = `${SITE_URL}/og.png`;

/** The search bots and AI crawlers the whole family welcomes - the same list on every site. */
export const CRAWLERS = [
  "Googlebot",
  "Google-Extended",
  "Bingbot",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-SearchBot",
  "Claude-User",
  "ClaudeBot",
  "anthropic-ai",
  "Applebot",
  "Applebot-Extended",
  "CCBot",
] as const;

export function pageMetadata(locale: Locale): Metadata {
  const { home, meta } = getDictionary(locale);
  const url = `${SITE_URL}/${locale}`;
  return {
    title: { absolute: meta.title },
    description: home.hero.lead,
    alternates: {
      canonical: url,
      languages: { en: `${SITE_URL}/en`, fr: `${SITE_URL}/fr`, "x-default": `${SITE_URL}/fr` },
    },
    openGraph: {
      type: "website",
      siteName: meta.siteName,
      title: meta.title,
      description: home.hero.lead,
      url,
      locale: locale === "en" ? "en_CA" : "fr_CA",
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: meta.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title,
      description: home.hero.lead,
      images: [OG_IMAGE],
    },
  };
}

/** The site, published by Krizaka. No SoftwareApplication: Kridoc is in development and not open, nothing is offered yet. */
export function siteJsonLd(locale: Locale) {
  const t = getDictionary(locale);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: t.meta.siteName,
        description: t.home.hero.lead,
        inLanguage: ["fr", "en"],
        publisher: ORG,
      },
    ],
  };
}

/** llms.txt (llmstxt.org): what the site is, its key pages, and the way back to the family. Words come from messages/. */
export function llmsText(): string {
  const { home, meta } = getDictionary("en");
  return `# ${meta.siteName}

> ${home.hero.lead}

## Key pages

- [${home.title} (fr)](${SITE_URL}/fr)
- [${home.title} (en)](${SITE_URL}/en): ${home.hero.checked} ${home.hero.sealed} ${home.hero.kept} ${closedState(home)}

## Publisher

- [Krizaka](${KRIZAKA_URL}): the company, a software studio in Montréal

Languages: French and English. Sitemap: ${SITE_URL}/sitemap.xml
`;
}
