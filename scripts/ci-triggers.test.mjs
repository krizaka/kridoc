import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The CI and the Sonar analysis (the `sonar: true` input of the org workflow) run on every push to main, so the state of main is measured
// after each merge (krizaka-internal#5913). The trigger block is read as text: the file has no YAML dependency in this repository.
const ci = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
const triggers = ci.slice(ci.indexOf("\non:") + 1, ci.indexOf("\nconcurrency:"));

test("ci.yml runs on a push to main, and still on pull requests and the merge queue", () => {
  assert.match(triggers, /^ {2}push:\n {4}branches: \[main\]$/m);
  assert.match(triggers, /^ {2}pull_request:$/m);
  assert.match(triggers, /^ {2}merge_group:$/m);
});

test("a run on main is never cancelled by the next one, so each merge commit gets its analysis", () => {
  assert.match(ci, /cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}/);
});

// The browser journeys (krizaka-internal#8143): the shared workflow runs them when `e2e-script` names a script, and its gate, read by the
// required check below, is red when they are. The inputs are read as text too.
const input = (name) => new RegExp(`^ {6}${name}: (.+)$`, "m").exec(ci)?.[1].replaceAll("'", "");
const scripts = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).scripts;

test("ci.yml runs the browser journeys, on one browser, through a script that exists", () => {
  assert.equal(input("e2e-script"), "e2e:ci");
  assert.equal(input("e2e-browsers"), "chromium");
  assert.match(scripts["e2e:ci"], /@kridoc\/web exec playwright test "\$@"/);
});

test("the pages journey runs in CI: without its folder it holds no test", () => {
  assert.match(ci, /^ {8}PAGES_CAPTURES_DIR=\S+$/m);
});

test("the required check fails when the gate of the shared workflow is not a success", () => {
  const verify = ci.slice(ci.indexOf("\n  verify:"));
  assert.match(verify, /needs: ci\n {4}if: \$\{\{ always\(\) \}\}/);
  assert.match(verify, /RESULT: \$\{\{ needs\.ci\.outputs\.result \}\}/);
  assert.match(verify, /run: test "\$RESULT" = success/);
});

test("the journeys run when what they cover changes, and only then", () => {
  const relevant = new RegExp(input("e2e-relevant") ?? "^$");
  for (const file of [
    "apps/web/app/page.tsx",
    "apps/web/messages/fr.json",
    "apps/web/e2e/home.journey.mts",
    "apps/web/playwright.config.mts",
    "infra/migrations/2026-11-01-example.sql",
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    ".github/workflows/ci.yml",
  ])
    assert.match(file, relevant);
  for (const file of [
    "README.md",
    "CHANGELOG.md",
    ".do/app.yaml",
    ".github/workflows/production.yml",
    "scripts/sg-fix.mjs",
  ])
    assert.doesNotMatch(file, relevant);
});
