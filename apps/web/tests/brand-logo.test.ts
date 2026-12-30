import { readFileSync, writeFileSync } from "node:fs";

import { ProductLogo } from "@krizaka/ui";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GET as socialCard } from "@/app/og.png/route";
import { BRAND_MARK_FILE } from "@/lib/brand-mark";

/* krizaka-internal#4212, #7981: Kridoc shows the current mark of @krizaka/ui, never an older drawing. The file is the small drawing
   (below 32 px), still, in fixed colours: a favicon has no page theme. */
const small = () =>
  renderToStaticMarkup(createElement(ProductLogo, { id: "kridoc", size: 24, animated: false, theme: "light" }));

describe("the Kridoc logo", () => {
  it("is the flat two-blue crane of the current @krizaka/ui", () => {
    const svg = small();
    expect(svg).toContain('fill="#2c6ae8"');
    expect(svg).toContain('fill="#2355ba"');
    expect(svg).not.toContain("Gradient");
  });

  it("is the favicon file (app/icon.svg), in step with the installed package", () => {
    if (process.env.UPDATE_BRAND_MARK === "1") writeFileSync(BRAND_MARK_FILE, `${small()}\n`);
    expect(readFileSync(BRAND_MARK_FILE, "utf8").trim()).toBe(small());
  });

  it("is on the social card", async () => {
    const res = await socialCard();
    expect(res.headers.get("content-type")).toBe("image/png");
    expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(5000);
  });
});
