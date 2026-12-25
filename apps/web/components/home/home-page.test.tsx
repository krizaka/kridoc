import { NavBarItems, NavBarLink, NavBarMobile, NavBarMobileLink, NavBarRoot } from "@krizaka/ui/nav-bar";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import Home from "@/app/[locale]/page";
import { LOCALES } from "@/lib/i18n";

import { homeHtml, linksOf, pieceOf, textOf } from "./home-test-kit";
import { dataOf, doorsOf } from "./page-guard-kit";

/* The home of www.kridoc.com, first part (krizaka-internal#8010): the validated words, no door, no dead anchor. */
const HERO = {
  fr: {
    title: "Gardés au Canada. Effacés à\u00a0l’échéance.",
    lead: "Kridoc garde les documents que vos clients vous confient. Pour les petites entreprises du Québec.",
    state:
      "En développement. Accès sur invitation\u00a0: les inscriptions et la connexion sont fermées, et ouvriront quand notre objectif sera atteint.",
  },
  en: {
    title: "Kept in Canada. Erased when due.",
    lead: "Kridoc keeps the documents your clients hand you. For small businesses in Québec.",
    state:
      "In development. Access is by invitation: sign-up and sign-in are closed, and will open when our goal is reached.",
  },
} as const;

const LIMITS = {
  fr: [
    "Kridoc ne garde encore aucun document. L’effacement à l’échéance est écrit, mais il n’est pas encore en service.",
    "Vous ne déposez pas encore un fichier depuis l’écran\u00a0: la liste se lit et se trie.",
    "Pas encore de dossiers, de recherche ni de partage.",
    "Une seule durée de conservation, la même pour tous les comptes\u00a0: vous ne la choisissez pas encore.",
    "Kridoc détient les clés de chiffrement\u00a0: ce n’est pas un chiffrement de bout en bout.",
    "Il ne remplace pas l’avis d’un juriste sur la Loi 25.",
  ],
  en: [
    "Kridoc keeps no document yet. Erasing when due is written, but it is not in service yet.",
    "You cannot send a file from the screen yet: the list is read and sorted.",
    "No folders, search or sharing yet.",
    "One retention period, the same for every account: you do not choose it yet.",
    "Kridoc holds the encryption keys: this is not end-to-end encryption.",
    "It does not replace a lawyer’s advice on Law 25.",
  ],
} as const;

const sectionOf = (html: string, id: string) =>
  [...html.matchAll(/<section\b[\s\S]*?<\/section>/g)]
    .map(([section]) => section)
    .find((s) => s.includes(`id="${id}"`));

/** The doors in what the server hands to the browser: the links of a closed menu are there, never in the rendered page. */
const doorsInData = (page: unknown) => doorsOf(JSON.stringify(dataOf(page)));

describe("the home", () => {
  // React also logs each hook that throws while the data is read (page-guard-kit.ts).
  beforeAll(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
  afterAll(() => vi.restoreAllMocks());

  it("the hero says the promise, for whom, and that access is closed", async () => {
    for (const locale of LOCALES) {
      const html = await homeHtml(locale);
      expect(html.match(/<h1\b/g)).toHaveLength(1);
      expect(textOf(pieceOf(html, "<h1", "</h1>"))).toBe(HERO[locale].title);
      const hero = textOf(pieceOf(html, "<main", "</section>"));
      expect(hero).toContain(HERO[locale].lead);
      expect(hero).toContain(HERO[locale].state);
      // Said a second time under the closing button, beside the way to write.
      expect(textOf(sectionOf(html, "contact") ?? "")).toContain(HERO[locale].state);
    }
  });

  it("the home shows no door and no code link", async () => {
    for (const locale of LOCALES) {
      const html = await homeHtml(locale);
      const links = linksOf(html);
      expect(links.length).toBeGreaterThan(5);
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
      expect(anchors).toEqual(["#contenu", "#limites", "#limites"]);
      for (const anchor of anchors) expect(html).toContain(` id="${anchor.slice(1)}"`);
    }
  });

  it("the limits say what is missing", async () => {
    for (const locale of LOCALES) {
      const items = [...(sectionOf(await homeHtml(locale), "limites") ?? "").matchAll(/<li\b[\s\S]*?<\/li>/g)];
      expect(items.map(([item]) => textOf(item))).toEqual(LIMITS[locale]);
    }
  });

  it("the table shows the four invented documents, each said to be an example", async () => {
    for (const locale of LOCALES) {
      const table = textOf(pieceOf(await homeHtml(locale), "<table", "</table>"));
      for (const day of ["2026-12-22", "2026-12-18", "2026-12-10", "2026-12-03"]) expect(table).toContain(day);
      expect(table.match(/\((exemple|example)\)/g)).toHaveLength(4);
    }
  });
});
