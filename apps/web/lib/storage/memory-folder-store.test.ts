import { folderStoreContract } from "./folder-store.contract";
import { memoryDocumentStore } from "./memory-document-store";
import { memoryFolderStore } from "./memory-folder-store";

folderStoreContract("memory adapter", async () => {
  const documents = memoryDocumentStore();
  return { store: memoryFolderStore(documents), documents, owners: ["anna", "boris", "carol"] };
});
