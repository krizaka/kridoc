import { describe, expect, it } from "vitest";

import { filesOf, TAKES } from "@/e2e/film/takes.mts";
import nextConfig from "@/next.config.mjs";

import { recordingOf } from "./recordings";
import manifest from "./recordings.json";

describe("the recordings of the home", () => {
  it("every take has its three files", () => {
    expect(TAKES).toHaveLength(16);
    const names = TAKES.flatMap(({ name, layout, theme, locale }) =>
      ["-poster.jpg", ".mp4", ".webm"].map(
        (end) => `products/kridoc/home/kridoc-web-${name}-${layout}-${theme}-${locale}${end}`,
      ),
    );
    expect(new Set(names).size).toBe(48);
    expect(Object.keys(manifest.files).sort((a, b) => a.localeCompare(b))).toEqual(
      names.sort((a, b) => a.localeCompare(b)),
    );
    for (const hash of Object.values(manifest.files)) expect(hash).toMatch(/^[0-9a-f]{10}$/);
  });

  it("the recorder and the home name the same takes", () => {
    expect(new Set(TAKES.map(({ name }) => name))).toEqual(new Set(["arrive", "due"]));
    const recorded = TAKES.flatMap((take) => Object.values(filesOf(take)));
    expect(recorded).toHaveLength(48);
    expect(recorded.map((file) => `products/kridoc/home/${file}`).sort((a, b) => a.localeCompare(b))).toEqual(
      Object.keys(manifest.files).sort((a, b) => a.localeCompare(b)),
    );
  });

  it("the takes show the current app", () => {
    const [major = 0, minor = 0] = manifest.filmedOn.split(".").map(Number);
    expect(major * 1000 + minor, `the takes were filmed on @krizaka/ui ${manifest.filmedOn}`).toBeGreaterThanOrEqual(
      5012,
    );
  });

  it("a take resolves to its hashed address", async () => {
    const hashOf = (name: string) => new Map(Object.entries(manifest.files)).get(`products/kridoc/home/${name}`);
    const folder = "https://krizaka-assets.b-cdn.net/sites/kridoc/home";
    const name = "kridoc-web-arrive-phone-dark-fr";
    expect(recordingOf({ name: "arrive", layout: "phone", theme: "dark", locale: "fr" })).toEqual({
      poster: `${folder}/${name}-poster.${hashOf(`${name}-poster.jpg`)}.jpg`,
      mp4: `${folder}/${name}.${hashOf(`${name}.mp4`)}.mp4`,
      webm: `${folder}/${name}.${hashOf(`${name}.webm`)}.webm`,
    });

    const [everywhere] = (await nextConfig.headers?.()) ?? [];
    const policy = everywhere?.headers.find(({ key }) => key === "Content-Security-Policy")?.value.split("; ") ?? [];
    const allowed = (directive: string) => policy.find((rule) => rule.startsWith(`${directive} `))?.split(" ") ?? [];
    for (const take of TAKES) {
      const { poster, mp4, webm } = recordingOf(take);
      expect(allowed("img-src")).toContain(new URL(poster).origin);
      for (const film of [mp4, webm]) expect(allowed("media-src")).toContain(new URL(film).origin);
      for (const file of [poster, mp4, webm]) expect(new URL(file).pathname).toMatch(/^\/sites\/kridoc\/home\//);
    }
  });
});
