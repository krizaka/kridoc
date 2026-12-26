import { ThemeProvider } from "@krizaka/ui/theme";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import Home from "@/app/[locale]/page";
import type { Locale } from "@/lib/i18n";

/** For the tests: the home as a visitor receives it, in a language. */
export async function homeHtml(locale: Locale): Promise<string> {
  const page = await Home({ params: Promise.resolve({ locale }) });
  return renderToStaticMarkup(createElement(ThemeProvider, null, page));
}

/** The addresses a piece of HTML links to, in reading order. */
export const linksOf = (html: string): string[] =>
  [...html.matchAll(/<a\b[^>]*>/g)].map(([tag]) => /\shref="([^"]*)"/.exec(tag)?.[1]?.replaceAll("&amp;", "&") ?? "");

/** The words of a piece of HTML, as they are read. */
export const textOf = (html: string): string =>
  html
    .replaceAll(/<[^<>]*>/g, " ")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&")
    .replaceAll(/[ \n]+/g, " ")
    .trim();

/** The piece of HTML between an opening tag and its close, both given as they are written. */
export function pieceOf(html: string, open: string, close: string): string {
  const start = html.indexOf(open);
  return start < 0 ? "" : html.slice(start, html.indexOf(close, start) + close.length);
}

/** The section of the page with this anchor, or nothing. */
export const sectionOf = (html: string, id: string): string =>
  [...html.matchAll(/<section\b[\s\S]*?<\/section>/g)]
    .map(([section]) => section)
    .find((section) => section.includes(` id="${id}"`)) ?? "";
