import { KrizakaQueryProvider } from "@krizaka/query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { getDictionary, LOCALES } from "@/lib/i18n";
import { STORAGE_CONTENT_TYPES } from "@/lib/storage/storage-settings";

import { DocumentsTable } from "./DocumentsTable";
import { StorageSettingsForm } from "./StorageSettingsForm";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const DOCUMENTS = STORAGE_CONTENT_TYPES.map((mediaType, index) => ({
  id: String(index),
  title: `Document ${index}`,
  mediaType,
  sizeBytes: 2048,
  createdAt: "2026-12-22T15:04:00.000Z",
}));

const CURRENT = {
  maxMb: 25,
  signedUrlSeconds: 300,
  retentionDays: 3650,
  quotaMb: 1,
  quotaObjects: 1,
  scanTimeoutSeconds: 30,
  folderDepth: 10,
  types: STORAGE_CONTENT_TYPES,
};

describe("the documents' types on the screens", () => {
  it("the settings form and the list say the type the same way", () => {
    for (const locale of LOCALES) {
      const t = getDictionary(locale);
      const { errors, ...labels } = t.storageAdmin;
      const list = renderToStaticMarkup(
        <DocumentsTable documents={DOCUMENTS} labels={t.account.documents.table} types={t.documents.types} />,
      );
      const form = renderToStaticMarkup(
        <KrizakaQueryProvider>
          <StorageSettingsForm
            locale={locale}
            labels={{ ...labels, failed: errors.INTERNAL }}
            typeNames={t.documents.types}
            current={CURRENT}
          />
        </KrizakaQueryProvider>,
      );
      for (const type of STORAGE_CONTENT_TYPES) {
        const word = t.documents.types[type];
        for (const screen of [list, form]) {
          expect(screen).toContain(`>${word}<`);
          expect(screen).not.toContain(type);
        }
      }
    }
  });
});
