import { expect, type Page, test } from "@playwright/test";

import en from "../messages/en.json" with { type: "json" };
import { ADMIN, signIn } from "./accounts.mts";

/** The page's own animations of a page change, as the browser plays them (@krizaka/ui's motion.css). */
const PAGE_CHANGE = ["kz-page-in", "kz-page-out"];

interface Recorded {
  viewTransitions: string[][];
}

/** Records every view transition of the page from now on: the names of the animations it really played. */
const recordViewTransitions = (page: Page) =>
  page.evaluate(() => {
    const seen: string[][] = [];
    (globalThis as unknown as Recorded).viewTransitions = seen;
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      const transition = start(update);
      void transition.ready.then(() => {
        const played = document.getAnimations().map((animation) => (animation as CSSAnimation).animationName);
        seen.push([...new Set(played.filter((name) => name?.startsWith("kz-page")))].sort());
      });
      return transition;
    };
  });
const viewTransitions = (page: Page) => page.evaluate(() => (globalThis as unknown as Recorded).viewTransitions);

/** Goes to « My account » through the menu, as a person does. */
async function goToAccount(page: Page) {
  await page.getByRole("link", { name: en.shell.account, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: en.account.title })).toBeVisible();
}

async function openDocuments(page: Page) {
  await signIn(page, ADMIN);
  await page.waitForURL("**/en/account");
  await page.goto("/en/documents");
  await expect(page.getByRole("heading", { level: 1, name: en.account.documents.title })).toBeVisible();
  await recordViewTransitions(page);
}

test.describe("the motion of the application", () => {
  test("one page fades into the next, once", async ({ page }) => {
    await openDocuments(page);
    await goToAccount(page);
    await expect.poll(() => viewTransitions(page)).toEqual([PAGE_CHANGE]);
  });

  test("a key made on the keys page does not make the page fade", async ({ page }) => {
    const t = en.accountKeys;
    await openDocuments(page);
    await page.getByRole("link", { name: en.shell.keys, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: t.title })).toBeVisible();
    await expect.poll(() => viewTransitions(page)).toEqual([PAGE_CHANGE]);

    await page.getByLabel(t.form.name).fill("motion");
    await page.getByLabel(t.scopes.get).check();
    await page.getByRole("button", { name: t.form.create }).click();
    // The refreshed page shows the key in its list: the change has landed.
    await expect(page.getByRole("table", { name: t.table.caption }).getByText("motion", { exact: true })).toBeVisible();
    expect((await viewTransitions(page)).flat()).toEqual(PAGE_CHANGE);
  });

  test("under reduced motion the next page is there at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openDocuments(page);
    await goToAccount(page);
    expect((await viewTransitions(page)).flat()).toEqual([]);
  });
});
