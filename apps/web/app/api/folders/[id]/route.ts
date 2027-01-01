import { documentRoute } from "@/app/documents-edge";
import { jsonOf } from "@/lib/auth/http";
import { folderChangeOf, folderIdOf } from "@/lib/storage/folder-input";
import { folderView } from "@/lib/storage/folder-service";

export const dynamic = "force-dynamic";

interface Params {
  params: Promise<{ id: string }>;
}

/** One of the signed-in person's folders, with its path from the top and what it contains. Another person's folder is « not found ». */
export async function GET(request: Request, { params }: Params) {
  return documentRoute(request, async ({ folders, ownerOf }) => {
    const { folder, path, contains } = await folders.detail(await ownerOf(request), folderIdOf((await params).id));
    return jsonOf({ folder: folderView(folder), path: path.map(folderView), contains });
  });
}

/** Renames (`{ name }`) or moves (`{ parentId }`, null for the root) a folder: exactly one of the two, one service call. */
export async function PATCH(request: Request, { params }: Params) {
  return documentRoute(request, async ({ folders, ownerOf }) => {
    const owner = await ownerOf(request);
    const id = folderIdOf((await params).id);
    const change = await folderChangeOf(request);
    const folder =
      "name" in change ? await folders.rename(owner, id, change.name) : await folders.move(owner, id, change.parentId);
    return jsonOf({ folder: folderView(folder) });
  });
}
