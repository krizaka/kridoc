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
