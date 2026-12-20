import { mkdirSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { ADMIN, signIn } from "./accounts.mts";

const CAPTURES = process.env.PAGES_CAPTURES_DIR;

const THEMES = ["light", "dark"] as const;
const SIZES = [
  ["desktop", { width: 1280, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const;

/** The pages a visitor and an administrator land on, each captured in both themes on desktop and phone (set PAGES_CAPTURES_DIR). */
// The journey exists only when a folder is named: a plain `test:e2e` run has nothing to capture.
const dir = CAPTURES;
test.describe("the pages on the current @krizaka/ui", () => {
  if (!dir) return;
  test("sign-in, account, documents and the administration pages render in both themes", async ({ page }) => {
    mkdirSync(dir, { recursive: true });
    const capture = async (name: string, path: string) => {
      for (const [size, viewport] of SIZES)
        for (const theme of THEMES) {
          await page.setViewportSize(viewport);
          await page.addInitScript((mode) => localStorage.setItem("kz-theme", mode), theme);
          await page.goto(path);
          if (theme === "light") await expect(page.locator("html")).toHaveClass(/light/);
          else await expect(page.locator("html")).not.toHaveClass(/light/);
          await page.screenshot({ path: `${dir}/${name}-${size}-${theme}.png`, fullPage: true });
        }
    };
    await capture("sign-in", "/en/sign-in");
    await signIn(page, ADMIN);
    await page.waitForURL("**/en/account");
    await capture("account", "/en/account");
    await capture("documents", "/en/documents");
    await capture("admin-users", "/en/admin/users");
    await capture("admin-storage", "/en/admin/storage");
  });
});
