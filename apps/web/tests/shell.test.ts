import { readFileSync } from "node:fs";
import { join } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import LocaleLayout from "@/app/[locale]/layout";

const read = (...path: string[]) => readFileSync(join(process.cwd(), ...path), "utf8");
const installed = (name: string): string =>
  JSON.parse(read("node_modules", "@krizaka", name, "package.json")).version as string;

async function layoutHtml(): Promise<string> {
  return renderToStaticMarkup(
    await LocaleLayout({ children: createElement("p", null, "page"), params: Promise.resolve({ locale: "fr" }) }),
  );
}

/* krizaka-internal#7981: every page on the current library, in Kridoc's colour, in the theme of the system. */
describe("the shell of every page", () => {
  it("the app runs on the current library", () => {
    for (const name of ["ui", "tokens", "tailwind"])
      expect(installed(name).localeCompare("5.12.0", "en", { numeric: true }), name).toBeGreaterThanOrEqual(0);
  });

  it("the root wears the Kridoc brand", async () => {
    const root = /^<html[^>]*>/.exec(await layoutHtml())?.[0];
    expect(root).toContain('class="brand-kridoc"');
    expect(root).toContain('data-surface="product"');
    expect(read("app", "globals.css")).toMatch(/^@import "@krizaka\/tokens\/brands\/kridoc\.css";$/m);
  });

  it("the theme follows the system by default", async () => {
    const html = await layoutHtml();
    // The script that runs before the first paint: with nothing stored, the mode is the system's.
    expect(html).toContain('m="system"');
    expect(html).not.toMatch(/\bm="(dark|light)"/);
    // The provider takes the same default: a mode passed to it alone would undo the script after hydration.
    expect(read("app", "[locale]", "layout.tsx")).not.toContain("defaultMode");
  });
});
