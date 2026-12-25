import { ThemeProvider } from "@krizaka/ui/theme";
import { createElement, isValidElement, type ReactNode, useId } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import SignInPage, { generateMetadata as signInMetadata } from "@/app/[locale]/(account)/sign-in/page";
import Home, { generateMetadata as homeMetadata } from "@/app/[locale]/page";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { getDictionary, LOCALES } from "@/lib/i18n";
import { llmsText } from "@/lib/seo";

// The public pages show no internals and no link to the code (founder, 2026-12-24; krizaka-internal#8051). What is read is what
// a visitor or a crawler gets: the rendered pages, the data they carry, their metadata, the answers of the sign-in, llms.txt,
// robots.txt and the sitemap, not only the catalogues.
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "www.kridoc.com" }) }));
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

type Component = (props: unknown) => ReactNode;

/** What a component draws, or nothing when it is the browser's: a hook outside a render throws, and its props are its data. */
function drawnBy(component: Component, props: unknown): ReactNode {
  try {
    return component(props);
  } catch {
    return null;
  }
}

/**
 * The data of a built page: what the server hands to the components of the browser is written in the page, drawn or not
 * (krizaka-internal#8010: the footer's words named the code host while no line of the page showed it).
 */
function dataOf(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(dataOf);
  if (!value || typeof value !== "object") return [];
  if (!isValidElement<Record<string, unknown>>(value)) return Object.values(value).flatMap(dataOf);
  const { type, props } = value;
  const own = Object.entries(props).flatMap(([name, prop]) => (name === "className" ? [] : dataOf(prop)));
  return typeof type === "function" ? [...own, ...dataOf(drawnBy(type as Component, props))] : own;
}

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
  beforeAll(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
  afterAll(() => vi.restoreAllMocks());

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
