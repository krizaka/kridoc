/** The words of the types a document may have, by type (`documents.types` of the catalogues). */
export type MediaTypeNames = Readonly<Record<string, string>>;

/** A document's type in the reader's words; a type the catalogue does not name shows as it is, never as nothing. */
export const mediaTypeLabel = (mediaType: string, names: MediaTypeNames): string => names[mediaType] ?? mediaType;
