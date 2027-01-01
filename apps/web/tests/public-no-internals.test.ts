import { ThemeProvider } from "@krizaka/ui/theme";
import { createElement, type ReactNode, useId } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import SignInPage, { generateMetadata as signInMetadata } from "@/app/[locale]/(account)/sign-in/page";
import Home, { generateMetadata as homeMetadata } from "@/app/[locale]/page";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { dataOf } from "@/components/home/page-guard-kit";
import { getDictionary, LOCALES } from "@/lib/i18n";
import { llmsText } from "@/lib/seo";

// The public pages show no internals and no link to the code (founder, 2026-12-24; krizaka-internal#8051). What is read is what
// a visitor or a crawler gets: the rendered pages, the data they carry, their metadata, the answers of the sign-in, llms.txt,
// robots.txt and the sitemap, not only the catalogues.
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "www.kridoc.com" }) }));

const INTERNALS = {
  "code host": /github|gitlab/i,
  service: /postgres|minio|redis|clamav|mailgun|digitalocean|kubernetes|\bS3\b/i,
  runtime: /\bNode(?:\.js)?\b|\bNext\.js\b|\bTauri\b|\bdocker\b/i,
  port: /localhost|127\.0\.0\.1|[a-z0-9]:\d{4,5}\b|\bport \d{2,5}\b/i,
  "setup command": /\b(?:pnpm|npm|npx|yarn)\b|\bgit clone\b/i,
};

const internalsIn = (text: string) =>
  Object.entries(INTERNALS)
    .filter(([, pattern]) => pattern.test(text))
    .map(([kind]) => kind);

/** The page as served, without what only draws it (classes, the marks' paths and the empty `data-node` of an icon's dots). */
const render = (page: ReactNode) =>
  renderToStaticMarkup(createElement(ThemeProvider, null, page))
    .replaceAll(/ class="[^"]*"| data-node=""/g, "")
    .replaceAll(/<path [^>]*>/g, "");

async function publicTexts() {
  const texts: [string, string][] = [
    ["llms.txt", llmsText()],
    ["robots.txt", JSON.stringify(await robots())],
    ["sitemap", JSON.stringify(sitemap())],
  ];
  for (const locale of LOCALES) {
    const params = Promise.resolve({ locale });
    const searchParams = Promise.resolve({});
    texts.push(
      [`home ${locale}`, render(await Home({ params }))],
      [`home ${locale} data`, dataOf(await Home({ params })).join("\n")],
      [`home ${locale} metadata`, JSON.stringify(await homeMetadata({ params }))],
      [`sign-in ${locale}`, render(await SignInPage({ params, searchParams }))],
      [`sign-in ${locale} data`, dataOf(await SignInPage({ params, searchParams })).join("\n")],
      [`sign-in ${locale} metadata`, JSON.stringify(await signInMetadata({ params }))],
      [`sign-in ${locale} answers`, JSON.stringify(getDictionary(locale).auth.errors)],
    );
  }
  return texts;
}

describe("public-no-internals", () => {
  // React also logs each hook that throws in `drawnBy`: expected here, and hundreds of lines.
  beforeAll(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // The sign-in as an invited person sees it: closed, nobody reaches it.
    vi.stubEnv("APP_ACCESS", "invitation");
  });
  afterAll(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each([
    ["code host", "Le code source de Kridoc sur GitHub"],
    ["service", "Stored in PostgreSQL"],
    ["runtime", "Requires Node.js"],
    ["port", "http://localhost:3000"],
    ["setup command", "pnpm install"],
  ])("the guard sees a %s", (kind, text) => {
    expect(internalsIn(text)).toContain(kind);
  });

  it("the data of a page holds what a component of the browser receives and never draws", () => {
    const Hidden = ({ words }: Readonly<{ words: { unused: string } }>) => {
      useId();
      return createElement("p", null, Object.keys(words).length);
    };
    const Frame = ({ children }: Readonly<{ children?: ReactNode }>) =>
      createElement("div", null, children, createElement("a", { href: "https://github.com/krizaka" }));
    const page = createElement(Frame, null, createElement(Hidden, { words: { unused: "GitHub" } }));
    expect(dataOf(page)).toEqual(expect.arrayContaining(["GitHub", "https://github.com/krizaka"]));
  });

  it("no public word names an internal or the code", async () => {
    const texts = await publicTexts();
    expect(texts.map(([name]) => name)).toEqual([
      "llms.txt",
      "robots.txt",
      "sitemap",
      ...["fr", "en"].flatMap((locale) => [
        `home ${locale}`,
        `home ${locale} data`,
        `home ${locale} metadata`,
        `sign-in ${locale}`,
        `sign-in ${locale} data`,
        `sign-in ${locale} metadata`,
        `sign-in ${locale} answers`,
      ]),
    ]);
    const offending = texts.flatMap(([name, text]) => internalsIn(text).map((kind) => `${name}: ${kind}`));
    expect(offending).toEqual([]);
  });
});
