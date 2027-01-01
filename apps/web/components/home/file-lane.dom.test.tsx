// @vitest-environment jsdom
// The lane in a browser (krizaka-internal#8650): the card, the check and the sentence follow the file the reader picks.
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FILE_CASES, stopOf } from "@/lib/home/file-cases";
import { typeset } from "@/lib/home/typeset";
import { getDictionary, LOCALES } from "@/lib/i18n";

import { FileChecks } from "./FileChecks";
import { drawn, reducedMotion } from "./home-dom-kit";

afterEach(() => vi.unstubAllGlobals());

describe("a file picked on the lane", () => {
  it("shows its card, the check that stops it and the app's sentence", async () => {
    reducedMotion(true);
    for (const locale of LOCALES) {
      const t = getDictionary(locale);
      const { host, close } = await drawn(<FileChecks t={t} />);
      const radios = [...host.querySelectorAll<HTMLElement>("[role=radio]")];
      for (const [index, file] of FILE_CASES.entries()) {
        await act(async () => radios[index]?.click());
        const words = t.home.file.cases[file];
        const stop = stopOf(file);
        const verdict = host.querySelector(".kz-lane-verdict");
        expect(verdict?.getAttribute("data-outcome"), file).toBe(stop?.outcome ?? "accepted");
        expect(verdict?.textContent).toContain(stop ? typeset(t.documents.errors[stop.error]) : words.outcome);
        const handed = host.querySelector(".kz-lane-from");
        expect(handed?.firstElementChild?.textContent).toBe(`${words.name}${words.kind} · ${words.size}`);
        expect(handed?.querySelector(".kz-lane-stamp")?.textContent).toBe(
          t.home.file.outcomes[stop?.outcome ?? "accepted"],
        );
        const stopped = host.querySelector("[data-shows=refused], [data-shows=pending]");
        expect(stopped?.getAttribute("data-gate") ?? null, file).toBe(stop?.gate ?? null);
      }
      await close();
    }
  });
});
