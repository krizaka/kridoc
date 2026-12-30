/** The refusals of the documents feature: a stable code each, its HTTP status said once here, its words in messages/<locale>.json (`documents.errors.<code>`). */
export const DOCUMENT_ERROR = {
  documentsOff: "DOCUMENTS_OFF",
  notFound: "DOCUMENT_NOT_FOUND",
  folderNotFound: "FOLDER_NOT_FOUND",
  folderCycle: "FOLDER_CYCLE",
  folderTooDeep: "FOLDER_TOO_DEEP",
  folderNameInvalid: "FOLDER_NAME_INVALID",
  folderBodyInvalid: "FOLDER_BODY_INVALID",
  // The delete slice asks for it: a folder whose content changed since the person confirmed.
  folderNotConfirmed: "FOLDER_NOT_CONFIRMED",
  noFile: "NO_FILE",
  tooBig: "FILE_TOO_BIG",
  badType: "FILE_TYPE_REFUSED",
  infected: "FILE_INFECTED",
  scannerUnavailable: "SCANNER_UNAVAILABLE",
  unauthenticated: "UNAUTHENTICATED",
  internal: "INTERNAL",
} as const;
export type DocumentErrorCode = (typeof DOCUMENT_ERROR)[keyof typeof DOCUMENT_ERROR];

export const DOCUMENT_STATUS: Readonly<Record<DocumentErrorCode, number>> = {
  DOCUMENTS_OFF: 404,
  DOCUMENT_NOT_FOUND: 404,
  FOLDER_NOT_FOUND: 404,
  FOLDER_CYCLE: 409,
  FOLDER_TOO_DEEP: 409,
  FOLDER_NAME_INVALID: 400,
  FOLDER_BODY_INVALID: 400,
  FOLDER_NOT_CONFIRMED: 409,
  NO_FILE: 400,
  FILE_TOO_BIG: 413,
  FILE_TYPE_REFUSED: 415,
  FILE_INFECTED: 422,
  SCANNER_UNAVAILABLE: 503,
  UNAUTHENTICATED: 401,
  INTERNAL: 500,
};

/** A typed refusal. The message is the code: never a title, a key or a byte of the document. */
export class DocumentError extends Error {
  /** `bound` is the number a refusal names to the person (the deepest tree allowed). */
  constructor(
    readonly code: DocumentErrorCode,
    readonly bound?: number,
  ) {
    super(code);
    this.name = "DocumentError";
  }
}
