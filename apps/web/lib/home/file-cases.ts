import { DOCUMENT_ERROR, type DocumentErrorCode } from "@/lib/storage/errors";

/** The checks of a file on its way in, in the order of the code: `document-service.ts`, then `document-intake.ts`, then the seal. */
export const FILE_GATES = ["size", "type", "scan", "seal"] as const;
export type FileGate = (typeof FILE_GATES)[number];

/** The files the home lets a visitor pick, in order, the accepted one first; their words are `home.file.cases.<case>`. */
export const FILE_CASES = ["clean", "infected", "type", "big", "held"] as const;
export type FileCase = (typeof FILE_CASES)[number];

/** Where a file stops, what becomes of it, and the refusal whose sentence the home quotes (`documents.errors`). */
export interface FileStop {
  gate: FileGate;
  outcome: "refused" | "pending";
  error: DocumentErrorCode;
}

/** What the app does with each file it does not keep. file-cases.test.tsx runs the app's own intake on each and compares. */
export const STOP_OF: Readonly<Record<Exclude<FileCase, "clean">, FileStop>> = {
  infected: { gate: "scan", outcome: "refused", error: DOCUMENT_ERROR.infected },
  type: { gate: "type", outcome: "refused", error: DOCUMENT_ERROR.badType },
  big: { gate: "size", outcome: "refused", error: DOCUMENT_ERROR.tooBig },
  held: { gate: "scan", outcome: "pending", error: DOCUMENT_ERROR.scannerUnavailable },
};

export const stopOf = (file: FileCase): FileStop | null => (file === "clean" ? null : STOP_OF[file]);
