import { describe, expect, it } from "vitest";

import { ACCOUNT_ROLE } from "@/lib/auth/account-store";

import { DOCUMENT_ERROR, DocumentError } from "./errors";
import { createFolderService, type FolderService } from "./folder-service";
import { memoryDocumentStore } from "./memory-document-store";
import { memoryFolderStore } from "./memory-folder-store";
import type { StorageAuditLine } from "./storage-audit";
import { folderDepthOf, STORAGE_SETTING } from "./storage-settings";
import { createStorageSettingsAdmin } from "./storage-settings-admin";

const ANNA = "anna";
const BORIS = "boris";

function world(depth = 3) {
  const lines: StorageAuditLine[] = [];
  let maxDepth = depth;
  const service = createFolderService({
    folders: memoryFolderStore(memoryDocumentStore()),
    depth: async () => maxDepth,
    audit: async (line) => {
      lines.push(line);
    },
  });
  return { service, lines, setDepth: (n: number) => (maxDepth = n) };
}

const refusal = async (work: Promise<unknown>): Promise<DocumentError> => {
  const error = await work.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(DocumentError);
  return error as DocumentError;
};

const created = (service: FolderService, owner: string, name: string, parentId: string | null = null) =>
  service.create(owner, { name, parentId });

describe("creating, renaming and moving folders", () => {
  it("is read back by the folder and its parent's list, with one audit line per change and no name in it", async () => {
    const { service, lines } = world();
    const top = await created(service, ANNA, "Taxes");
    const child = await created(service, ANNA, "2026", top.id);
    await service.rename(ANNA, child.id, "Year 2026");
    await service.move(ANNA, child.id, null);
    expect((await service.read(ANNA, child.id)).name).toBe("Year 2026");
    expect((await service.read(ANNA, child.id)).parentId).toBeNull();
    expect((await service.list(ANNA, null)).map((f) => f.name)).toEqual(["Taxes", "Year 2026"]);
    expect(await service.list(ANNA, top.id)).toEqual([]);
    expect(lines.map((l) => l.action)).toEqual([
      "storage.folder.created",
      "storage.folder.created",
      "storage.folder.renamed",
      "storage.folder.moved",
    ]);
    expect(JSON.stringify(lines)).not.toMatch(/Taxes|2026|Year/);
    expect(lines[0]).toMatchObject({ actor: { kind: "account", id: ANNA }, tenantId: `account-${ANNA}` });
    expect(lines.map((l) => l.detail)).toEqual([
      { folderId: top.id, parentId: "root" },
      { folderId: child.id, parentId: top.id },
      { folderId: child.id, parentId: top.id },
      { folderId: child.id, parentId: "root" },
    ]);
  });

  it("reads a folder with its path from the top and what it contains", async () => {
    const { service } = world(5);
    const top = await created(service, ANNA, "Taxes");
    const year = await created(service, ANNA, "2026", top.id);
    const leaf = await created(service, ANNA, "March", year.id);
    const detail = await service.detail(ANNA, leaf.id);
    expect(detail.path.map((f) => f.name)).toEqual(["Taxes", "2026"]);
    expect(detail.contains).toEqual({ folders: 0, documents: 0 });
    expect((await service.detail(ANNA, top.id)).contains).toEqual({ folders: 2, documents: 0 });
    expect((await refusal(service.detail(BORIS, leaf.id))).code).toBe(DOCUMENT_ERROR.folderNotFound);
  });

  it("trims every white space of a name and counts its length in characters", async () => {
    const { service } = world();
    expect((await created(service, ANNA, " \t Lease \n")).name).toBe("Lease");
    expect((await created(service, ANNA, "😀".repeat(200))).name).toHaveLength(400);
    for (const bad of ["", " 　 ", "x".repeat(201), "😀".repeat(201)])
      expect((await refusal(created(service, ANNA, bad))).code).toBe(DOCUMENT_ERROR.folderNameInvalid);
    const top = await created(service, ANNA, "a");
    expect((await refusal(service.rename(ANNA, top.id, "  "))).code).toBe(DOCUMENT_ERROR.folderNameInvalid);
  });
});

