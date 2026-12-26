import { fileURLToPath } from "node:url";

import library from "@krizaka/ui/package.json" with { type: "json" };
import { defineConfig } from "@playwright/test";

import { filmsFolder, folderRefusal, missingTools, toolsHere } from "./e2e/film/output.mts";
import { onlyTake } from "./e2e/film/takes.mts";

/**
 * The recorder of the home's films (`pnpm film:home`, docs/agents.md): the journeys' own app, database and scanner, but it films, so it is
 * a configuration of its own and `test:e2e` never films. What it needs is checked here, before a server or a container starts.
 */
const folder = filmsFolder(process.env.HOME_FILMS_DIR, fileURLToPath(new URL("../../", import.meta.url)));
process.env.HOME_FILMS_DIR = folder;
const only = onlyTake(process.env.HOME_FILMS_TAKE);
const missing = missingTools(toolsHere());
if (missing.length > 0) throw new Error(`the recorder needs ${missing.join("; ")}`);

const { default: journeys } = await import("./playwright.config.mts");
const [server] = [journeys.webServer ?? []].flat();
if (!server) throw new Error("the journeys start no app: there is nothing to film");
// The configuration is read again by the worker, when the first film may be in the folder already: the folder is judged once, before.
const refusal = process.env.HOME_FILMS_APP_ENV ? null : folderRefusal(folder, library.version, only !== null);
if (refusal) throw new Error(refusal);
// The worker would also draw other keys: the app and its retention job share the first ones.
process.env.HOME_FILMS_APP_ENV ??= JSON.stringify(server.env);

export default defineConfig(journeys, {
  testDir: "e2e/film",
  testMatch: /\.film\.mts$/,
  ...(only ? { grep: new RegExp(only) } : {}),
  // One take is filmed in real time, then encoded in two formats.
  timeout: 240_000,
});
