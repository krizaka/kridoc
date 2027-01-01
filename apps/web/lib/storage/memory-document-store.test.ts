import { describe, expect, it } from "vitest";

import { DOCUMENT_LIST_LIMIT } from "./document-port";
import { memoryDocumentStore } from "./memory-document-store";
import { memoryFolderStore } from "./memory-folder-store";

const FILE = { title: "Lease", mediaType: "application/pdf", sizeBytes: 10 };

describe("memory document store, as PostgreSQL's foreign key makes it", () => {
  it("refuses a document put in a folder that is missing or another account's", async () => {
    const documents = memoryDocumentStore();
    const folders = memoryFolderStore(documents);
    const made = await folders.create({ ownerId: "anna", parentId: null, name: "box", maxDepth: 3 });
    const box = "value" in made ? made.value : null;
    expect(box).not.toBeNull();
    await expect(documents.add({ ownerId: "anna", ...FILE, folderId: box!.id })).resolves.toMatchObject({
      folderId: box!.id,
    });
    await expect(documents.add({ ownerId: "boris", ...FILE, folderId: box!.id })).rejects.toThrow();
    await expect(documents.add({ ownerId: "anna", ...FILE, folderId: "nowhere" })).rejects.toThrow();
  });

  it("lists a folder newest first and never past the limit", async () => {
    const documents = memoryDocumentStore();
    const ids: string[] = [];
    for (let n = 0; n < 3; n++) ids.push((await documents.add({ ownerId: "anna", ...FILE, id: `d-${n}` })).id);
    expect((await documents.listInFolder("anna", null)).map((d) => d.id)).toEqual(["d-2", "d-1", "d-0"]);
    expect((await documents.listInFolder("anna", null, 2)).map((d) => d.id)).toEqual(["d-2", "d-1"]);
    for (let n = 3; n < DOCUMENT_LIST_LIMIT.max + 5; n++)
      await documents.add({ ownerId: "anna", ...FILE, id: `d-${n}` });
    expect(await documents.listInFolder("anna", null, 100_000)).toHaveLength(DOCUMENT_LIST_LIMIT.max);
    expect(await documents.listInFolder("anna", null)).toHaveLength(DOCUMENT_LIST_LIMIT.default);
  });
});
