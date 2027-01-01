// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { NavBarItems, NavBarLink, NavBarMobile, NavBarMobileLink, NavBarRoot } from "@krizaka/ui/nav-bar";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import Home from "@/app/[locale]/page";
import { retentionBounds } from "@/lib/home/storage-bounds";
import { getDictionary, LOCALES } from "@/lib/i18n";
import { llmsText, pageMetadata, siteJsonLd } from "@/lib/seo";
import { STORAGE_SETTING, storageSettings } from "@/lib/storage/storage-settings";

import { FileChecks } from "./FileChecks";
import { drawn, reducedMotion } from "./home-dom-kit";
import { homeHtml, linksOf, pieceOf, sectionOf, textOf } from "./home-test-kit";
import { dataOf, doorsOf } from "./page-guard-kit";
import { RETENTION_STEP } from "./RulesDemo";

/* The home of www.kridoc.com (krizaka-internal#8650): the validated words, no door, no dead anchor. */
const HERO = {
  fr: {
    short: "En développement, sur invitation",
    title: "Contrôlés, chiffrés, gardés au Canada.",
    lead: "Kridoc contrôlera, chiffrera et gardera au Canada les documents que vos clients vous confient.",
    state:
      "En développement. Accès sur invitation\u00a0: les inscriptions et la connexion sont fermées, et ouvriront quand notre objectif sera atteint.",
  },
  en: {
    short: "In development, by invitation",
    title: "Checked, encrypted, kept in Canada.",
    lead: "Kridoc will check, encrypt and keep in Canada the documents your clients entrust to you.",
    state:
      "In development. Access is by invitation: sign-up and sign-in are closed, and will open when our goal is reached.",
  },
} as const;

/** Longer than one case of the lane stays, shorter than two (@krizaka/ui, 4.2 s). */
const TOUR_MS = 6000;

/** The doors in what the server hands to the browser: the links of a closed menu are there, never in the rendered page. */
const doorsInData = (page: unknown) => doorsOf(JSON.stringify(dataOf(page)));

