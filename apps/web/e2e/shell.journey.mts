import { expect, type Page, test } from "@playwright/test";

import fr from "../messages/fr.json" with { type: "json" };

/** The brand's accent as the browser resolves it. */
const accent = (page: Page) =>
  page.locator("body").evaluate((body) => {
    const probe = body.appendChild(document.createElement("i"));
    probe.style.color = "var(--kz-accent)";
    return getComputedStyle(probe).color;
  });

test.describe("the shell of every page", () => {
  test("the page opens in the theme of the system", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/fr");
    await expect(page.locator("html")).toHaveClass(/\blight\b/);

    // The dark theme is the page without the `light` class (@krizaka/ui theme).
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/fr");
    await expect(page.locator("html")).not.toHaveClass(/\blight\b/);
  });

  test("a person's choice wins over the system and is kept", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/fr");
    await page.getByRole("button", { name: fr.home.theme }).click();
    await expect(page.locator("html")).not.toHaveClass(/\blight\b/);
    await page.reload();
    await expect(page.locator("html")).not.toHaveClass(/\blight\b/);
  });

  test("the accent is Kridoc's sapphire in both themes", async ({ page }) => {
    for (const [colorScheme, sapphire] of [
      ["light", "rgb(26, 80, 188)"],
      ["dark", "rgb(117, 158, 240)"],
    ] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/fr");
      expect(await accent(page)).toBe(sapphire);
    }
  });
});
