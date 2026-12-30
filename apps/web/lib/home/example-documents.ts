import type { Locale, Messages } from "@/lib/i18n";
import type { DocumentView } from "@/lib/storage/document-service";

type ExampleTitles = Messages["home"]["documents"];

interface ExampleDocument extends Omit<DocumentView, "title" | "sizeBytes"> {
  id: keyof ExampleTitles;
  /** Each language has its own invented file, so its own size. */
  sizeBytes: Record<Locale, number>;
}

/** The invented documents of the home's table, newest first. Their titles are in the catalogues, each said to be an example. */
const EXAMPLES: readonly ExampleDocument[] = [
  {
    id: "lease",
    mediaType: "application/pdf",
    sizeBytes: { fr: 33_792, en: 33_792 },
    createdAt: "2026-12-22T15:04:00.000Z",
  },
  {
    id: "insurance",
    mediaType: "image/jpeg",
    sizeBytes: { fr: 63_488, en: 56_320 },
    createdAt: "2026-12-18T14:20:00.000Z",
  },
  {
    id: "income",
    mediaType: "application/pdf",
    sizeBytes: { fr: 33_800, en: 31_744 },
    createdAt: "2026-12-10T19:41:00.000Z",
  },
  {
    id: "employer",
    mediaType: "application/pdf",
    sizeBytes: { fr: 32_768, en: 31_740 },
    createdAt: "2026-12-03T16:12:00.000Z",
  },
];

/** The day the ended lease of the recordings was added: older than the default retention, so the retention job erases it. */
export const ENDED_LEASE_ADDED = "2016-12-20";

/** The rows of the home's table in a language, as the Documents screen receives its own. */
export const exampleDocuments = (locale: Locale, titles: ExampleTitles): DocumentView[] =>
  EXAMPLES.map((example) => ({ ...example, title: titles[example.id], sizeBytes: example.sizeBytes[locale] }));
