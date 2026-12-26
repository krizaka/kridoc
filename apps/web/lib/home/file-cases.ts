import { DOCUMENT_ERROR, type DocumentErrorCode } from "@/lib/storage/errors";

/** The files the home lets a visitor pick, in order, the accepted one first; their words are `home.file.cases.<case>`. */
export const FILE_CASES = ["clean", "infected", "type", "big", "held"] as const;
export type FileCase = (typeof FILE_CASES)[number];

/** What the app answers to each file it does not keep: the refusal whose sentence the home quotes (`documents.errors`). */
export const REFUSAL_OF: Readonly<Record<Exclude<FileCase, "clean">, DocumentErrorCode>> = {
  infected: DOCUMENT_ERROR.infected,
  type: DOCUMENT_ERROR.badType,
  big: DOCUMENT_ERROR.tooBig,
  held: DOCUMENT_ERROR.scannerUnavailable,
};
