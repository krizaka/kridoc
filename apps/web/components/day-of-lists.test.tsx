import type { ApiKeyView } from "@krizaka/api-keys";
import { KrizakaQueryProvider } from "@krizaka/query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { getDictionary } from "@/lib/i18n";

import { AccountKeys } from "./AccountKeys";
import { DocumentsTable } from "./DocumentsTable";
import { UsersTable } from "./UsersTable";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }) }));

/** 21:30 on 22 December in Montréal. */
const EVENING = "2026-12-23T02:30:00.000Z";
const t = getDictionary("en");

const KEY: ApiKeyView = {
  id: "1",
  name: "Demo",
  hint: "kdc_1a2b",
  scopes: [],
  createdAt: EVENING,
  lastUsedAt: EVENING,
  expiresAt: EVENING,
  revokedAt: null,
  status: "active",
};

/** How often a screen writes a day. */
const count = (html: string, day: string) => html.split(`>${day}<`).length - 1;

describe("the lists of the account and the administration", () => {
  it("every list shows the day in Montréal", () => {
    const screens = {
      documents: renderToStaticMarkup(
        <DocumentsTable
          documents={[{ id: "1", title: "Demo", mediaType: "application/pdf", sizeBytes: 2048, createdAt: EVENING }]}
          labels={t.account.documents.table}
          types={t.documents.types}
        />,
      ),
      accounts: renderToStaticMarkup(
        <UsersTable
          users={[{ id: "1", email: "demo", role: "USER", status: "ACTIVE", documents: 1, createdAt: EVENING }]}
          labels={t.usersAdmin}
        />,
      ),
      keys: renderToStaticMarkup(
        <KrizakaQueryProvider>
          <AccountKeys locale="en" keys={[KEY]} labels={t.accountKeys} defaultExpiryDays={90} />
        </KrizakaQueryProvider>,
      ),
    };
    for (const [screen, html] of Object.entries(screens)) {
      expect(count(html, "2026-12-22"), screen).toBe(screen === "keys" ? 2 : 1);
      expect(html, screen).not.toContain("2026-12-23");
    }
  });
});
