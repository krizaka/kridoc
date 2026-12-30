import type { Locale, Messages } from "../../lib/i18n.ts";
import en from "../../messages/en.json" with { type: "json" };
import fr from "../../messages/fr.json" with { type: "json" };

/** The words of the screens, straight from the catalogues: the test runner cannot load `lib/i18n`, whose package is for the app only. */
export const WORDS: Record<Locale, Messages> = { fr, en };
