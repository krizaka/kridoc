import { beforeEach, describe, expect, it, vi } from "vitest";

import { createFolderService } from "@/lib/storage/folder-service";
import { documentRefusal } from "@/lib/storage/http";
import { memoryDocumentStore } from "@/lib/storage/memory-document-store";
import { memoryFolderStore } from "@/lib/storage/memory-folder-store";

const world = vi.hoisted(() => ({ owner: "anna", folders: null as unknown }));

vi.mock("@/app/documents-edge", () => ({
  documentRoute: async (request: Request, work: (runtime: unknown) => Promise<Response>) => {
    try {
      return await work({ folders: world.folders, ownerOf: async () => world.owner });
    } catch (error) {
      return documentRefusal(error, request);
    }
  },
}));

import { GET as GET_ONE, PATCH } from "./[id]/route";
import { GET, POST } from "./route";

const URL_BASE = "https://www.kridoc.com/api/folders";
const json = (method: string, url: string, body?: unknown) =>
  new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const created = async (name: string, parentId: string | null = null) =>
  ((await (await POST(json("POST", URL_BASE, { name, parentId }))).json()) as { folder: { id: string } }).folder;

describe("the folder routes, with the feature on", () => {
  beforeEach(() => {
    world.owner = "anna";
    world.folders = createFolderService({
      folders: memoryFolderStore(memoryDocumentStore()),
      depth: async () => 3,
      audit: async () => undefined,
    });
  });

  it("creates with 201, lists the child under its parent and reads the path and what it contains", async () => {
    const top = await created("Taxes");
    const response = await POST(json("POST", URL_BASE, { name: "2026", parentId: top.id }));
    expect(response.status).toBe(201);
    const child = ((await response.json()) as { folder: { id: string } }).folder;
    const list = (await (await GET(json("GET", `${URL_BASE}?parent=${top.id}`))).json()) as {
      folders: { id: string }[];
    };
    expect(list.folders.map((f) => f.id)).toEqual([child.id]);
    const detail = (await (await GET_ONE(json("GET", `${URL_BASE}/${child.id}`), params(child.id))).json()) as {
      path: { id: string }[];
      contains: unknown;
    };
    expect(detail.path.map((f) => f.id)).toEqual([top.id]);
    expect(detail.contains).toEqual({ folders: 0, documents: 0 });
  });

  it("answers 400 FOLDER_NAME_INVALID when the name is missing", async () => {
    const response = await POST(json("POST", URL_BASE, {}));
    expect(response.status).toBe(400);
    expect(JSON.stringify(await response.json())).toContain("FOLDER_NAME_INVALID");
  });

  it("renames with a name and moves with a parentId", async () => {
    const top = await created("Taxes");
    const child = await created("2026", top.id);
    const renamed = await PATCH(json("PATCH", `${URL_BASE}/${child.id}`, { name: "Year" }), params(child.id));
    expect(renamed.status).toBe(200);
    expect(((await renamed.json()) as { folder: { name: string } }).folder.name).toBe("Year");
    const moved = await PATCH(json("PATCH", `${URL_BASE}/${child.id}`, { parentId: null }), params(child.id));
    expect(moved.status).toBe(200);
    expect(((await moved.json()) as { folder: { parentId: string | null } }).folder.parentId).toBeNull();
  });

  it("answers 400 FOLDER_BODY_INVALID with both fields, and changes nothing", async () => {
    const top = await created("Taxes");
    const response = await PATCH(json("PATCH", `${URL_BASE}/${top.id}`, { name: "X", parentId: null }), params(top.id));
    expect(response.status).toBe(400);
    expect(JSON.stringify(await response.json())).toContain("FOLDER_BODY_INVALID");
    const after = (await (await GET_ONE(json("GET", `${URL_BASE}/${top.id}`), params(top.id))).json()) as {
      folder: { name: string };
    };
    expect(after.folder.name).toBe("Taxes");
  });

  it("answers 404 FOLDER_NOT_FOUND for another account's folder", async () => {
    const top = await created("Taxes");
    world.owner = "boris";
    const response = await GET_ONE(json("GET", `${URL_BASE}/${top.id}`), params(top.id));
    expect(response.status).toBe(404);
    expect(JSON.stringify(await response.json())).toContain("FOLDER_NOT_FOUND");
  });
});
