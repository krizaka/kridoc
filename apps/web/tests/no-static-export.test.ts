import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "../../..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const inside = (folder: string, pattern: RegExp) =>
  readdirSync(join(ROOT, folder), { encoding: "utf8" })
    .filter((name) => pattern.test(name) && !name.includes(".test."))
    .map((name) => `${folder}/${name}`);

/** What builds, packs or deploys the app: its configs, its scripts, the workflows. */
const BUILDERS = [
  "package.json",
  "apps/web/package.json",
  "deploy/docker/Dockerfile",
  ".do/app.yaml",
  ...inside("apps/web", /^next\.config\./),
  ...inside("apps/web/scripts", /\.(mjs|mts|ts|sh)$/),
  ...inside("scripts", /\.(mjs|sh)$/),
  ...inside(".github/workflows", /\.ya?ml$/),
];

// One application runs everywhere, its doors shut in production (krizaka-internal#8029): a second, static build of it must not come back.
describe("one build of the app", () => {
  it("nothing builds a static export", () => {
    expect(BUILDERS.length).toBeGreaterThan(10);
    const EXPORT = /output:\s*["']export["']|next export|build:public|check:public|public-build|out-public/;
    expect(BUILDERS.filter((path) => EXPORT.test(read(path)))).toEqual([]);
    for (const gone of ["apps/web/next.config.public.mjs", "apps/web/lib/public-build"])
      expect(existsSync(join(ROOT, gone)), gone).toBe(false);
  });
});
