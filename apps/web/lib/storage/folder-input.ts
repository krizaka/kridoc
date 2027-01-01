import { z } from "zod";

import { isDocumentId } from "./document-address";
import { DOCUMENT_ERROR, DocumentError } from "./errors";

const body = z.object({ name: z.string().optional(), parentId: z.string().nullable().optional() }).strict();

export interface FolderInput {
  name?: string;
  /** `undefined` when the body did not name it; `null` is the root. */
  parentId?: string | null;
}

/** A change of a folder: exactly one of a rename or a move, so the route makes one service call. */
export type FolderChange = { name: string } | { parentId: string | null };

/** A folder id from a route: the one rule for what an id is; anything else is a folder that does not exist (nothing is echoed). */
export function folderIdOf(id: string): string {
  if (!isDocumentId(id)) throw new DocumentError(DOCUMENT_ERROR.folderNotFound);
  return id;
}

/** A route's JSON body, parsed once at the edge: unknown fields and wrong types are a refused name, never a 500. */
export async function folderInputOf(request: Request): Promise<FolderInput> {
  const raw: unknown = await request.json().catch(() => null);
  const parsed = body.safeParse(raw);
  if (!parsed.success) throw new DocumentError(DOCUMENT_ERROR.folderNameInvalid);
  const { name, parentId } = parsed.data;
  return {
    ...(name === undefined ? {} : { name }),
    ...(parentId === undefined ? {} : { parentId: parentId === null ? null : folderIdOf(parentId) }),
  };
}

/** The parent a list asks for: `?parent=<id>`, the root when absent. */
export function parentOfUrl(request: Request): string | null {
  const parent = new URL(request.url).searchParams.get("parent");
  return parent === null ? null : folderIdOf(parent);
}

/** A PATCH body: exactly one of `name` and `parentId`; both or neither is `FOLDER_BODY_INVALID` (400), before any write. */
export async function folderChangeOf(request: Request): Promise<FolderChange> {
  const { name, parentId } = await folderInputOf(request);
  if (name !== undefined && parentId === undefined) return { name };
  if (name === undefined && parentId !== undefined) return { parentId };
  throw new DocumentError(DOCUMENT_ERROR.folderBodyInvalid);
}
