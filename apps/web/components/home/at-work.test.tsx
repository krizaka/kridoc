import { describe, expect, it } from "vitest";

import { LOCALES } from "@/lib/i18n";

import { homeHtml, sectionOf, textOf } from "./home-test-kit";

/* « Kridoc au travail. » (krizaka-internal#8088): two recordings of the real app, each saying what it shows and what it is not. */
const WORDS = {
  fr: {
    lead: "Deux enregistrements de l’application web, faits sur une copie de démonstration. Les documents sont inventés.",
    takes: [
      {
        said: "Un fichier arrive. Un bail est remis à Kridoc. Vérifié, puis gardé, il prend la tête de la liste. La liste se trie ensuite par taille.",
        note: "Web Le fichier est remis hors de l’écran\u00a0: vous ne déposez pas encore un fichier depuis l’écran.",
        alt: "L’écran Documents de Kridoc\u00a0: en tête de liste, «\u00a0Bail, logement 4 (exemple)\u00a0», ajouté le jour de l’enregistrement.",
      },
      {
        said: "L’échéance passe. Un bail ajouté le 2016-12-20 a plus de dix ans, la durée de conservation par défaut. L’effacement passe\u00a0: le bail n’est plus dans la liste.",
        note: "Web Sur cette copie, la date du bail est posée à la main et l’effacement est lancé à la main\u00a0; son attente est coupée au montage. L’effacement n’est pas encore en service.",
        alt: "L’écran Documents de Kridoc\u00a0: trois documents, dont «\u00a0Bail échu, logement 2 (exemple)\u00a0», ajouté le 2016-12-20.",
      },
    ],
  },
  en: {
    lead: "Two recordings of the web app, made on a demonstration copy. The documents are made up.",
    takes: [
      {
        said: "A file arrives. A lease is handed to Kridoc. Checked, then kept, it takes the top of the list. The list then sorts by size.",
        note: "Web The file is handed over off screen: you cannot drop a file from the screen yet.",
        alt: "Kridoc’s Documents screen: at the top of the list, “Lease, unit 4 (example)”, added on the day of the recording.",
      },
      {
        said: "The retention runs out. A lease added on 2016-12-20 is more than ten years old, the default retention. The erasing runs: the lease is no longer in the list.",
        note: "Web On this copy the lease’s date is set by hand and the erasing is started by hand; its wait is cut from the recording. Erasing is not in service yet.",
        alt: "Kridoc’s Documents screen: three documents, one of them “Ended lease, unit 2 (example)”, added on 2016-12-20.",
      },
    ],
  },
} as const;

describe("Kridoc at work", () => {
  it("each recording says what it shows and what it is not", async () => {
    for (const locale of LOCALES) {
      const section = sectionOf(await homeHtml(locale), "application");
      const { lead, takes } = WORDS[locale];
      // A date is kept on one line by an element of its own, which adds no space.
      const text = textOf(section.replaceAll(/<span class="whitespace-nowrap">([^<]*)<\/span>/g, "$1"));
      expect(text).toContain(lead);
      for (const { said, note } of takes) {
        expect(text).toContain(said);
        expect(text).toContain(note);
      }
      const stills = [...section.matchAll(/<img\b[^>]*>/g)].map(([image]) => image);
      expect(stills.map((image) => /\salt="([^"]*)"/.exec(image)?.[1])).toEqual(takes.map(({ alt }) => alt));
      // The film is the browser's to load, and only when motion is welcome.
      expect(section).not.toContain("<video");
    }
  });
});
