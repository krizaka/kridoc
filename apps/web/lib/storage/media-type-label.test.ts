import { describe, expect, it } from "vitest";

import { getDictionary, LOCALES } from "@/lib/i18n";

import { mediaTypeLabel } from "./media-type-label";
import { STORAGE_CONTENT_TYPES } from "./storage-settings";

const wordsOf = (locale: (typeof LOCALES)[number]) => getDictionary(locale).documents.types;

describe("the words of a document's type", () => {
  it("a pdf is named in words", () => {
    expect(mediaTypeLabel("application/pdf", wordsOf("fr"))).toBe("PDF");
    expect(mediaTypeLabel("application/pdf", wordsOf("en"))).toBe("PDF");
    expect(mediaTypeLabel("image/jpeg", wordsOf("fr"))).toBe("Image JPEG");
    expect(mediaTypeLabel("image/jpeg", wordsOf("en"))).toBe("JPEG image");
  });

  it("every accepted type has a word in both languages", () => {
    for (const locale of LOCALES) {
      const labels = STORAGE_CONTENT_TYPES.map((type) => mediaTypeLabel(type, wordsOf(locale)));
      for (const label of labels) expect(label).not.toContain("/");
      // Two types never share a word: the settings form asks about each one.
      expect(new Set(labels).size).toBe(STORAGE_CONTENT_TYPES.length);
    }
  });

  it("an unknown type shows its raw value", () => {
    expect(mediaTypeLabel("application/zip", wordsOf("fr"))).toBe("application/zip");
  });
});
