import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { getDictionary } from "@/lib/i18n";

import { AccountSettingsPanel } from "./AccountSettingsPanel";
import { SignedInShell } from "./SignedInShell";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }) }));

const t = getDictionary("en");
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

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
      <AccountSettingsPanel locale="en" email="demo.member@example.com" labels={t.account.settings} />,
    );
    expect(html).toContain("demo.member@example.com");
    expect(html).toContain(t.account.settings.language);
  });

  it("leaves no hand-built frame: the old layouts and the old sign-out button are gone", () => {
    expect(existsSync(here("../app/[locale]/(admin)/layout.tsx"))).toBe(false);
    expect(existsSync(here("../app/[locale]/(account)/layout.tsx"))).toBe(false);
    expect(existsSync(here("./SignOutButton.tsx"))).toBe(false);
  });
});
