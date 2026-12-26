// @vitest-environment jsdom
// The person's documents keep the reader's bearings when they are sorted (krizaka-internal#8357): the rows slide to their new
// place, or are there at once under reduced motion. The slide itself is @krizaka/ui's ListShift.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getDictionary } from "@/lib/i18n";

import { AccountDocuments } from "./AccountDocuments";
import { DocumentsTable } from "./DocumentsTable";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const t = getDictionary("en");
const ROW_HEIGHT = 40;

const documentOf = (id: string, title: string, day: number) => ({
  id,
  title,
  mediaType: "application/pdf",
  sizeBytes: 2048,
  createdAt: `2026-12-${day}T15:00:00.000Z`,
});
/** Newest first, as the screen opens: Lease, Insurance, Invoice. */
const DOCUMENTS = [documentOf("1", "Lease", 22), documentOf("2", "Insurance", 21), documentOf("3", "Invoice", 20)];

let root: Root;
let host: HTMLElement;
/** The rows that slid, with the place each one started from. */
let slid: [string | undefined, unknown][];

const rows = () => [...host.querySelectorAll<HTMLElement>("tbody > tr")];
const titleOf = (row: Element) => DOCUMENTS.find(({ title }) => row.textContent.includes(title))?.title;
const titles = () => rows().map(titleOf);

/** The person's system asks for less movement, or not. */
const reducedMotion = (reduce: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    addEventListener() {},
    removeEventListener() {},
  }));

/** What jsdom does not do: each row is laid out under the one before it, and an animation only leaves its trace. */
function stubLayout() {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return DOMRect.fromRect({ y: Math.max(0, rows().indexOf(this as HTMLElement)) * ROW_HEIGHT, height: ROW_HEIGHT });
  });
  Element.prototype.getAnimations = () => [];
  Element.prototype.animate = function (this: Element, frames) {
    slid.push([titleOf(this), (frames as Keyframe[])[0]?.translate]);
    return Object.assign(new EventTarget(), { cancel() {}, finish() {} }) as unknown as Animation;
  };
}

beforeEach(() => {
  slid = [];
  reducedMotion(false);
  stubLayout();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const show = (Screen: typeof DocumentsTable) =>
  act(async () =>
    root.render(<Screen documents={DOCUMENTS} labels={t.account.documents.table} types={t.documents.types} />),
  );
const sortByTitle = () =>
  act(async () => {
    [...host.querySelectorAll("button")]
      .find((button) => button.textContent.includes(t.account.documents.table.title))
      ?.click();
  });

describe("the person's documents, when they sort them", () => {
  it("open newest first, and nothing moves", async () => {
    await show(AccountDocuments);
    expect(titles()).toEqual(["Lease", "Insurance", "Invoice"]);
    expect(slid).toEqual([]);
  });

  it("each row slides from its old place to the new one", async () => {
    await show(AccountDocuments);
    await sortByTitle();
    expect(titles()).toEqual(["Insurance", "Invoice", "Lease"]);
    expect(slid).toEqual([
      ["Insurance", `0px ${ROW_HEIGHT}px`],
      ["Invoice", `0px ${ROW_HEIGHT}px`],
      ["Lease", `0px ${-2 * ROW_HEIGHT}px`],
    ]);
  });

  it("under reduced motion the final order is there at once", async () => {
    reducedMotion(true);
    await show(AccountDocuments);
    await sortByTitle();
    expect(titles()).toEqual(["Insurance", "Invoice", "Lease"]);
    expect(slid).toEqual([]);
  });

  it("the same table on the public home sorts without moving a row", async () => {
    await show(DocumentsTable);
    await sortByTitle();
    expect(titles()).toEqual(["Insurance", "Invoice", "Lease"]);
    expect(slid).toEqual([]);
  });
});
