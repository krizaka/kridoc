import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { test } from "vitest";

// The caller of the org's journeys, read as text: this repository has no YAML dependency at its root.
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const workflow = read(".github/workflows/journeys.yml");
const input = (name) => new RegExp(`^ {6}${name}: (.+)$`, "m").exec(workflow)?.[1];

test("the closed project runs on every pull request", () => {
  const triggers = workflow.slice(workflow.indexOf("\non:"), workflow.indexOf("\nconcurrency:"));
  // No path filter: a route added anywhere is asked.
  assert.match(triggers, /^ {2}pull_request:$/m);
  assert.match(triggers, /^ {2}merge_group:$/m);
  assert.doesNotMatch(triggers, /paths/);
  assert.match(
    workflow,
    /^ {2}journeys:\n {4}uses: krizaka\/\.github\/\.github\/workflows\/journeys\.yml@[0-9a-f]{40} /m,
  );
  assert.equal(input("access"), "closed");
  assert.match(input("command") ?? "", /^pnpm run test:e2e:closed --reporter=json,html$/);
  const scripts = JSON.parse(read(`${input("working-directory")}/package.json`)).scripts;
  assert.equal(scripts["test:e2e:closed"], "JOURNEYS_ACCESS=closed playwright test --project=closed");
});

test("the closed project starts without a database, closed as production is", () => {
  const config = read("apps/web/playwright.config.mts");
  const closed = config.slice(config.indexOf("function closed()"), config.indexOf("export default"));
  assert.match(closed, /env -u DATABASE_URL pnpm exec next start/);
  assert.match(closed, /APP_ACCESS: "closed"/);
  assert.doesNotMatch(closed, /database|globalSetup|DATABASE_ENABLED/);
});
