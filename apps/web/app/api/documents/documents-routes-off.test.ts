import { describe, expect, it } from "vitest";

import { GET as listFolders, POST as createFolder } from "../folders/route";
import { GET as readFolder, PATCH as changeFolder } from "../folders/[id]/route";
import { DELETE as deleteOne, GET as readOne } from "./[id]/route";
import { GET as list, POST as upload } from "./route";

const params = { params: Promise.resolve({ id: "00000000-0000-4000-8000-00000000000a" }) };

/** The documents feature is off by default: no document route answers, whatever is sent, and no session or body is read. */
describe("the document routes while MEDIA_STORAGE_ENABLED is off (the default)", () => {
  for (const [name, call] of [
    ["list", () => list(new Request("https://www.kridoc.com/api/documents"))],
    [
      "upload",
      () => upload(new Request("https://www.kridoc.com/api/documents", { method: "POST", body: "not a form" })),
    ],
    ["read", () => readOne(new Request("https://www.kridoc.com/api/documents/x"), params)],
    ["delete", () => deleteOne(new Request("https://www.kridoc.com/api/documents/x", { method: "DELETE" }), params)],
    ["folders list", () => listFolders(new Request("https://www.kridoc.com/api/folders"))],
    [
      "folder creation",
      () => createFolder(new Request("https://www.kridoc.com/api/folders", { method: "POST", body: "{" })),
    ],
    ["folder read", () => readFolder(new Request("https://www.kridoc.com/api/folders/x"), params)],
    [
      "folder rename or move",
      () => changeFolder(new Request("https://www.kridoc.com/api/folders/x", { method: "PATCH", body: "{" }), params),
    ],
  ] as const) {
    it(`${name} answers 404`, async () => {
      const response = await call();
      expect(response.status).toBe(404);
      expect((await response.json()).code).toBe("DOCUMENTS_OFF");
    });
  }
});
