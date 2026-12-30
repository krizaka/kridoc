import { ENDED_LEASE_ADDED, exampleDocuments } from "../../lib/home/example-documents.ts";
import type { RecordingLayout, RecordingName } from "../../lib/home/recordings.ts";
import type { Locale } from "../../lib/i18n.ts";
import { WORDS } from "./words.mts";

/** A document of a take. `addedAt` is set by hand on the demo copy, so the list has a past; `null` keeps the true day. */
export interface FilmedDocument {
  title: string;
  mediaType: string;
  addedAt: string | null;
  /** The length of the file made for the take: the sort by size needs different sizes. */
  pages: number;
}

/** The documents of a take: those already on the shelf when it starts, and the one that arrives while it runs. */
export interface Shelf {
  before: FilmedDocument[];
  arriving: FilmedDocument[];
}

const PAGES: Record<string, number> = { lease: 9, income: 5, employer: 1 };

/** The home's own example documents (one source for the first screen and the films), as the take needs them. */
export function openingShelf(recording: RecordingName, layout: RecordingLayout, locale: Locale): Shelf {
  const titles = WORDS[locale].home.documents;
  const documents = exampleDocuments(locale, titles).map((document) => ({
    id: document.id,
    film: {
      title: document.title,
      mediaType: document.mediaType,
      addedAt: document.createdAt,
      pages: PAGES[document.id] ?? 1,
    },
  }));
  const only = (...ids: string[]) => documents.filter(({ id }) => ids.includes(id)).map(({ film }) => film);
  if (recording === "due") {
    const ended = {
      title: titles.endedLease,
      mediaType: "application/pdf",
      addedAt: `${ENDED_LEASE_ADDED}T15:00:00.000Z`,
      pages: 7,
    };
    return { before: [...only("lease", "insurance"), ended], arriving: [] };
  }
  return {
    // A phone shows cards: two on the shelf, so the three of the film fit above the page's pause control.
    before: layout === "phone" ? only("insurance", "employer") : only("insurance", "income", "employer"),
    arriving: only("lease").map((lease) => ({ ...lease, addedAt: null })),
  };
}
