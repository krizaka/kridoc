import { execFile } from "node:child_process";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { expect, test } from "@playwright/test";

import { isPublicPath, PUBLIC_ROUTES } from "../lib/public-routes.mjs";
import en from "../messages/en.json" with { type: "json" };
import fr from "../messages/fr.json" with { type: "json" };

// Journey « access-closed » (krizaka-internal#8050): the built app, started with APP_ACCESS=closed and no database (the project `closed`
// of playwright.config.mts). Every page and route of `app/` is asked through the real server: only the public list answers.
const APP = fileURLToPath(new URL("../app", import.meta.url));
const WEB = dirname(APP);
const DOORS = ["sign-in", "account", "account/keys", "documents", "admin", "admin/users"];

/** One folder of `app/` as an address writes it: a language, a made-up identifier, or its own name. */
function segmentOf(part: string): string {
  if (part === "[locale]") return "fr";
  return part.startsWith("[") ? "x" : part;
}
/** The address of a file of `app/`: its route groups dropped, its parameters filled. */
const addressOf = (file: string) =>
  `/${file
    .split("/")
    .slice(0, -1)
    .filter((part) => !part.startsWith("("))
    .map(segmentOf)
    .join("/")}`;
const addresses = readdirSync(APP, { recursive: true, encoding: "utf8" })
  .filter((file) => /(^|\/)(page\.tsx|route\.tsx?)$/.test(file))
  .map(addressOf);

test("every route outside the public list is closed", async ({ request }) => {
  const asked = [
    ...addresses,
    "/anything.json",
    "/fr/missing.pdf",
    "/.well-known/assetlinks.json",
    "/_next/image?url=%2Fog.png&w=64&q=75",
  ].filter((path) => !isPublicPath(path));
  expect(asked.length, "the census reads the routes that exist").toBeGreaterThan(20);
  const open: string[] = [];
  for (const path of asked) {
    const answer = await request.get(path, { maxRedirects: 0 });
    const body = await answer.text();
    const refused = body.includes("ACCESS_CLOSED") || body.includes('data-testid="product-closed"');
    if (answer.status() !== 403 || !refused) open.push(`${path} ${answer.status()}`);
  }
  expect(open).toEqual([]);
  // A large body goes past the proxy: the route refuses it by itself.
  for (const [method, path] of [
    ["PUT", "/api/storage/v1/objects/a.pdf"],
    ["POST", "/api/documents"],
  ] as const) {
    const answer = await request.fetch(path, { method, data: Buffer.alloc(2_000_000, 0x20) });
    expect(answer.status(), path).toBe(403);
    expect(await answer.text(), path).toContain("ACCESS_CLOSED");
  }
  for (const path of [...PUBLIC_ROUTES, "/robots.txt", "/sitemap.xml", "/llms.txt", "/og.png", "/icon.svg"])
    expect((await request.get(path)).status(), path).toBe(200);
  expect(await (await request.get("/api/healthz")).json()).toMatchObject({ access: "closed", problems: [] });
});

test("the public pages pass the export guard", async ({ baseURL }) => {
  const manifest = createRequire(import.meta.url).resolve("@krizaka/config/package.json");
  const routes = PUBLIC_ROUTES.flatMap((route) => ["--route", route]);
  const guard = [join(dirname(manifest), "bin/krizaka-export-guard.mjs"), "--origin", String(baseURL), ...routes];
  const { stdout } = await promisify(execFile)(process.execPath, [...guard, "--product", "kridoc"], { cwd: WEB });
  expect(stdout).toContain("is clean");
});

test("every file and page a public page names is served", async ({ page, request }) => {
  const named = new Set<string>();
  for (const path of PUBLIC_ROUTES) {
    await page.goto(path);
    const links = await page
      .locator('head link[rel~="icon"], head link[rel="apple-touch-icon"], head link[rel="manifest"], a[href^="/"]')
      .evaluateAll((all) => all.map((link) => link.getAttribute("href") ?? ""));
    for (const link of links) named.add(new URL(link, page.url()).pathname);
  }
  expect(named.size).toBeGreaterThan(1);
  for (const path of named) expect((await request.get(path)).status(), path).toBe(200);
});

test("every door page says closed, in its language, without a form", async ({ page }) => {
  for (const [locale, words] of [
    ["fr", fr.closed],
    ["en", en.closed],
  ] as const)
    for (const door of DOORS) {
      await page.goto(`/${locale}/${door}`);
      await expect(page.getByTestId("product-closed"), `${locale}/${door}`).toContainText(words.title);
      await expect(page.locator("form"), `${locale}/${door}`).toHaveCount(0);
      await expect(page.getByRole("link", { name: words.home })).toHaveAttribute("href", `/${locale}`);
    }
});
