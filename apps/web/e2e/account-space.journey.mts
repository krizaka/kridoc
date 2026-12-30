import { expect, type Page, test } from "@playwright/test";

import en from "../messages/en.json" with { type: "json" };
import fr from "../messages/fr.json" with { type: "json" };
import { ADMIN, MEMBER, signIn } from "./accounts.mts";

/** The signed-in pages and the menu entry each one owns. */
const MEMBER_PAGES = [
  ["documents", en.shell.documents],
  ["account", en.shell.account],
  ["account/keys", en.shell.keys],
] as const;
const ADMIN_PAGES = [...MEMBER_PAGES, ["admin/users", en.shell.users], ["admin/storage", en.shell.storage]] as const;

/**
 * Opens each page: its own menu entry is the one marked as current, and no other entry of the menu is. The count stays
 * inside the menu: a page's own section nav (the account settings' « Profile ») marks its current section too.
 */
async function expectEachPageMarked(page: Page, pages: readonly (readonly [string, string])[]) {
  const menu = page.getByRole("navigation", { name: en.shell.navigation });
  for (const [path, label] of pages) {
    await page.goto(`/en/${path}`);
    await expect(menu.getByRole("link", { name: label, exact: true }), path).toHaveAttribute("aria-current", "page");
    await expect(menu.locator('[aria-current="page"]'), path).toHaveCount(1);
  }
}

test.describe("the client space", () => {
  test("the menu marks the open page, and only it, for a member", async ({ page }) => {
    await signIn(page, MEMBER);
    await page.waitForURL("**/en/account");
    await expectEachPageMarked(page, MEMBER_PAGES);
  });

  test("a member signs in, sees their account and an empty documents list, then signs out", async ({ page }) => {
    await signIn(page, MEMBER);
    await page.waitForURL("**/en/account");
    await expect(page.getByRole("heading", { level: 1, name: en.account.title })).toBeVisible();
    await expect(page.getByRole("heading", { name: MEMBER.email })).toBeVisible();
    await page.goto("/en/documents");
    await expect(page.getByText(en.account.documents.empty)).toBeVisible();

    await page.getByRole("button", { name: en.shell.accountMenu }).click();
    await page.getByRole("menuitem", { name: en.shell.signOut }).click();
    await page.waitForURL("**/en/sign-in");
    // The session is gone: the space sends back to the sign-in.
    await page.goto("/en/account");
    await page.waitForURL("**/en/sign-in?next=%2Fen%2Faccount");
  });

  for (const [locale, t] of [
    ["en", en],
    ["fr", fr],
  ] as const) {
    for (const scheme of ["light", "dark"] as const) {
      test(`the account page shows the password section in ${locale}, ${scheme} theme, on a phone`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ colorScheme: scheme });
        await signIn(page, MEMBER, locale);
        await page.waitForURL(`**/${locale}/account`);
        await expect(page.getByRole("heading", { name: t.account.settings.passwordTitle })).toBeVisible();
        await expect(page.getByLabel(t.account.settings.passwordCurrent)).toBeVisible();
        await expect(page.getByLabel(t.account.settings.passwordNext)).toBeVisible();
        await expect(page.getByRole("button", { name: t.account.settings.passwordSubmit })).toBeVisible();
      });
    }
  }

  test("a wrong current password is refused with the catalogue's words", async ({ page }) => {
    await signIn(page, MEMBER);
    await page.waitForURL("**/en/account");
    await page.getByLabel(en.account.settings.passwordCurrent).fill("not-the-password-123");
    await page.getByLabel(en.account.settings.passwordNext).fill("a-brand-new-journey-password");
    await page.getByRole("button", { name: en.account.settings.passwordSubmit }).click();
    await expect(page.getByText(en.auth.errors.CURRENT_PASSWORD_WRONG)).toBeVisible();
  });

  test("a visitor without a session is sent to the sign-in", async ({ page }) => {
    await page.goto("/fr/account");
    await page.waitForURL("**/fr/sign-in?next=%2Ffr%2Faccount");
    await expect(page.getByLabel(fr.auth.signIn.email)).toBeVisible();
  });

  test("the space speaks French", async ({ page }) => {
    await signIn(page, MEMBER, "fr");
    await page.waitForURL("**/fr/account");
    await expect(page.getByRole("heading", { level: 1, name: fr.account.title })).toBeVisible();
    await page.goto("/fr/documents");
    await expect(page.getByText(fr.account.documents.empty)).toBeVisible();
  });

  test("a wrong password stays on the sign-in with the catalogue's words", async ({ page }) => {
    await signIn(page, { email: MEMBER.email, password: "not-the-password-123" });
    await expect(page.getByText(en.auth.errors.INVALID_CREDENTIALS)).toBeVisible();
  });
});

test.describe("the admin", () => {
  test("an administrator signs in and lists the users with their roles", async ({ page }) => {
    await signIn(page, ADMIN);
    await page.waitForURL("**/en/account");
    await page.getByRole("link", { name: en.shell.users }).click();
    await page.waitForURL("**/en/admin/users");
    await expect(page.getByRole("heading", { level: 1, name: en.usersAdmin.title })).toBeVisible();
    const table = page.getByRole("table", { name: en.usersAdmin.caption });
    await expect(table.getByText(ADMIN.email)).toBeVisible();
    await expect(table.getByText(MEMBER.email)).toBeVisible();
    await expect(table.getByText(en.usersAdmin.roles.ADMIN, { exact: true })).toBeVisible();
    await expect(table.getByText(en.usersAdmin.roles.USER, { exact: true })).toBeVisible();
    await page.getByRole("link", { name: en.shell.storage }).click();
    await page.waitForURL("**/en/admin/storage");
  });

  test("the menu marks the open page, and only it, for an administrator", async ({ page }) => {
    await signIn(page, ADMIN);
    await page.waitForURL("**/en/account");
    await expectEachPageMarked(page, ADMIN_PAGES);
  });

  test("a member does not find the users screen", async ({ page }) => {
    await signIn(page, MEMBER);
    await page.waitForURL("**/en/account");
    expect((await page.goto("/en/admin/users"))?.status()).toBe(404);
    await page.goto("/en/account");
    await expect(page.getByRole("link", { name: en.shell.users })).toHaveCount(0);
  });
});
