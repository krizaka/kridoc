import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { doorsOf } from "@/components/home/page-guard-kit";

import { checkRoutes, exportDirOf, GUARD_BIN, guardArgs, routeOf } from "../../scripts/check-public-export.mjs";
import { PUBLIC_ROUTES, stagedAppFiles } from "./routes.mjs";

/** The export check of the public build (krizaka-internal#7428): a clean export passes; each way out of the list fails. */
let dir: string;
const put = (file: string, text = "<html></html>") => {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), text);
};
const cleanExport = () => {
  for (const route of PUBLIC_ROUTES) {
    put(`${route.slice(1)}/index.html`);
  }
  put("404.html");
  put("_not-found/index.html");
  put("_next/static/chunks/app.js", "export const a = 1;");
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "public-export-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("the exported routes", () => {
  it("are the coming-soon home in both languages, nothing else", () => {
    expect(PUBLIC_ROUTES).toEqual(["/fr", "/en"]);
  });

  it.each(["sign-in", "account", "documents", "admin", "api"])("leave out %s", (word) => {
    expect(PUBLIC_ROUTES.filter((r) => r.split("/").includes(word))).toEqual([]);
    expect(stagedAppFiles().filter((f) => f.split(/[\\/]/).includes(word))).toEqual([]);
  });

  it("are read from a folder or a flat file alike", () => {
    expect(routeOf("/o", "/o/fr/index.html")).toBe("/fr");
    expect(routeOf("/o", "/o/fr.html")).toBe("/fr");
  });
});

describe("the export check", () => {
  it("passes on the public pages and the host's 404", () => {
    cleanExport();
    expect(checkRoutes(dir)).toEqual([]);
  });

  it.each(["fr/sign-in", "en/account", "fr/documents", "en/admin", "es"])(
    "fails on the route /%s and names it",
    (route) => {
      cleanExport();
      put(`${route}/index.html`);
      expect(checkRoutes(dir)).toContain(`route outside the public list: /${route}`);
    },
  );

  it("fails on a missing public route", () => {
    cleanExport();
    rmSync(join(dir, "en"), { recursive: true });
    expect(checkRoutes(dir)).toContain("missing public route: /en");
  });
});

describe("exportDirOf", () => {
  const app = "/repo/apps/web";
  it("defaults to out-public in the app", () => {
    expect(exportDirOf(undefined, app)).toBe("/repo/apps/web/out-public");
  });
  it("refuses a folder outside the app", () => {
    expect(() => exportDirOf("../../etc", app)).toThrow(/outside/);
    expect(() => exportDirOf("/etc", app)).toThrow(/outside/);
  });
});

/** The shared guard judges what the pages carry: red on a sign-in link, green on a clean export. */
describe("the shared export guard", () => {
  const appDir = join(__dirname, "../..");
  const guard = async (folder: string) => {
    const org = await import("@krizaka/org");
    const args = guardArgs(relative(appDir, folder), org);
    return spawnSync(process.execPath, [GUARD_BIN, ...args], { cwd: appDir, encoding: "utf8" });
  };
  it("refuses a folder that could read as an option or leave the app", async () => {
    const org = await import("@krizaka/org");
    expect(() => guardArgs("--help", org)).toThrow(/plain relative path/);
    expect(() => guardArgs("a b; rm", org)).toThrow(/plain relative path/);
    expect(guardArgs("out-public", org)[0]).toBe("./out-public");
  });
  let inside: string;
  beforeEach(() => {
    inside = mkdtempSync(join(appDir, "guard-fixture-"));
    mkdirSync(join(inside, "fr"));
  });
  afterEach(() => rmSync(inside, { recursive: true, force: true }));

  it("is red on an export with a sign-in link", async () => {
    writeFileSync(join(inside, "fr/index.html"), '<html><a href="/fr/sign-in">Sign in</a></html>');
    const run = await guard(inside);
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(/sign-in/i);
  });

  it("is green on a clean export", async () => {
    writeFileSync(join(inside, "fr/index.html"), "<html><p>Hello</p></html>");
    expect((await guard(inside)).status).toBe(0);
  });
});

describe("the doors of an exported page", () => {
  it("are its links, not its words", () => {
    expect(doorsOf('<p>sign-up and sign-in are closed</p><a href="#limites">What is missing</a>')).toEqual([]);
    expect(doorsOf('<a href="/en/sign-in?next=/en">Sign in</a><a href="/en/account">Account</a>')).toEqual([
      "/en/sign-in?next=/en",
      "/en/account",
    ]);
    expect(doorsOf('<a href="/en/sign-up">Sign up</a>')).toEqual(["/en/sign-up"]);
  });

  it("are read in the page's data, where the links of a closed menu are", () => {
    const data = String.raw`<script>self.__next_f.push([1,"[\"$\",\"$L21\",null,{\"href\":\"/fr/sign-in\",\"children\":\"Se connecter\"}]"])</script>`;
    expect(doorsOf(data)).toEqual(["/fr/sign-in"]);
    expect(doorsOf(data.replace("/fr/sign-in", String.raw`/fr/sign-up?a=1\u0026b=2`))).toEqual([
      String.raw`/fr/sign-up?a=1\u0026b=2`,
    ]);
    expect(doorsOf(data.replace("/fr/sign-in", "/fr"))).toEqual([]);
  });
});

/** The built folder (present after `pnpm build:public`): the home in both languages, no server part, no sign-in link. */
describe.skipIf(!existsSync(join(__dirname, "../../out-public")))("the built export", () => {
  const out = join(__dirname, "../../out-public");
  it("holds exactly the public routes and no server file", () => {
    expect(checkRoutes(out)).toEqual([]);
    const all = readdirSync(out, { recursive: true }).map(String);
    expect(all.filter((f) => /(^|\/)(api|sign-in|account|documents|admin)(\/|$)/.test(f))).toEqual([]);
  });
  it.each(["fr", "en"])("has the %s home with no door, in its links or its data", (locale) => {
    const html = readFileSync(join(out, locale, "index.html"), "utf8");
    expect(html).toContain(`lang="${locale}"`);
    expect(doorsOf(html)).toEqual([]);
  });
});
