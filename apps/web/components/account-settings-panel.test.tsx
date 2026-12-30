import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { getDictionary, LOCALES } from "@/lib/i18n";

import { AccountProviders } from "./AccountProviders";
import { AccountSettingsPanel } from "./AccountSettingsPanel";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }) }));

describe("the account page", () => {
  it("the password section is there in both languages", () => {
    expect([...LOCALES].sort()).toEqual(["en", "fr"]);
    const expected = {
      en: { title: "Password", current: "Current password", next: "New password" },
      fr: { title: "Mot de passe", current: "Mot de passe actuel", next: "Nouveau mot de passe" },
    } as const;
    for (const locale of LOCALES) {
      const labels = getDictionary(locale).account.settings;
      const html = renderToStaticMarkup(
        <AccountProviders>
          <AccountSettingsPanel locale={locale} email="demo.member@example.com" labels={labels} />
        </AccountProviders>,
      );
      expect(html).toContain(expected[locale].title);
      expect(html).toContain(expected[locale].current);
      expect(html).toContain(expected[locale].next);
      expect(html).toContain('type="password"');
    }
  });
});
