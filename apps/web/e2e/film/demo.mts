import { execFileSync } from "node:child_process";

import type { APIRequestContext, Browser } from "@playwright/test";
import pg from "pg";

import type { Locale } from "../../lib/i18n.ts";
import type { FilmedDocument } from "./shelf.mts";

/**
 * The demo copy the takes are filmed on. Every document goes through the app's own route (quarantine, type, size, malware scan), and the
 * erasing is the app's own job. One thing is written outside the app: the day a document was added, so the list has a past.
 */
interface AppEnv extends Record<string, string> {
  DATABASE_URL: string;
}

/** The settings of the running app (made up for the run by playwright.config.mts): its retention job must read the same ones. */
function appEnv(): AppEnv {
  const shared: Partial<AppEnv> = JSON.parse(process.env.HOME_FILMS_APP_ENV ?? "{}");
  if (!shared.DATABASE_URL) throw new Error("run the recorder with `pnpm film:home`");
  return { ...shared, DATABASE_URL: shared.DATABASE_URL };
}

/** What the made files say, so nobody takes one for a real paper. */
const PAPER: Record<Locale, { kind: string; line: string }> = {
  fr: {
    kind: "Document de démonstration",
    line: "Ce document est un exemple fait pour une démonstration de Kridoc. Il ne contient aucune donnée réelle.",
  },
  en: {
    kind: "Demonstration document",
    line: "This document is an example made for a demonstration of Kridoc. It holds no real data.",
  },
};

const LINES_PER_PAGE = 9;

/** A real file for a document: a PDF of its length, or the picture of a sheet. */
async function fileOf(browser: Browser, { title, mediaType, pages }: FilmedDocument, locale: Locale) {
  const { kind, line } = PAPER[locale];
  const sheet = await browser.newPage({ viewport: { width: 1000, height: 1294 } });
  const body = `<p>${line}</p>`.repeat(pages * LINES_PER_PAGE);
  await sheet.setContent(
    `<body style="font:15px/1.6 Georgia,serif;margin:56px"><p>${kind}</p><h1 style="font-size:24px">${title}</h1>${body}</body>`,
  );
  const picture = mediaType === "image/jpeg";
  const buffer = picture
    ? await sheet.screenshot({ type: "jpeg", quality: 82 })
    : await sheet.pdf({ format: "Letter" });
  await sheet.close();
  return { name: picture ? "exemple.jpg" : "exemple.pdf", mimeType: mediaType, buffer };
}

/** Removes every document of the account through the app's own route: a take starts from an empty list. */
export async function emptyShelf(app: APIRequestContext): Promise<void> {
  const { documents }: { documents: { id: string }[] } = await (await app.get("/api/documents")).json();
  for (const { id } of documents) {
    const answer = await app.delete(`/api/documents/${id}`);
    if (!answer.ok()) throw new Error(`removing a document answered ${answer.status()}`);
  }
}

/** Hands a document to Kridoc, as an owner would: it is kept only once accepted, after its scan. */
export async function hand(app: APIRequestContext, browser: Browser, document: FilmedDocument, locale: Locale) {
  const file = await fileOf(browser, document, locale);
  const answer = await app.post("/api/documents", { multipart: { title: document.title, file } });
  if (answer.status() !== 201) throw new Error(`« ${document.title} » answered ${answer.status()}`);
  const { document: kept }: { document: { id: string } } = await answer.json();
  if (document.addedAt) await setAddedAt(kept.id, document.addedAt);
}

async function setAddedAt(id: string, addedAt: string): Promise<void> {
  const db = new pg.Client({ connectionString: appEnv().DATABASE_URL });
  await db.connect();
  try {
    const { rowCount } = await db.query("UPDATE document SET created_at = $1 WHERE id = $2", [addedAt, id]);
    if (rowCount !== 1) throw new Error("the document to date is not in the demo database");
  } finally {
    await db.end();
  }
}

/** Runs the app's own retention job (`pnpm storage:sweep`) and returns how many documents it erased. */
export function eraseExpired(): number {
  const pnpm = process.env.npm_execpath;
  if (!pnpm) throw new Error("run the recorder with `pnpm film:home`");
  const counts = execFileSync(process.execPath, [pnpm, "run", "storage:sweep"], {
    encoding: "utf8",
    env: { ...process.env, ...appEnv() },
  });
  const erased = /storage:sweep: (\d+) expired/.exec(counts)?.[1];
  if (erased === undefined) throw new Error("the retention job did not say what it erased");
  return Number(erased);
}
