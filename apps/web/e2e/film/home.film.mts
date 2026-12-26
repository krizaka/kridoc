import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import library from "@krizaka/ui/package.json" with { type: "json" };
import { type BrowserContext, expect, type Page, test } from "@playwright/test";

import { ENDED_LEASE_ADDED } from "../../lib/home/example-documents.ts";
import { type Take, takeName } from "../../lib/home/recordings.ts";
import { MEMBER, signIn } from "../accounts.mts";
import { emptyShelf, eraseExpired, hand } from "./demo.mts";
import { encode, partsOf, probe, writeManifest } from "./encode.mts";
import { type Film, handOn, SCALE, setStage, SHAPES, startFilm } from "./record.mts";
import { openingShelf } from "./shelf.mts";
import { filesOf, TAKES } from "./takes.mts";
import { WORDS } from "./words.mts";

/** Checked by playwright.film.config.mts: it exists, outside the repository. */
const FOLDER = process.env.HOME_FILMS_DIR ?? "";

/** What plays in a take. Each returns the second of the film its still is taken at. */
interface Scene {
  page: Page;
  film: Film;
  take: Take;
  /** Hands the arriving document over, off screen. */
  arrive: () => Promise<void>;
}

const reload = async (page: Page) => {
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(250);
};

const PLAYS: Record<Take["name"], (scene: Scene) => Promise<number>> = {
  /** A file is handed to Kridoc (off screen: the screen takes no file yet); the list shows it first, then sorts by size. */
  async arrive({ page, film, take, arrive }) {
    const { size } = WORDS[take.locale].account.documents.table;
    const { lease } = WORDS[take.locale].home.documents;
    await arrive();
    film.resume();
    await page.waitForTimeout(1500);
    await reload(page);
    await expect(page.getByText(lease, { exact: true }).first()).toBeVisible();
    const poster = film.clock() + 0.6;
    await page.waitForTimeout(2100);
    // The table's own sort: on a column's header, or on the row above the cards of a phone.
    await handOn(page).press(page.getByRole("button", { name: size }).first());
    await page.waitForTimeout(2400);
    return poster;
  },
  /** A document past the retention is listed; the app's retention job runs (off screen); the list no longer has it. */
  async due({ page, film, take }) {
    const ended = page.getByText(WORDS[take.locale].home.documents.endedLease, { exact: true });
    await expect(ended.first()).toBeVisible();
    film.resume();
    await page.waitForTimeout(1200);
    if (!SHAPES[take.layout].touch)
      await handOn(page).pointUnder(page.getByText(ENDED_LEASE_ADDED, { exact: true }).first());
    await page.waitForTimeout(400);
    const poster = film.clock();
    await page.waitForTimeout(1900);
    film.pause();
    expect(eraseExpired(), "the retention job erases the expired document, and only it").toBe(1);
    film.resume();
    await reload(page);
    await expect(ended).toHaveCount(0);
    await page.waitForTimeout(3200);
    return poster;
  },
};

/** The three files of a take, read back: their size, one picture track and no sound, a small weight. */
function checkFilm(take: Take): void {
  const { width, height } = SHAPES[take.layout].crop;
  const files = filesOf(take);
  for (const file of [files.mp4, files.webm, files.poster]) {
    const { streams, format } = probe(join(partsOf(FOLDER).cdn, file));
    expect(streams, `${file}: one picture track, no sound`).toHaveLength(1);
    expect(streams[0], file).toMatchObject({ codec_type: "video", width: width * SCALE, height: height * SCALE });
    if (file !== files.poster) expect(Number(format.size), `${file}: its weight`).toBeLessThan(200_000);
  }
}

test.describe("the takes show the app doing it", () => {
  let session: Awaited<ReturnType<BrowserContext["storageState"]>>;
  test.beforeAll(async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL });
    await signIn(page, MEMBER);
    // A page that never gets there stops the run now, not at the end of a take's four minutes.
    await page.waitForURL("**/en/account", { timeout: 60_000 });
    session = await page.context().storageState();
    await page.close();
  });

  for (const take of TAKES)
    test(takeName(take), async ({ browser, baseURL }) => {
      const { layout, theme, locale } = take;
      const { viewport, crop, touch } = SHAPES[layout];
      const context = await browser.newContext({
        baseURL,
        viewport,
        deviceScaleFactor: SCALE,
        colorScheme: theme,
        locale: `${locale}-CA`,
        storageState: session,
      });
      const frames = mkdtempSync(join(tmpdir(), "kridoc-film-"));
      try {
        await setStage(context, theme, touch);
        await emptyShelf(context.request);
        const { before, arriving } = openingShelf(take.name, layout, locale);
        for (const document of before) await hand(context.request, browser, document, locale);
        const page = await context.newPage();
        await page.goto(`/${locale}/documents`, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(500);

        const film = await startFilm(page, frames, crop);
        const arrive = async () => {
          for (const document of arriving) await hand(context.request, browser, document, locale);
        };
        const poster = await PLAYS[take.name]({ page, film, take, arrive });
        const filmed = await film.stop(poster);
        expect(filmed.seconds, "the take lasts as long as its scene").toBeGreaterThan(6);
        encode(take, filmed, FOLDER);
        checkFilm(take);
        writeManifest(FOLDER, library.version);
      } finally {
        await context.close();
        rmSync(frames, { recursive: true, force: true });
      }
    });
});

test("each film has its size, no sound and a small weight", () => {
  for (const take of TAKES) checkFilm(take);
});
