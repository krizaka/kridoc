import { describe, expect, it } from "vitest";

import { retentionInWords } from "./setting-words";

const WORDS = { days: "{count} jours", years: "{count} ans" };

describe("a retention in words", () => {
  it.each([
    [30, "30 jours"],
    [365, "365 jours"],
    [730, "2 ans"],
    [740, "740 jours"],
    [3650, "10 ans"],
  ])("%i days", (days, words) => {
    expect(retentionInWords(days, WORDS)).toBe(words);
  });
});
