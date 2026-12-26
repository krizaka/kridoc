import { auditPage } from "@krizaka/a11y-audit";
import { expect, type Locator, type Page, test } from "@playwright/test";

import en from "../messages/en.json" with { type: "json" };
import fr from "../messages/fr.json" with { type: "json" };

/* The home as a visitor meets it (krizaka-internal#8010, #8086): both languages, both themes, from the smallest phone to the desktop. */
const HOMES = [
  ["fr", fr],
  ["en", en],
] as const;
const THEMES = ["light", "dark"] as const;

/** The picker of files: its tabs, and the one panel shown. */
const fileTabs = (page: Page, t: typeof fr) => page.getByRole("tablist", { name: t.home.file.pick }).getByRole("tab");
const filePanel = (page: Page) => page.getByRole("tabpanel");

const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const stateOf = (page: Page, t: typeof fr) => page.getByText(`${t.home.status}. ${t.home.access}`).first();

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
        await expect(h1(page)).toContainText(t.home.hero.erased);
        expect(await insideFirstScreen(page, h1(page)), `the h1 of ${at}`).toBe(true);
        expect(await insideFirstScreen(page, stateOf(page, t)), `the state of ${at}`).toBe(true);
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

  test("a date never breaks at its hyphen", async ({ page }) => {
    // The day of each row of the table, and the two days of the retention sentence.
    const days = ["2026-12-22", "2026-12-18", "2026-12-10", "2026-12-03", "2036-12-19"];
    for (const [locale] of HOMES)
      for (const width of [320, 360, 390, 414, 768, 1440]) {
        await open(page, locale, [width, 844]);
        const drawn = await page.evaluate((dates) => {
          const linesOf = (node: Node, date: string) => {
            const start = node.textContent?.indexOf(date) ?? -1;
            if (start < 0) return 0;
            const range = document.createRange();
            range.setStart(node, start);
            range.setEnd(node, start + date.length);
            return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size;
          };
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          const nodes: Node[] = [];
          while (walker.nextNode()) nodes.push(walker.currentNode);
          return nodes
            .flatMap((node) => dates.map((date) => ({ date, lines: linesOf(node, date) })))
            .filter(({ lines }) => lines > 0);
        }, days);
        const at = `/${locale} at ${width} px`;
        expect(drawn.length, `the dates of ${at}`).toBeGreaterThanOrEqual(6);
        expect(
          drawn.filter(({ lines }) => lines > 1),
          at,
        ).toEqual([]);
      }
  });

  test("the home passes the accessibility audit", async ({ page }) => {
    for (const [locale, t] of HOMES)
      for (const colorScheme of THEMES)
        for (const width of [390, 1440]) {
          await open(page, locale, [width, 900], colorScheme);
          const at = `/${locale}, ${colorScheme}, ${width} px`;
          expect(await auditPage(page), at).toEqual([]);
          // The refusal is another state of the page: the field is marked, its sentence replaces the date.
          await page.getByLabel(t.storageAdmin.retentionDays.label).fill("29");
          expect(await auditPage(page), `${at}, refused`).toEqual([]);
        }
  });

  test("every file case passes the accessibility audit", async ({ page }) => {
    for (const [locale, t] of HOMES)
      for (const colorScheme of THEMES)
        for (const width of [390, 1440]) {
          await open(page, locale, [width, 900], colorScheme);
          for (const { tab, given } of Object.values(t.home.file.cases)) {
            await fileTabs(page, t).filter({ hasText: tab }).click();
            await expect(filePanel(page)).toContainText(given);
            // A panel enters with a short fade: its colours are the page's once it has ended.
            await filePanel(page).evaluate((panel) =>
              Promise.all(panel.getAnimations().map(({ finished }) => finished)),
            );
            expect(await auditPage(page), `/${locale}, ${colorScheme}, ${width} px, « ${tab} »`).toEqual([]);
          }
        }
  });

  test("a file is picked by keyboard", async ({ page }) => {
    for (const [locale, t] of HOMES)
      for (const width of [390, 1440]) {
        await open(page, locale, [width, 900]);
        const tabs = fileTabs(page, t);
        const { clean, ...refused } = t.home.file.cases;
        await tabs.first().focus();
        await expect(filePanel(page)).toContainText(clean.given);
        for (const [index, { given }] of Object.values(refused).entries()) {
          await page.keyboard.press("ArrowDown");
          await expect(tabs.nth(index + 1)).toBeFocused();
          await expect(tabs.nth(index + 1)).toHaveAttribute("aria-selected", "true");
          await expect(filePanel(page)).toContainText(given);
        }
        await page.keyboard.press("ArrowUp");
        await expect(filePanel(page)).toContainText(refused.big.given);
      }
  });

  test("following a file leads to the picker", async ({ page }) => {
    for (const [locale, t] of HOMES)
      for (const width of [390, 1440]) {
        await open(page, locale, [width, 900]);
        await page.getByRole("link", { name: t.home.hero.follow }).click();
        const title = page.getByRole("heading", { name: t.home.file.title });
        await expect(title).toBeInViewport({ ratio: 1 });
        await expect(fileTabs(page, t).first()).toBeInViewport({ ratio: 1 });
        // The floating bar stays over the page: the title is under it, not behind it.
        const [bar, heading] = await Promise.all([page.locator("header").boundingBox(), title.boundingBox()]);
        expect(heading?.y, `/${locale} at ${width} px`).toBeGreaterThanOrEqual((bar?.y ?? 0) + (bar?.height ?? 0));
      }
  });

  test("a retention outside its bounds is refused in the app's words", async ({ page }) => {
    const refusal = {
      fr: "Une valeur dépasse ses limites. Rien n’a été modifié.",
      en: "A value is outside its limits. Nothing was changed.",
    };
    const sent: string[] = [];
    for (const [locale, t] of HOMES) {
      await open(page, locale, [1440, 900]);
      const field = page.getByLabel(t.storageAdmin.retentionDays.label);
      await expect(field).toHaveValue("3650");
      await field.fill("30");
      await expect(page.getByText("2027-01-21")).toBeVisible();
      page.on("request", (request) => sent.push(`${request.method()} ${request.url()}`));
      for (const typed of ["29", "3651", "12a", ""]) {
        await field.fill(typed);
        await expect(field, `« ${typed} »`).toHaveAttribute("aria-invalid", "true");
        await expect(page.getByText(refusal[locale])).toBeVisible();
        await expect(page.getByText("2027-01-21")).toHaveCount(0);
      }
      await field.fill("365");
      await expect(field).not.toHaveAttribute("aria-invalid");
      await expect(page.getByText("2027-12-22")).toBeVisible();
      expect(sent, "the field sends nothing").toEqual([]);
      page.removeAllListeners("request");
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
      // One stop for the picker of files (the arrows walk its tabs), then its panel.
      const stop = ["a[href]", "button:not([tabindex='-1'])", "input", "[role=tabpanel]"].map((it) => `${it}:visible`);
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
      expect(reached).toContain(t.home.bar.limits);
      expect(reached.filter((name) => name === t.home.contact)).toHaveLength(3);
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
    await menu.getByRole("link", { name: fr.home.bar.limits }).click();
    await expect(page.getByRole("heading", { name: fr.home.limits.title })).toBeInViewport();
  });
});
