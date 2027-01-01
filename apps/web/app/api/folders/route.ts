import { documentRoute } from "@/app/documents-edge";
import { jsonOf } from "@/lib/auth/http";
import { DOCUMENT_ERROR, DocumentError } from "@/lib/storage/errors";
import { folderInputOf, parentOfUrl } from "@/lib/storage/folder-input";
import { folderView } from "@/lib/storage/folder-service";

export const dynamic = "force-dynamic";

/** The folders directly under a folder (`?parent=<id>`) or at the root, by name. */
export async function GET(request: Request) {
  return documentRoute(request, async ({ folders, ownerOf }) => {
    const found = await folders.list(await ownerOf(request), parentOfUrl(request));
    return jsonOf({ folders: found.map(folderView) });
  });
}

/** Creates a folder (`{ name, parentId }`, the root when `parentId` is null or absent), within the administrator's depth. */
export async function POST(request: Request) {
  return documentRoute(request, async ({ folders, ownerOf }) => {
    const owner = await ownerOf(request);
    const input = await folderInputOf(request);
    if (input.name === undefined) throw new DocumentError(DOCUMENT_ERROR.folderNameInvalid);
    const folder = await folders.create(owner, { name: input.name, parentId: input.parentId ?? null });
    return jsonOf({ folder: folderView(folder) }, { status: 201 });
  });
}