describe("the home", () => {
  // React also logs each hook that throws while the data is read (page-guard-kit.ts).
  beforeAll(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
  afterAll(() => vi.restoreAllMocks());

  it("the title and the lead are the validated ones", async () => {
    for (const locale of LOCALES) {
      const html = await homeHtml(locale);
      expect(html.match(/<h1\b/g)).toHaveLength(1);
      expect(textOf(pieceOf(html, "<h1", "</h1>"))).toBe(HERO[locale].title);
      const hero = textOf(pieceOf(html, "<main", "</header>"));
      expect(hero).toContain(HERO[locale].lead);
      expect(hero).toContain(HERO[locale].short);
      expect(textOf(html)).toContain(HERO[locale].state);
    }
  });

  it("each word of the title takes its line from the lane, and the falcon wears Krizaka's own colours", async () => {
    for (const locale of LOCALES) {
      const html = await homeHtml(locale);
      const title = pieceOf(html, "<h1", "</h1>");
      for (const state of ["data-gate=scan", "data-gate=seal", ".kz-lane-to[data-reached]"])
        expect(title).toContain(`group-has-[${state.startsWith(".") ? state : `[${state}][data-shows=passed]`}]/home`);
      const lane = sectionOf(html, "fichier");
      for (const read of ['data-gate="scan"', 'data-gate="seal"', "data-reached", 'data-shows="passed"'])
        expect(lane).toContain(read);
      expect(lane).toContain("#ff9f00");
    }
  });

  it("no bound is typed in the catalogue", async () => {
    // Every number of the home's words is the size or the name of an example file.
    for (const locale of LOCALES) {
      const { hero, bar, file, places, rules, closing } = getDictionary(locale).home;
      const { cases, ...lane } = file;
      expect(JSON.stringify([hero, bar, lane, places, rules, closing])).not.toMatch(/\d/);
      expect(Object.keys(cases)).toHaveLength(5);
    }
    const rulesOf = async () => textOf(sectionOf(await homeHtml("fr"), "regles"));
    expect(await rulesOf()).toMatch(/30 jours ?10 ans.*1 Mo ?100 Mo.*PDF ?PNG ?JPEG ?WebP/);

    // The bounds change in the registry: the home says the new ones.
    const real = storageSettings.defOf.bind(storageSettings);
    const moved: Partial<Record<string, object>> = {
      [STORAGE_SETTING.retentionDays]: { default: 730, min: 60, max: 1460 },
      [STORAGE_SETTING.maxMb]: { default: 40, min: 5, max: 90 },
      [STORAGE_SETTING.allowedTypes]: { default: ["application/pdf"] },
    };
    const registry = vi
      .spyOn(storageSettings, "defOf")
      .mockImplementation(((key: Parameters<typeof real>[0]) => ({ ...real(key), ...moved[key] })) as typeof real);
    const after = await rulesOf();
    registry.mockRestore();
    expect(after).toMatch(/60 jours ?4 ans.*5 Mo ?90 Mo/);
    expect(after).toContain("40 Mo");
    expect(after).not.toMatch(/PNG|JPEG|WebP|100 Mo|10 ans/);
  });

  it("both ends of the retention are on the slider's step", () => {
    const { min, max, default: start } = retentionBounds();
    expect([(max - min) % RETENTION_STEP, (start - min) % RETENTION_STEP]).toEqual([0, 0]);
  });

  it("the home does not promise automatic erasure", async () => {
    for (const locale of LOCALES) {
      const page = JSON.stringify([textOf(await homeHtml(locale)), getDictionary(locale).home]);
      expect(page).not.toMatch(
        /échéance|when due|automati|effacés?\s+(?:à|quand|après|dès)|erased (?:when|once|after|from)/i,
      );
    }
  });

  // A refused file leaves the quarantine at once, but the bucket can keep a deleted version for days: the home says where the file does not go.
  it("the home, its metadata, llms.txt and its structured data promise no erasure", async () => {
    for (const locale of LOCALES) {
      const { home, meta } = getDictionary(locale);
      const said = [textOf(await homeHtml(locale)), home, meta, pageMetadata(locale), siteJsonLd(locale), llmsText()];
      expect(JSON.stringify(said)).not.toMatch(/effac|supprim|eras(e|ing|ure)|delet/i);
    }
  });

  it("reduced motion shows the verdict at once", async () => {
    vi.useFakeTimers();
    const t = getDictionary("fr");
    const verdictOf = (host: Element) => host.querySelector(".kz-lane-title")?.textContent;
    const afterAWhile = () => act(async () => void vi.advanceTimersByTime(TOUR_MS));

    reducedMotion(true);
    const still = await drawn(<FileChecks t={t} />);
    expect(verdictOf(still.host)).toBe("Accepté");
    expect(still.host.textContent).not.toContain(t.home.file.pause);
    await afterAWhile();
    expect(verdictOf(still.host)).toBe("Accepté");
    await still.close();

    // The same page moves on by itself for the others: the check above can fail.
    reducedMotion(false);
    const moving = await drawn(<FileChecks t={t} />);
    await afterAWhile();
    expect(verdictOf(moving.host)).toBe("Refusé");
    await moving.close();
    vi.useRealTimers();
    vi.unstubAllGlobals();

    // What the sheet animates on the lane and on the history, it stops under reduced motion.
    const sheet = readFileSync(createRequire(import.meta.url).resolve("@krizaka/ui/beta.css"), "utf8");
    const calm = sheet.slice(sheet.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    for (const rule of [".kz-lane", ".kz-settings", "animation: none", "transition: none"])
      expect(calm).toContain(rule);
  });

  it("the home shows no door and no code link", async () => {
    for (const locale of LOCALES) {
      const html = await homeHtml(locale);
      const links = linksOf(html);
      expect(links.length).toBeGreaterThan(5);
      expect(textOf(html)).toContain(HERO[locale].state);
      expect(doorsOf(html)).toEqual([]);
      expect(doorsInData(await Home({ params: Promise.resolve({ locale }) }))).toEqual([]);
      expect(links.filter((href) => /github|gitlab|bitbucket/i.test(href))).toEqual([]);
      expect(html).not.toContain("<form");
    }
  });

  it("a door is seen in the desktop bar, and in the phone menu that the page does not draw", () => {
    const desktop = (
      <NavBarRoot label="Navigation">
        <NavBarItems>
          <NavBarLink href="/fr/sign-in">Se connecter</NavBarLink>
        </NavBarItems>
      </NavBarRoot>
    );
    expect(doorsOf(renderToStaticMarkup(desktop))).toEqual(["/fr/sign-in"]);
    expect(doorsInData(desktop)).toEqual(["/fr/sign-in"]);

    const phone = (
      <NavBarRoot label="Navigation">
        <NavBarMobile openLabel="Ouvrir" closeLabel="Fermer">
          <NavBarMobileLink href="/fr/sign-up">Créer un compte</NavBarMobileLink>
        </NavBarMobile>
      </NavBarRoot>
    );
    expect(renderToStaticMarkup(phone)).not.toContain("sign-up");
    expect(doorsInData(phone)).toEqual(["/fr/sign-up"]);
  });

  it("no anchor leads nowhere", async () => {
    for (const locale of LOCALES) {
      const html = await homeHtml(locale);
      const anchors = linksOf(html).filter((href) => href.startsWith("#"));
      // The skip link, the bar and the footer.
      const sections = ["#fichier", "#lieux", "#regles"];
      expect(anchors).toEqual(["#contenu", ...sections, ...sections]);
      for (const anchor of anchors) expect(html).toContain(` id="${anchor.slice(1)}"`);
    }
  });

  it("lists nothing that is missing, and links to no such section", async () => {
    for (const locale of LOCALES) {
      const html = await homeHtml(locale);
      // One place says « not yet », in the founder's words (2026-12-31): where the documents will be kept (home-places.test.tsx).
      const elsewhere = html.replace(sectionOf(html, "lieux"), "");
      expect(elsewhere).not.toBe(html);
      expect(textOf(elsewhere)).not.toMatch(/ce qui manque|pas encore|what is (still )?missing|not (there )?yet/i);
      expect(html).not.toContain("limites");
    }
  });

  it("shows no film and no picture", async () => {
    for (const locale of LOCALES) expect(await homeHtml(locale)).not.toMatch(/<(?:video|img|picture)\b/);
  });

  it("the example files and the account are said to be made up", async () => {
    const SAID = {
      fr: ["Fichiers d’exemple inventés.", "d’un compte fictif", "Ici, rien n’est enregistré."],
      en: ["Example files, made up.", "of a made-up account", "Here, nothing is saved."],
    } as const;
    for (const locale of LOCALES) {
      const text = textOf(await homeHtml(locale));
      for (const words of SAID[locale]) expect(text).toContain(words);
    }
  });
});
