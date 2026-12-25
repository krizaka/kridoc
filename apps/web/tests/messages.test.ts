import { describe, expect, it } from "vitest";

import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

// Kridoc is in development, not open (krizaka-internal#3595, #8010): the home says its true stage and that access is closed, nothing more.
const PROMISES =
  /beta|bêta|early access|accès anticipé|waiting list|liste d'attente|launch|lancement|bientôt|coming (?:soon|in)|20\d\d/i;

type Words = { [key: string]: string | Words };

/** Every word of a branch of a catalogue, under its full key. */
const wordsOf = (words: Words, path = ""): [string, string][] =>
  Object.entries(words).flatMap(([key, value]) =>
    typeof value === "string" ? [[`${path}${key}`, value] as [string, string]] : wordsOf(value, `${path}${key}.`),
  );

describe("the words of the home", () => {
  it("say the true stage in both languages, never « in design »", () => {
    expect(fr.home.status).toBe("En développement");
    expect(en.home.status).toBe("In development");
    expect(JSON.stringify({ en, fr })).not.toMatch(/en conception|in design/i);
  });
  it("the home words match in both languages and promise nothing", () => {
    const [french, english] = [wordsOf(fr.home), wordsOf(en.home)];
    expect(french.map(([key]) => key)).toEqual(english.map(([key]) => key));
    expect(french.length).toBeGreaterThan(25);
    for (const [key, text] of [...french, ...english, ...wordsOf(fr.meta), ...wordsOf(en.meta)]) {
      expect(text, key).not.toBe("");
      expect(text, key).not.toMatch(PROMISES);
    }
  });
  it("set the French no-break space and the typographic apostrophe", () => {
    for (const [key, text] of wordsOf(fr.home)) expect(text, key).not.toMatch(/ [:;?!»]|« |'/);
  });
  it("never show the code name", () => {
    // the old code name, assembled so that the word itself never appears in this public repository
    expect(JSON.stringify({ en, fr })).not.toMatch(new RegExp(["kachi", "zaka"].join(""), "i"));
  });
});
