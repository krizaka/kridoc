import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";

import { getDictionary } from "@/lib/i18n";

import { AccountProviders } from "./AccountProviders";
import { AccountSettingsPanel } from "./AccountSettingsPanel";
import { SignedInShell } from "./SignedInShell";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }) }));

const t = getDictionary("en");
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const APP_ROOT = here("../");

const sourceOf = (file: string) => ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest);

const isClientFile = (file: string) => {
  const [first] = sourceOf(file).statements;
  return (
    !!first &&
    ts.isExpressionStatement(first) &&
    ts.isStringLiteral(first.expression) &&
    first.expression.text === "use client"
  );
};

/** The file a local import names (`@/…` or relative); a package's import is none of ours. */
function localFileOf(from: string, specifier: string): string | undefined {
  if (!specifier.startsWith("@/") && !specifier.startsWith(".")) return undefined;
  const base = specifier.startsWith("@/") ? resolve(APP_ROOT, specifier.slice(2)) : resolve(dirname(from), specifier);
  return [`${base}.ts`, `${base}.tsx`].find((file) => existsSync(file));
}

/** The names the other file exports, whatever this one calls them; a namespace brings every export, so it is named as a whole. */
function boundNamesOf(bindings: ts.NamedImportBindings | undefined): string[] {
  if (!bindings) return [];
  if (ts.isNamespaceImport(bindings)) return [`* as ${bindings.name.text}`];
  return bindings.elements
    .filter((element) => !element.isTypeOnly)
    .map((element) => (element.propertyName ?? element.name).text);
}

/** What an import brings at run time: the types are erased, so they cross the client boundary freely. */
function valueNamesOf({ importClause }: ts.ImportDeclaration): string[] {
  if (!importClause || importClause.isTypeOnly) return [];
  const named = boundNamesOf(importClause.namedBindings);
  return importClause.name ? [importClause.name.text, ...named] : named;
}

const isComponentName = (name: string) => /^[A-Z][a-z]/.test(name);

/** The values, other than components, that a server file takes from a client file: each one arrives as a client reference. */
function valuesTakenFromClientFiles(file: string, source = sourceOf(file)): string[] {
  return source.statements
    .filter((statement) => ts.isImportDeclaration(statement))
    .flatMap((statement) => {
      const target = localFileOf(file, (statement.moduleSpecifier as ts.StringLiteral).text);
      if (!target || !isClientFile(target)) return [];
      return valueNamesOf(statement)
        .filter((name) => !isComponentName(name))
        .map((name) => `${file.slice(APP_ROOT.length)} takes ${name} from ${target.slice(APP_ROOT.length)}`);
    });
}

const serverFiles = () =>
  ["app", "components"]
    .flatMap((folder) =>
      readdirSync(resolve(APP_ROOT, folder), { recursive: true, encoding: "utf8" }).map((path) =>
        resolve(APP_ROOT, folder, path),
      ),
    )
    .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test.") && !isClientFile(file));

function shellOf(isAdmin: boolean, current: "documents" | "account" | "users" | "storage" = "documents") {
  return renderToStaticMarkup(
    <SignedInShell
      locale="en"
      account={{ email: "demo.member@example.com", isAdmin }}
      current={current}
      title={t.account.title}
      labels={t.shell}
    >
      <p>page content</p>
    </SignedInShell>,
  );
}

describe("SignedInShell", () => {
  it("wraps the page in the app shell with its header, one account menu and the content", () => {
    const html = shellOf(false);
    expect(html).toContain("page content");
    expect(html).toContain(`aria-label="${t.shell.accountMenu}"`);
    expect(html).toContain("<h1");
    expect(html.match(new RegExp(`aria-label="${t.shell.accountMenu}"`, "g"))).toHaveLength(1);
  });

  it("draws the current Kridoc mark", () => {
    const brand = /<svg[^>]*viewBox="80 80 240 240"[\s\S]*?<\/svg>/.exec(shellOf(false))?.[0];
    expect(brand).toContain('fill="#2c6ae8"');
    expect(brand).toContain('fill="#2355ba"');
    expect(brand).not.toContain("Gradient");
  });

  it("marks the current destination", () => {
    expect(shellOf(false, "account")).toMatch(/aria-current="page"[^>]*>|>[^<]*<[^>]*aria-current="page"/);
  });

  it("the page names live outside the client file", () => {
    const owner = here("../lib/shell-page.ts");
    expect(existsSync(owner)).toBe(true);
    expect(isClientFile(owner)).toBe(false);
    for (const importer of [
      "./SignedInShell.tsx",
      "../app/[locale]/(account)/documents/page.tsx",
      "../app/[locale]/(account)/account/page.tsx",
      "../app/[locale]/(account)/account/keys/page.tsx",
      "../app/[locale]/(admin)/admin/storage/page.tsx",
      "../app/[locale]/(admin)/admin/users/page.tsx",
    ])
      expect(readFileSync(here(importer), "utf8"), importer).toContain('from "@/lib/shell-page"');
  });

  it.each([
    ["a value", 'import { shellNames } from "./SignedInShell";', ["shellNames"]],
    ["a value renamed as a component", 'import { shellNames as Names } from "./SignedInShell";', ["shellNames"]],
    ["a namespace", 'import * as Shell from "./SignedInShell";', ["* as Shell"]],
    ["a component renamed as a value", 'import { SignedInShell as shell } from "./SignedInShell";', []],
    ["a type", 'import { type ShellLabels as labels } from "./SignedInShell";', []],
    ["a server file", 'import * as pages from "@/lib/shell-page";', []],
  ])("the client-file guard reads %s", (_case, text, taken) => {
    const file = here("./page.tsx");
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
    expect(valuesTakenFromClientFiles(file, source)).toEqual(
      taken.map((name) => `components/page.tsx takes ${name} from components/SignedInShell.tsx`),
    );
  });

  it("no server file takes a value from a client file", () => {
    expect(serverFiles().flatMap((file) => valuesTakenFromClientFiles(file))).toEqual([]);
  });

  it("shows the Admin entries to an administrator only", () => {
    expect(shellOf(true)).toContain(t.shell.admin);
    expect(shellOf(false)).not.toContain(t.shell.admin);
    expect(shellOf(false)).not.toContain("/en/admin/");
    expect(shellOf(true)).toContain("/en/admin/users");
  });
});

describe("account settings", () => {
  it("renders the profile card on AccountSettings", () => {
    const html = renderToStaticMarkup(
      <AccountProviders>
        <AccountSettingsPanel locale="en" email="demo.member@example.com" labels={t.account.settings} />
      </AccountProviders>,
    );
    expect(html).toContain("demo.member@example.com");
    expect(html).toContain(t.account.settings.language);
    expect(html).toContain(t.account.settings.passwordCurrent);
  });

  it("leaves no hand-built frame: the old layouts and the old sign-out button are gone", () => {
    expect(existsSync(here("../app/[locale]/(admin)/layout.tsx"))).toBe(false);
    expect(existsSync(here("../app/[locale]/(account)/layout.tsx"))).toBe(false);
    expect(existsSync(here("./SignOutButton.tsx"))).toBe(false);
  });
});
