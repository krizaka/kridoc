import { describe, expect, it } from "vitest";

import { LOCALES } from "@/lib/i18n";
import { STORAGE_SETTING, storageSettings } from "@/lib/storage/storage-settings";

import { homeHtml, textOf } from "./home-test-kit";

const HINT = {
  fr: "Les documents plus anciens sont supprimés par la tâche de conservation. Entre 30 et 3650 jours.",
  en: "Documents older than this are removed by the retention job. Between 30 and 3650 days.",
} as const;

const RESULT = {
  fr: "«\u00a0Bail, logement 4 (exemple)\u00a0», ajouté le 2026-12-22, est effacé à partir du 2036-12-19.",
  en: "“Lease, unit 4 (example)”, added on 2026-12-22, is erased from 2036-12-19 on.",
} as const;

describe("the retention field of the home", () => {
  it("the field opens on the product's default", async () => {
    expect(storageSettings.defOf(STORAGE_SETTING.retentionDays).default).toBe(3650);
    for (const locale of LOCALES) {
      const html = await homeHtml(locale);
      const input = /<input\b[^>]*>/.exec(html)?.[0] ?? "";
      expect(input).toContain('value="3650"');
      expect(input).not.toContain(" aria-invalid=");
      expect(textOf(html)).toContain(HINT[locale]);
      const [, sentence = ""] = /aria-live="polite"[^>]*>([\s\S]*?)<\/p>/.exec(html) ?? [];
      expect(sentence.replaceAll(/<[^<>]*>/g, "")).toBe(RESULT[locale]);
    }
  });
});
