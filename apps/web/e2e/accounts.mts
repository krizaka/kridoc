import type { Page } from "@playwright/test";

import en from "../messages/en.json" with { type: "json" };
import fr from "../messages/fr.json" with { type: "json" };

/** The people the journeys sign in as: made up for the run, in a database that is dropped and made again each time. */
export const ADMIN = { email: "admin@example.com", password: "a-long-journey-password-1" } as const;
export const MEMBER = { email: "member@example.com", password: "a-long-journey-password-2" } as const;

/** Signs in through the page, as a visitor would, in the language asked. */
export async function signIn(page: Page, who: { email: string; password: string }, locale: "en" | "fr" = "en") {
  const t = (locale === "en" ? en : fr).auth.signIn;
  await page.goto(`/${locale}/sign-in`);
  await page.getByLabel(t.email).fill(who.email);
  await page.getByLabel(t.password).fill(who.password);
  await page.getByRole("button", { name: t.submit }).click();
}
