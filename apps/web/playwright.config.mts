import { randomBytes } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { defineConfig, type PlaywrightTestConfig } from "@playwright/test";

import { localDatabase } from "./e2e/local-database.mts";
import { SCANNER } from "./e2e/scanner.setup.mts";

const CLOSED_JOURNEY = /access-closed\.journey\.mts$/;

/**
 * The project `open`, the journeys of the product through a real browser (`pnpm test:e2e`): the app in development mode on a throwaway
 * port, over a real PostgreSQL named by DATABASE_URL (the journeys make and drop their own database `kridoc_e2e` on it), the local storage
 * adapter in a temporary folder, a real malware scanner in Docker. Never production, never a real secret: every value is made up for the run.
 */
function open(): PlaywrightTestConfig {
  const baseURL = "http://localhost:3107";
  const database = localDatabase(process.env.DATABASE_URL);
  database.pathname = "/kridoc_e2e";
  return {
    projects: [{ name: "open", testIgnore: CLOSED_JOURNEY, use: { baseURL } }],
    globalSetup: ["./e2e/database.setup.mts", "./e2e/scanner.setup.mts"],
    webServer: {
      command: "pnpm exec next dev -p 3107",
      url: `${baseURL}/api/healthz`,
      timeout: 180_000,
      reuseExistingServer: false,
      env: {
        APP_ACCESS: "invitation",
        DATABASE_ENABLED: "on",
        DATABASE_URL: database.toString(),
        AUTH_SESSION_SECRET: randomBytes(32).toString("hex"),
        MEDIA_STORAGE_ENABLED: "on",
        MEDIA_STORAGE_PROVIDER: "local",
        MEDIA_STORAGE_ROOT: mkdtempSync(join(tmpdir(), "kridoc-e2e-")),
        MEDIA_DOCUMENTS_TENANT: "kridoc-e2e",
        MEDIA_VAULT_KEY: randomBytes(32).toString("base64"),
        MEDIA_SCAN_CLAMD_HOST: SCANNER.host,
        MEDIA_SCAN_CLAMD_PORT: String(SCANNER.port),
      },
    },
  };
}

/**
 * The project `closed` (`pnpm test:e2e:closed`, after `pnpm build`): the built app as production starts it, its doors shut, with no
 * database, no secret and no scanner. Nobody signs in there, so it needs no account.
 */
function closed(): PlaywrightTestConfig {
  const baseURL = "http://localhost:3108";
  return {
    projects: [{ name: "closed", testMatch: CLOSED_JOURNEY, use: { baseURL } }],
    webServer: {
      command: "env -u DATABASE_URL pnpm exec next start -p 3108",
      url: `${baseURL}/api/healthz`,
      reuseExistingServer: false,
      env: { APP_ACCESS: "closed", APP_PUBLIC_URL: baseURL, APP_SEARCH_INDEXING: "on", NODE_ENV: "production" },
    },
  };
}

export default defineConfig({
  testDir: "e2e",
  testMatch: /\.journey\.mts$/,
  fullyParallel: false,
  workers: 1,
  // A page is compiled on its first visit (development mode): on a CI runner the first journey takes 15 s, half of Playwright's default limit.
  timeout: 60_000,
  reporter: [["list"]],
  // One project a run, named by JOURNEYS_ACCESS: each starts its own server, and the closed one must need nothing of the other.
  ...(process.env.JOURNEYS_ACCESS === "closed" ? closed() : open()),
});
