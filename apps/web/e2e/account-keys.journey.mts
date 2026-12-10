import { mkdirSync } from "node:fs";

import { expect, type Page, test } from "@playwright/test";

import en from "../messages/en.json" with { type: "json" };
import fr from "../messages/fr.json" with { type: "json" };
import { ADMIN, MEMBER } from "./accounts.mts";

const CAPTURES = process.env.KEYS_CAPTURES_DIR;

async function signIn(page: Page, who: { email: string; password: string }, locale: "en" | "fr" = "en") {
  const t = (locale === "en" ? en : fr).auth.signIn;
  await page.goto(`/${locale}/sign-in`);
  await page.getByLabel(t.email).fill(who.email);
  await page.getByLabel(t.password).fill(who.password);
  await page.getByRole("button", { name: t.submit }).click();
  await page.waitForURL(`**/${locale}/account`);
}

test.describe("the account's API keys", () => {
  test("an account creates a key (shown once), lists it, revokes it, and another account sees none of it", async ({
    page,
  }) => {
    const t = en.accountKeys;
    await signIn(page, ADMIN);
    await page.getByRole("link", { name: en.account.keysLink }).click();
    await page.waitForURL("**/en/account/keys");
    await expect(page.getByText(t.empty)).toBeVisible();

    await page.getByLabel(t.form.name).fill("verikora");
    await page.getByLabel(t.scopes.put).check();
    await page.getByLabel(t.scopes.get).check();
    await page.getByRole("button", { name: t.form.create }).click();
    const shown = page.getByText(/^kdk_test_[0-9a-f]{12}_/);
    await expect(shown).toBeVisible();
    const table = page.getByRole("table", { name: t.table.caption });
    await expect(table.getByText("verikora", { exact: true })).toBeVisible();
    await expect(table.getByText(t.statuses.active)).toBeVisible();
    await expect(table.getByText(await shown.innerText(), { exact: false })).toHaveCount(0);

    await page.getByRole("button", { name: t.created.done }).click();
    await expect(shown).toHaveCount(0);
    await page.reload();
    await expect(shown).toHaveCount(0);

    await page.getByRole("button", { name: t.revoke }).click();
    await page.getByRole("button", { name: t.revokeConfirm }).click();
    await expect(table.getByText(t.statuses.revoked)).toBeVisible();
  });

  test("an account without a storage space is refused with the catalogue's words, and sees no other account's keys", async ({
    page,
  }) => {
    await signIn(page, MEMBER);
    await page.goto("/en/account/keys");
    await expect(page.getByText(en.accountKeys.empty)).toBeVisible();
    await page.getByLabel(en.accountKeys.form.name).fill("mine");
    await page.getByLabel(en.accountKeys.scopes.get).check();
    await page.getByRole("button", { name: en.accountKeys.form.create }).click();
    await expect(page.getByText(en.accountKeys.errors.ACCOUNT_KEYS_NO_CLIENT)).toBeVisible();
  });

  test("the page speaks French, and is captured in both themes on desktop and phone", async ({ page }) => {
    await signIn(page, ADMIN, "fr");
    await page.goto("/fr/account/keys");
    await expect(page.getByRole("heading", { level: 1, name: fr.accountKeys.title })).toBeVisible();
    await expect(page.getByText(fr.accountKeys.table.caption)).toBeVisible();
    if (!CAPTURES) return;
    mkdirSync(CAPTURES, { recursive: true });
    for (const [size, viewport] of [
      ["desktop", { width: 1280, height: 900 }],
      ["phone", { width: 390, height: 844 }],
    ] as const)
      for (const theme of ["light", "dark"] as const) {
        await page.setViewportSize(viewport);
        await page.addInitScript((mode) => localStorage.setItem("kz-theme", mode), theme);
        await page.reload();
        // The dark theme is the page without the `light` class (@krizaka/ui theme).
        if (theme === "light") await expect(page.locator("html")).toHaveClass(/light/);
        else await expect(page.locator("html")).not.toHaveClass(/light/);
        await page.screenshot({ path: `${CAPTURES}/account-keys-${size}-${theme}.png`, fullPage: true });
      }
  });
});
