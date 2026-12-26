import { fileURLToPath } from "node:url";

import { defineConfig } from "@playwright/test";

import { dayApart, filmsFolder, missingTools, toolsHere } from "./e2e/film/output.mts";

/**
 * The recorder of the home's films (`pnpm film:home`, docs/agents.md): the journeys' own app, database and scanner, but it films, so it is
 * a configuration of its own and `test:e2e` never films. What it needs is checked here, before a server or a container starts.
 */
process.env.HOME_FILMS_DIR = filmsFolder(process.env.HOME_FILMS_DIR, fileURLToPath(new URL("../../", import.meta.url)));
const missing = missingTools(toolsHere());
if (missing.length > 0) throw new Error(`the recorder needs ${missing.join("; ")}`);

const apart = dayApart(new Date());
if (apart) throw new Error(apart);

const { default: journeys } = await import("./playwright.config.mts");
const [server] = [journeys.webServer ?? []].flat();
if (!server) throw new Error("the journeys start no app: there is nothing to film");
// The configuration is read again by the worker, which would draw other keys: the app and its retention job share the first ones.
process.env.HOME_FILMS_APP_ENV ??= JSON.stringify(server.env);

export default defineConfig(journeys, {
  testDir: "e2e/film",
  testMatch: /\.film\.mts$/,
  // One take is filmed in real time, then encoded in two formats.
  timeout: 240_000,
});
