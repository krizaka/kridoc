import { expect, type Page, test } from "@playwright/test";

import en from "../messages/en.json" with { type: "json" };
import fr from "../messages/fr.json" with { type: "json" };
import { ADMIN, signIn } from "./accounts.mts";

/** The page's own animations of a page change, as the browser plays them (@krizaka/ui's motion.css). */
const PAGE_CHANGE = ["kz-page-in", "kz-page-out"];

interface Recorded {
  viewTransitions: string[][];
  slides: number;
  headerTops: number[];
}

/** Records every view transition from now on (runs in the page): the names of the page-change animations it really played. */
function recordViewTransitions() {
  const seen: string[][] = [];
  (globalThis as unknown as Recorded).viewTransitions = seen;
  const start = document.startViewTransition.bind(document);
  document.startViewTransition = (update) => {
    const transition = start(update);
    void transition.ready.then(() => {
      const played = document.getAnimations().map((animation) => (animation as CSSAnimation).animationName);
      seen.push([...new Set(played.filter((name) => name?.startsWith("kz-page")))].sort((a, b) => a.localeCompare(b)));
    });
    return transition;
  };
}
const viewTransitions = (page: Page) => page.evaluate(() => (globalThis as unknown as Recorded).viewTransitions);

/** Counts the table rows that slide from now on (runs in the page). */
function recordSlides() {
  const recorded = globalThis as unknown as Recorded;
  const animate = Element.prototype.animate;
  recorded.slides = 0;
  Element.prototype.animate = function (this: Element, frames, options) {
    if (this.matches("tbody > tr")) recorded.slides += 1;
    return animate.call(this, frames, options);
  };
}
const slides = (page: Page) => page.evaluate(() => (globalThis as unknown as Recorded).slides);

/** Notes where the page's header is, frame after frame, from now on (runs in the page). */
function recordHeaderTops() {
  const tops: number[] = [];
  (globalThis as unknown as Recorded).headerTops = tops;
  const note = () => {
    const header = document.querySelector("header");
    if (header) tops.push(Math.round(header.getBoundingClientRect().top));
    requestAnimationFrame(note);
  };
  note();
}
const headerTops = (page: Page) => page.evaluate(() => [...new Set((globalThis as unknown as Recorded).headerTops)]);

/** Keeps a made-up document through the app's own route (type and malware scan included). */
async function keep(page: Page, title: string) {
  const file = { name: "example.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\n") };
  const answer = await page.request.post("/api/documents", { multipart: { title, file } });
  expect(answer.status()).toBe(201);
}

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
  await page.evaluate(recordViewTransitions);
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

  test("the documents slide to their new place when they are sorted, and are there at once under reduced motion", async ({
    page,
  }) => {
    await signIn(page, ADMIN);
    await page.waitForURL("**/en/account");
    for (const title of ["Example B", "Example A"]) await keep(page, title);
    await page.goto("/en/documents");
    // Newest first: A, then B. The titles from A to Z would not move them, from Z to A does.
    const titles = page.getByRole("table", { name: en.account.documents.table.caption }).getByText(/^Example [AB]$/);
    const sort = page.getByRole("button", { name: en.account.documents.table.title, exact: true });
    await expect(titles).toHaveText(["Example A", "Example B"]);
    await sort.click();
    await page.evaluate(recordSlides);
    await sort.click();
    await expect(titles).toHaveText(["Example B", "Example A"]);
    expect(await slides(page)).toBeGreaterThanOrEqual(2);

    await page.emulateMedia({ reducedMotion: "reduce" });
    const before = await slides(page);
    await sort.click();
    await expect(titles).not.toHaveText(["Example B", "Example A"]);
    expect(await slides(page)).toBe(before);
  });

  test("the public home changes its language without a page movement", async ({ page }) => {
    await page.addInitScript(recordViewTransitions);
    await page.goto("/fr");
    await page.getByRole("button", { name: fr.home.language }).first().click();
    await page.getByRole("link", { name: "English" }).click();
    await page.waitForURL("**/en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect((await viewTransitions(page)).flat()).toEqual([]);
  });

  test("the public home sorts its example documents without moving a row", async ({ page }) => {
    await page.goto("/en");
    const table = page.getByRole("table", { name: en.account.documents.table.caption });
    const firstRow = table.locator("tbody > tr").first();
    await expect(firstRow).toContainText(en.home.documents.lease);
    await page.evaluate(recordSlides);
    await table.getByRole("button", { name: en.account.documents.table.title, exact: true }).click();
    await expect(firstRow).toContainText(en.home.documents.employer);
    expect(await slides(page)).toBe(0);
  });

  test("on a phone, a page left while scrolled keeps its header at the top, menu open and page changing", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    await signIn(page, ADMIN);
    await page.waitForURL("**/en/account");
    for (const number of [1, 2, 3, 4, 5]) await keep(page, `Long list ${number}`);
    await page.goto("/en/documents");
    await expect(page.getByText("Long list 1")).toBeVisible();
    await page.mouse.move(195, 400);
    await page.mouse.wheel(0, 400);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);

    // The account menu opens on the screen, under the header.
    await page.getByRole("button", { name: en.shell.accountMenu }).click();
    await expect(page.getByRole("menuitem", { name: en.shell.signOut })).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menuitem", { name: en.shell.signOut })).toHaveCount(0);

    await page.evaluate(recordHeaderTops);
    await page.getByRole("button", { name: en.shell.openMenu }).click();
    await goToAccount(page);
    expect(await headerTops(page)).toEqual([0]);
  });

  test("under reduced motion the next page is there at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openDocuments(page);
    await goToAccount(page);
    expect((await viewTransitions(page)).flat()).toEqual([]);
  });
});
