import { auditPage } from "@krizaka/a11y-audit";
import { expect, type Locator, type Page, test } from "@playwright/test";

import en from "../messages/en.json" with { type: "json" };
import fr from "../messages/fr.json" with { type: "json" };

/* The home as a visitor meets it (krizaka-internal#8650): both languages, both themes, from the smallest phone to the desktop. */
const HOMES = [
  ["fr", fr],
  ["en", en],
] as const;
const THEMES = ["light", "dark"] as const;

/** The picker of files, and the verdict of the one on the lane. */
const files = (page: Page) => page.getByRole("radio");
const verdict = (page: Page) => page.locator(".kz-lane-verdict");
/** The lane once its file has arrived: its colours and its places are the final ones. */
const settled = (page: Page) =>
  page.locator(".kz-lane").evaluate(async (lane) => {
    const running = lane.getAnimations({ subtree: true }).filter(({ effect }) => effect?.getTiming().iterations === 1);
    await Promise.all(running.map(({ finished }) => finished.catch(() => null)));
  });

const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
/** The state of the product, said over the title. */
const stateOf = (page: Page, t: typeof fr) => page.getByText(t.home.hero.eyebrow);

/** The page at a size and in a theme, once its faces are loaded. */
async function open(page: Page, locale: string, size: [number, number], colorScheme: "light" | "dark" = "light") {
  await page.setViewportSize({ width: size[0], height: size[1] });
  await page.emulateMedia({ colorScheme });
  await page.goto(`/${locale}`);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

/** Whether the whole element is inside the screen, without a scroll. */
async function insideFirstScreen(page: Page, element: Locator): Promise<boolean> {
  const box = await element.boundingBox();
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  return !!box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height;
}

test.describe("the home", () => {
  test("the promise and the closed state fit the first screen", async ({ page }) => {
    for (const [locale, t] of HOMES)
      for (const size of [
        [1440, 900],
        [390, 844],
        [360, 640],
        [320, 568],
      ] as [number, number][]) {
        await open(page, locale, size);
        const at = `/${locale} at ${size.join(" × ")}`;
        await expect(h1(page)).toContainText(t.home.hero.kept);
        expect(await insideFirstScreen(page, h1(page)), `the h1 of ${at}`).toBe(true);
        expect(await insideFirstScreen(page, stateOf(page, t)), `the state of ${at}`).toBe(true);
        // A computer shows the file, its four checks and the stamp too; the details under them may be lower.
        if (size[0] === 1440)
          expect(
            await insideFirstScreen(page, page.getByText(t.home.file.hints.seal).first()),
            `the checks of ${at}`,
          ).toBe(true);
      }
  });

  test("the tab says the validated title", async ({ page }) => {
    await page.goto("/fr");
    await expect(page).toHaveTitle("Kridoc\u00a0: les documents de vos clients, gardés au Canada");
    await page.goto("/en");
    await expect(page).toHaveTitle("Kridoc: your clients’ documents, kept in Canada");
  });

  test("nothing scrolls sideways", async ({ page }) => {
    for (const [locale] of HOMES)
      for (const width of [320, 360, 390, 768, 1440]) {
        await open(page, locale, [width, 844]);
        // The page hides its own overflow, so each element is measured: one that passes the edge is named.
        const outside = await page.evaluate(() => {
          const { clientWidth } = document.documentElement;
          return [...document.body.querySelectorAll("*")]
            .filter((element) => {
              const { left, right, width: own } = element.getBoundingClientRect();
              return own > 1 && (right > clientWidth + 0.5 || left < -0.5);
            })
            .map((element) => element.outerHTML.slice(0, 120));
        });
        expect(outside, `/${locale} at ${width} px`).toEqual([]);
        expect(await page.evaluate(() => document.body.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      }
  });

  test("the home has no serious finding at both widths, in both themes", async ({ page }) => {
    test.slow();
    for (const [locale, t] of HOMES)
      for (const colorScheme of THEMES)
        for (const width of [390, 1440]) {
          await open(page, locale, [width, 900], colorScheme);
          // Each verdict is another state of the page: accepted, refused, pending.
          for (const [index, { tab, name }] of Object.values(t.home.file.cases).entries()) {
            await files(page).nth(index).click();
            await expect(page.locator(".kz-lane-from")).toContainText(name);
            await settled(page);
            expect(await auditPage(page), `/${locale}, ${colorScheme}, ${width} px, « ${tab} »`).toEqual([]);
          }
        }
  });

  test("a file is picked by keyboard", async ({ page }) => {
    for (const [locale, t] of HOMES)
      for (const width of [390, 1440]) {
        await open(page, locale, [width, 900]);
        const [clean, ...others] = Object.values(t.home.file.cases);
        await files(page).first().focus();
        await expect(verdict(page)).toContainText(clean?.outcome ?? "");
        for (const [index, { outcome }] of others.entries()) {
          await page.keyboard.press("ArrowDown");
          await expect(files(page).nth(index + 1)).toBeFocused();
          await expect(files(page).nth(index + 1)).toHaveAttribute("aria-checked", "true");
          await expect(verdict(page)).toContainText(outcome);
        }
      }
  });

  test("less movement asked, nothing on the lane moves by itself", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const [locale, t] of HOMES) {
      await open(page, locale, [1440, 900]);
      await page.locator(".kz-lane").scrollIntoViewIfNeeded();
      await expect(verdict(page)).toContainText(t.home.file.outcomes.accepted);
      await expect(page.getByRole("button", { name: t.home.file.pause })).toHaveCount(0);
      const moving = await page
        .locator("main")
        .evaluate(
          (main) => main.getAnimations({ subtree: true }).filter(({ playState }) => playState === "running").length,
        );
      expect(moving, `/${locale}`).toBe(0);
    }
  });

  test("the planned place is said in words, and takes no key", async ({ page }) => {
    for (const [locale, t] of HOMES)
      for (const width of [360, 1440]) {
        await open(page, locale, [width, 900]);
        const section = page.locator("section").filter({ has: page.locator("#lieux") });
        await expect(section.getByText(t.home.places.name)).toBeVisible();
        await expect(section).toContainText(t.home.places.detail);
        await expect(section.locator("a, button, input, select, [tabindex]")).toHaveCount(0);
      }
  });

  test("a setting moved leaves its line, and sends nothing", async ({ page }) => {
    for (const [locale, t] of HOMES) {
      await open(page, locale, [1440, 900]);
      const slider = page.getByRole("slider", { name: t.home.rules.size });
      const lines = page.locator(".kz-settings-history li");
      await expect(lines).toHaveCount(1);
      await page.waitForLoadState("networkidle");
      const sent: string[] = [];
      page.on("request", (request) => sent.push(`${request.method()} ${request.url()}`));
      await slider.focus();
      await page.keyboard.press("End");
      await expect(lines).toHaveCount(2);
      const said = (count: number) => t.home.rules.megabytes.replace("{count}", String(count));
      await expect(lines.first()).toContainText(said(25));
      await expect(lines.first()).toContainText(said(100));
      expect(sent, "the setting sends nothing").toEqual([]);
      page.removeAllListeners("request");
    }
  });

  test("the home shows the validated sections in order in both languages", async ({ page }) => {
    for (const [locale, t] of HOMES) {
      await open(page, locale, [1440, 900]);
      await expect(h1(page)).toHaveCount(1);
      const { file, places, rules, closing } = t.home;
      await expect(page.locator("main").getByRole("heading", { level: 2 })).toHaveText([
        file.label,
        places.title,
        rules.title,
        closing.title,
      ]);
    }
  });

  test("the home is usable by keyboard", async ({ page }) => {
    for (const [locale, t] of HOMES) {
      await open(page, locale, [1440, 900]);
      const focused = page.locator(":focus");
      await page.keyboard.press("Tab");
      await expect(focused).toHaveText(t.home.bar.skip);
      await expect(focused).toBeInViewport();
      await page.keyboard.press("Enter");
      await expect(page.locator("main")).toBeFocused();

      await page.goto(`/${locale}`);
      const reached: string[] = [];
      // The page's own controls, after the skip link: the development server adds a button of its own at the end.
      // One stop for the picker of files: the arrows walk its choices.
      const stop = ["a[href]", "button:not([tabindex='-1'])", "[role=slider]"].map((it) => `${it}:visible`);
      const controls = page.locator("header, main, footer").locator(stop.join(", "));
      const stops = 1 + (await controls.count());
      for (let pressed = 0; pressed < stops; pressed += 1) {
        await page.keyboard.press("Tab");
        const seen = await focused.evaluate((element) => {
          const { boxShadow, outlineStyle, outlineWidth } = getComputedStyle(element);
          const ring = boxShadow !== "none" || (outlineStyle !== "none" && outlineWidth !== "0px");
          return { name: element.getAttribute("aria-label") ?? element.textContent ?? element.id, ring };
        });
        expect(seen.ring, `« ${seen.name} » shows its focus`).toBe(true);
        reached.push(seen.name);
      }
      expect(reached).toContain(t.home.bar.rules);
      expect(reached.filter((name) => name === t.home.contact)).toHaveLength(4);
    }
  });

  test("the home opens without an error in the console", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    page.on("pageerror", (error) => errors.push(error.message));
    for (const [locale] of HOMES)
      for (const size of [
        [1440, 900],
        [390, 844],
      ] as [number, number][]) {
        await open(page, locale, size);
        await page.waitForLoadState("networkidle");
      }
    expect(errors).toEqual([]);
  });

  test("a phone finds the page's section and the language in the menu", async ({ page }) => {
    await open(page, "fr", [390, 844]);
    await page.getByRole("button", { name: fr.home.bar.openMenu }).click();
    const menu = page.getByRole("navigation", { name: fr.home.navLabel });
    await expect(menu.getByRole("link", { name: "English" })).toHaveAttribute("href", "/en");
    await menu.getByRole("link", { name: fr.home.bar.rules }).click();
    await expect(page.getByRole("heading", { name: fr.home.rules.title })).toBeInViewport();
  });
});
