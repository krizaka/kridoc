import { ThemeProvider } from "@krizaka/ui/theme";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import SignInPage, { generateMetadata as signInMetadata } from "@/app/[locale]/(account)/sign-in/page";
import Home from "@/app/[locale]/page";
import { LOCALES } from "@/lib/i18n";
import { llmsText, pageMetadata } from "@/lib/seo";

// The public pages show no internals and no link to the code (founder, 2026-12-24; krizaka-internal#8051). What is read is what
// a visitor or a crawler gets: the rendered pages, their metadata and llms.txt, not only the catalogues.
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/env", () => ({ readEnv: () => ({ AUTH_ENABLED: "on", AUTH_SIGNUP: "closed" }) }));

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

/** The page as served, without what only draws it (classes, the marks' paths). */
const render = (page: ReactNode) =>
  renderToStaticMarkup(createElement(ThemeProvider, null, page))
    .replaceAll(/ class="[^"]*"/g, "")
    .replaceAll(/<path [^>]*>/g, "");

async function publicTexts() {
  const texts: [string, string][] = [["llms.txt", llmsText()]];
  for (const locale of LOCALES) {
    const params = Promise.resolve({ locale });
    const searchParams = Promise.resolve({});
    texts.push(
      [`home ${locale}`, render(await Home({ params }))],
      [`home ${locale} metadata`, JSON.stringify(pageMetadata(locale))],
      [`sign-in ${locale}`, render(await SignInPage({ params, searchParams }))],
      [`sign-in ${locale} metadata`, JSON.stringify(await signInMetadata({ params }))],
    );
  }
  return texts;
}

describe("public-no-internals", () => {
  it.each([
    ["code host", "Le code source de Kridoc sur GitHub"],
    ["service", "Stored in PostgreSQL"],
    ["runtime", "Requires Node.js"],
    ["port", "http://localhost:3000"],
    ["setup command", "pnpm install"],
  ])("the guard sees a %s", (kind, text) => {
    expect(internalsIn(text)).toContain(kind);
  });

  it("no public word names an internal or the code", async () => {
    const texts = await publicTexts();
    expect(texts).toHaveLength(9);
    const offending = texts.flatMap(([name, text]) => internalsIn(text).map((kind) => `${name}: ${kind}`));
    expect(offending).toEqual([]);
  });
});
