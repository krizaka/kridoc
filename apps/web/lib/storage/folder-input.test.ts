import { describe, expect, it } from "vitest";

import { DOCUMENT_ERROR, DocumentError } from "./errors";
import { folderChangeOf, folderIdOf, folderInputOf, parentOfUrl } from "./folder-input";

const ID = "00000000-0000-4000-8000-00000000000a";
const post = (body: string) => new Request("https://www.kridoc.com/api/folders", { method: "POST", body });

describe("the folder routes' input", () => {
  it("parses a name and a parent, the root being null", async () => {
    expect(await folderInputOf(post(JSON.stringify({ name: "Taxes", parentId: ID })))).toEqual({
      name: "Taxes",
      parentId: ID,
    });
    expect(await folderInputOf(post(JSON.stringify({ parentId: null })))).toEqual({ parentId: null });
  });
  it("refuses a body that is not JSON, has an unknown field or a wrong type, as a refused name", async () => {
    for (const bad of ["nope", JSON.stringify({ name: 3 }), JSON.stringify({ name: "x", owner: "y" })])
      await expect(folderInputOf(post(bad))).rejects.toMatchObject({ code: DOCUMENT_ERROR.folderNameInvalid });
  });
  it("answers a folder that is not found for an id that is not an id, echoing nothing", () => {
    expect(() => folderIdOf("1; DROP")).toThrow(DocumentError);
    expect(() => folderIdOf("1; DROP")).toThrow("FOLDER_NOT_FOUND");
    expect(parentOfUrl(new Request("https://www.kridoc.com/api/folders"))).toBeNull();
    expect(parentOfUrl(new Request(`https://www.kridoc.com/api/folders?parent=${ID}`))).toBe(ID);
  });
  it("takes exactly one of a name or a parent for a change, refusing both or neither as FOLDER_BODY_INVALID", async () => {
    expect(await folderChangeOf(post(JSON.stringify({ name: "Taxes" })))).toEqual({ name: "Taxes" });
    expect(await folderChangeOf(post(JSON.stringify({ parentId: null })))).toEqual({ parentId: null });
    for (const bad of [{ name: "x", parentId: ID }, {}])
      await expect(folderChangeOf(post(JSON.stringify(bad)))).rejects.toMatchObject({
        code: DOCUMENT_ERROR.folderBodyInvalid,
      });
  });
});
