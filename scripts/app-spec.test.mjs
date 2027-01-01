import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

import { test } from "vitest";

// App Platform's spec, read as text: this repository has no YAML dependency at its root.
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const spec = read(".do/app.yaml");
const dockerfile = read("deploy/docker/Dockerfile");

/** A top-level block of the spec, from its key to the next one. */
const block = (key) => new RegExp(`^${key}:\\n((?: .*\\n|#.*\\n|\\n)*)`, "m").exec(spec)?.[1] ?? "";

test("the deploy migrates before it serves", () => {
  const jobs = block("jobs");
  assert.match(jobs, /^ {2}- name: migrate\n {4}kind: PRE_DEPLOY$/m);
  assert.match(jobs, /^ {4}run_command: node apps\/web\/dist\/db\/db-migrate\.mjs$/m);
  // The same source and image as the version it prepares, or the files applied would be another release's.
  for (const line of ["      branch: production", "    dockerfile_path: deploy/docker/Dockerfile"]) {
    assert.ok(jobs.includes(`${line}\n`), `jobs: ${line}`);
    assert.ok(block("services").includes(`${line}\n`), `services: ${line}`);
  }
});

test("the step and the app turn the database on together", () => {
  const enabled = (text) => /- key: DATABASE_ENABLED\n {8}scope: RUN_TIME\n {8}value: "(on|off)"/.exec(text)?.[1];
  assert.ok(enabled(block("jobs")));
  assert.equal(enabled(block("jobs")), enabled(block("services")));
});

test("the release step is never the one that empties a database", () => {
  assert.doesNotMatch(spec, /db[:-]rebuild/);
  assert.doesNotMatch(dockerfile, /db[:-]rebuild/);
});

test("the image carries the command and the migrations it reads", () => {
  assert.match(
    dockerfile,
    /^COPY --from=builder .*\/app\/apps\/web\/dist\/db\/db-migrate\.mjs \.\/apps\/web\/dist\/db\/db-migrate\.mjs$/m,
  );
  assert.match(dockerfile, /^COPY --from=builder .*\/app\/infra\/migrations \.\/infra\/migrations$/m);
  assert.ok(existsSync(new URL("../infra/migrations", import.meta.url)));
});
