import { describe, expect, it } from "vitest";

import type { DocumentStore } from "./document-port";
import { FOLDER_LIST_LIMIT, type FolderStore } from "./folder-port";

/** What a contract run needs: one fresh store, its documents, and three owners (the SQL run has made their accounts). */
export interface FolderContractWorld {
  store: FolderStore;
  documents: DocumentStore;
  owners: readonly [string, string, string];
}

const MAX = 5;
const FILE = { title: "Lease", mediaType: "application/pdf", sizeBytes: 1234 };

/** The rules of the folder port, run on every adapter (memory and PostgreSQL) so the memory one cannot drift from the SQL one. */
export function folderStoreContract(label: string, fresh: () => Promise<FolderContractWorld>): void {
  describe(`the folder port contract: ${label}`, () => {
    const made = async (world: FolderContractWorld, ownerId: string, name: string, parentId: string | null = null) => {
      const result = await world.store.create({ ownerId, parentId, name, maxDepth: MAX });
      if (result.status !== "ok") throw new Error(`could not create ${name}: ${result.status}`);
      return result.value;
    };

    it("answers not-found for a missing folder or another account's folder", async () => {
      const world = await fresh();
      const [anna, boris] = world.owners;
      const annas = await made(world, anna, "Anna's");
      const missing = "00000000-0000-4000-8000-00000000ffff";
      const borisFolder = await made(world, boris, "Boris's");
      expect((await world.store.create({ ownerId: boris, parentId: annas.id, name: "x", maxDepth: MAX })).status).toBe(
        "not-found",
      );
      expect((await world.store.create({ ownerId: anna, parentId: missing, name: "x", maxDepth: MAX })).status).toBe(
        "not-found",
      );
      expect((await world.store.move(boris, annas.id, null, MAX)).status).toBe("not-found");
      expect((await world.store.move(boris, borisFolder.id, annas.id, MAX)).status).toBe("not-found");
      expect(await world.store.find(boris, annas.id)).toBeNull();
      expect(await world.store.count(boris, annas.id)).toBeNull();
      const own = await world.documents.add({ ownerId: boris, ...FILE });
      expect((await world.store.moveDocument(boris, own.id, annas.id)).status).toBe("not-found");
      expect((await world.store.moveDocument(boris, own.id, missing)).status).toBe("not-found");
      expect((await world.store.moveDocument(anna, own.id, annas.id)).status).toBe("not-found");
      expect((await world.documents.findForOwner(boris, own.id))?.folderId).toBeNull();
    });

    it("answers cycle when a folder moves under itself or a descendant, and keeps the tree", async () => {
      const world = await fresh();
      const anna = world.owners[0];
      const top = await made(world, anna, "top");
      const mid = await made(world, anna, "mid", top.id);
      const leaf = await made(world, anna, "leaf", mid.id);
      expect((await world.store.move(anna, top.id, top.id, MAX)).status).toBe("cycle");
      expect((await world.store.move(anna, top.id, leaf.id, MAX)).status).toBe("cycle");
      expect((await world.store.move(anna, mid.id, leaf.id, MAX)).status).toBe("cycle");
      expect((await world.store.find(anna, top.id))?.parentId).toBeNull();
      expect((await world.store.find(anna, mid.id))?.parentId).toBe(top.id);
      expect((await world.store.find(anna, leaf.id))?.parentId).toBe(mid.id);
    });

    it("answers too-deep on a creation or a move past the given depth, and changes nothing", async () => {
      const world = await fresh();
      const anna = world.owners[0];
      const one = await made(world, anna, "one");
      const two = await made(world, anna, "two", one.id);
      const three = await made(world, anna, "three", two.id);
      const input = (maxDepth: number) => ({ ownerId: anna, parentId: three.id, name: "x", maxDepth });
      expect((await world.store.create(input(3))).status).toBe("too-deep");
      expect((await world.store.create(input(4))).status).toBe("ok");
      const tall = await made(world, anna, "tall");
      const child = await made(world, anna, "tall-child", tall.id);
      expect((await world.store.move(anna, tall.id, three.id, 4)).status).toBe("too-deep");
      expect((await world.store.find(anna, tall.id))?.parentId).toBeNull();
      expect((await world.store.move(anna, tall.id, three.id, 5)).status).toBe("ok");
      expect((await world.store.find(anna, child.id))?.parentId).toBe(tall.id);
    });

    it("counts a subtree, and deletes only when the counts are the expected ones", async () => {
      const world = await fresh();
      const [anna, boris] = world.owners;
      const top = await made(world, anna, "top");
      const child = await made(world, anna, "child", top.id);
      const inTop = await world.documents.add({ ownerId: anna, ...FILE, folderId: top.id });
      const inChild = await world.documents.add({ ownerId: anna, ...FILE, folderId: child.id });
      expect(await world.store.count(anna, top.id)).toEqual({ folders: 2, documents: 2 });
      expect((await world.store.remove(anna, top.id, { folders: 2, documents: 1 })).status).toBe("changed");
      expect((await world.store.remove(boris, top.id, { folders: 2, documents: 2 })).status).toBe("not-found");
      expect(await world.store.count(anna, top.id)).toEqual({ folders: 2, documents: 2 });
      const erased = await world.store.remove(anna, top.id, { folders: 2, documents: 2 });
      expect(erased.status === "ok" && erased.value.documentIds.sort()).toEqual([inTop.id, inChild.id].sort());
      expect(await world.store.find(anna, top.id)).toBeNull();
      expect(await world.documents.findForOwner(anna, inChild.id)).toBeNull();
    });

    it("moves a document into a folder and back to the root", async () => {
      const world = await fresh();
      const anna = world.owners[0];
      const box = await made(world, anna, "box");
      const doc = await world.documents.add({ ownerId: anna, ...FILE });
      expect((await world.store.moveDocument(anna, doc.id, box.id)).status).toBe("ok");
      expect((await world.documents.listInFolder(anna, box.id)).map((d) => d.id)).toEqual([doc.id]);
      expect((await world.store.moveDocument(anna, doc.id, null)).status).toBe("ok");
      expect((await world.documents.listInFolder(anna, null)).map((d) => d.id)).toContain(doc.id);
    });

    it("refuses a name that is untrimmed, empty or over 200 characters", async () => {
      const world = await fresh();
      const anna = world.owners[0];
      for (const name of [" padded", "padded ", "", "x".repeat(201)]) {
        await expect(world.store.create({ ownerId: anna, parentId: null, name, maxDepth: MAX })).rejects.toThrow();
      }
      await made(world, anna, "x".repeat(200));
    });

    it("lists children by name and never more than the ceiling", async () => {
      const world = await fresh();
      const carol = world.owners[2];
      const box = await made(world, carol, "box");
      await made(world, carol, "Banana", box.id);
      await made(world, carol, "apple", box.id);
      expect((await world.store.listChildren(carol, box.id)).map((f) => f.name)).toEqual(["apple", "Banana"]);
      expect(await world.store.listChildren(carol, box.id, 1)).toHaveLength(1);
      for (let n = 0; n <= FOLDER_LIST_LIMIT.max; n++) await made(world, carol, `n-${String(n).padStart(4, "0")}`);
      expect(await world.store.listChildren(carol, null, 100_000)).toHaveLength(FOLDER_LIST_LIMIT.max);
    });
  });
}
