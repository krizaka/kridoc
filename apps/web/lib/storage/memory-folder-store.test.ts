import { describe, expect, it } from "vitest";

import { folderStoreContract } from "./folder-store.contract";
import { memoryDocumentStore } from "./memory-document-store";
import { memoryFolderStore } from "./memory-folder-store";

folderStoreContract("memory adapter", async () => {
  const documents = memoryDocumentStore();
  return { store: memoryFolderStore(documents), documents, owners: ["anna", "boris", "carol"] };
});

describe("memory folder store, what only it does", () => {
  const fresh = () => {
    const documents = memoryDocumentStore();
    return memoryFolderStore(documents);
  };

  it("throws on a name the table's CHECK refuses, as the database does", async () => {
    const store = fresh();
    await expect(store.create({ ownerId: "anna", parentId: null, name: " padded ", maxDepth: 5 })).rejects.toThrow(
      "folder name refused",
    );
    await expect(store.create({ ownerId: "anna", parentId: null, name: "", maxDepth: 5 })).rejects.toThrow(
      "folder name refused",
    );
    await expect(store.create({ ownerId: "anna", parentId: null, name: "x".repeat(201), maxDepth: 5 })).rejects.toThrow(
      "folder name refused",
    );
  });

  it("accepts a name of exactly 200 characters", async () => {
    const result = await fresh().create({ ownerId: "anna", parentId: null, name: "x".repeat(200), maxDepth: 5 });
    expect(result.status).toBe("ok");
  });
});
