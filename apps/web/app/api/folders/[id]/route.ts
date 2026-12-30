import { documentRoute } from "@/app/documents-edge";
import { jsonOf } from "@/lib/auth/http";
import { DOCUMENT_ERROR, DocumentError } from "@/lib/storage/errors";
import { folderIdOf, folderInputOf } from "@/lib/storage/folder-input";
import { folderNameOf, folderView } from "@/lib/storage/folder-service";

export const dynamic = "force-dynamic";

interface Params {
  params: Promise<{ id: string }>;
}

/** One of the signed-in person's folders. Another person's folder is « not found ». */
export async function GET(request: Request, { params }: Params) {
  return documentRoute(request, async ({ folders, ownerOf }) => {
    const folder = await folders.read(await ownerOf(request), folderIdOf((await params).id));
    return jsonOf({ folder: folderView(folder) });
  });
}

/** Renames (`name`) and/or moves (`parentId`, null for the root) a folder; every check comes before the first write. */
export async function PATCH(request: Request, { params }: Params) {
  return documentRoute(request, async ({ folders, ownerOf }) => {
    const owner = await ownerOf(request);
    const id = folderIdOf((await params).id);
    const input = await folderInputOf(request);
    if (input.name === undefined && input.parentId === undefined)
      throw new DocumentError(DOCUMENT_ERROR.folderNameInvalid);
    if (input.name !== undefined) folderNameOf(input.name);
    if (input.parentId !== undefined) await folders.move(owner, id, input.parentId);
    const folder =
      input.name === undefined ? await folders.read(owner, id) : await folders.rename(owner, id, input.name);
    return jsonOf({ folder: folderView(folder) });
  });
}