describe("a move that would make a loop", () => {
  it("answers FOLDER_CYCLE and leaves the tree as it was", async () => {
    const { service, lines } = world();
    const top = await created(service, ANNA, "top");
    const leaf = await created(service, ANNA, "leaf", top.id);
    const before = lines.length;
    expect((await refusal(service.move(ANNA, top.id, top.id))).code).toBe(DOCUMENT_ERROR.folderCycle);
    expect((await refusal(service.move(ANNA, top.id, leaf.id))).code).toBe(DOCUMENT_ERROR.folderCycle);
    expect((await service.read(ANNA, top.id)).parentId).toBeNull();
    expect(lines).toHaveLength(before);
  });
});

describe("the administrator's depth", () => {
  it("refuses a creation and a move past it with FOLDER_TOO_DEEP naming the bound, and changes nothing", async () => {
    const { service, lines, setDepth } = world(2);
    const one = await created(service, ANNA, "one");
    const two = await created(service, ANNA, "two", one.id);
    const tall = await created(service, ANNA, "tall");
    const before = lines.length;
    const deepCreate = await refusal(created(service, ANNA, "three", two.id));
    expect(deepCreate.code).toBe(DOCUMENT_ERROR.folderTooDeep);
    expect(deepCreate.bound).toBe(2);
    const deepMove = await refusal(service.move(ANNA, tall.id, two.id));
    expect(deepMove.bound).toBe(2);
    expect((await service.read(ANNA, tall.id)).parentId).toBeNull();
    expect(lines).toHaveLength(before);
    setDepth(3);
    expect((await created(service, ANNA, "three", two.id)).parentId).toBe(two.id);
  });

  it("is read from the setting on every creation: the next creation obeys the administrator's new value", async () => {
    let stored = 1;
    const service = createFolderService({
      folders: memoryFolderStore(memoryDocumentStore()),
      depth: folderDepthOf({ get: (async () => stored) as never }),
      audit: async () => {},
    });
    const top = await created(service, ANNA, "top");
    expect((await refusal(created(service, ANNA, "sub", top.id))).code).toBe(DOCUMENT_ERROR.folderTooDeep);
    stored = 2;
    expect((await created(service, ANNA, "sub", top.id)).parentId).toBe(top.id);
  });

  it("is set by an administrator only inside its bounds, and the change is audited", async () => {
    const values = new Map<string, unknown>();
    const recorded: unknown[] = [];
    const admin = createStorageSettingsAdmin({
      settings: {
        get: (async (key: string) => values.get(key) ?? 10) as never,
        set: (async (_by: unknown, _scope: unknown, key: string, value: unknown) => {
          values.set(key, value);
        }) as never,
      },
      record: async (entry) => {
        recorded.push(entry);
      },
      list: async () => [],
      clock: { now: () => new Date("2026-12-30T10:00:00Z") },
    });
    const boss = { id: "a", label: "admin@example.com", role: ACCOUNT_ROLE.admin };
    for (const bad of [0, 21, 2.5, "3"])
      await expect(admin.change(boss, { [STORAGE_SETTING.folderDepth]: bad })).rejects.toMatchObject({
        code: "INVALID_SETTING",
      });
    expect(values.size).toBe(0);
    expect(recorded).toHaveLength(0);
    await admin.change(boss, { [STORAGE_SETTING.folderDepth]: 3 });
    expect(values.get(STORAGE_SETTING.folderDepth)).toBe(3);
    expect(recorded).toMatchObject([
      { action: "storage.settings.changed", target: { id: "storage.folderDepth" }, detail: { before: 10, after: 3 } },
    ]);
  });
});

describe("another account's folders", () => {
  it("are FOLDER_NOT_FOUND to read, create in, rename, move, or receive a move, and nothing changes", async () => {
    const { service, lines } = world();
    const annas = await created(service, ANNA, "private");
    const boris = await created(service, BORIS, "mine");
    const before = lines.length;
    const notFound = async (work: Promise<unknown>) =>
      expect((await refusal(work)).code).toBe(DOCUMENT_ERROR.folderNotFound);
    await notFound(service.read(BORIS, annas.id));
    await notFound(service.list(BORIS, annas.id));
    await notFound(created(service, BORIS, "x", annas.id));
    await notFound(service.rename(BORIS, annas.id, "x"));
    await notFound(service.move(BORIS, annas.id, null));
    await notFound(service.move(BORIS, boris.id, annas.id));
    await notFound(service.read(ANNA, "nowhere"));
    expect((await service.read(ANNA, annas.id)).name).toBe("private");
    expect((await service.read(BORIS, boris.id)).parentId).toBeNull();
    expect(lines).toHaveLength(before);
  });
});
