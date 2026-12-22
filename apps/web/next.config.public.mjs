import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { PUBLIC_TARGET } from "./lib/public-build/routes.mjs";

/**
 * The public export (krizaka-internal#7428): `scripts/build-public.mjs` stages a project that links the page files of
 * `lib/public-build/routes.mjs` and this file as its `next.config.mjs`, then runs `next build` there. A static export has no
 * server, no proxy and no API: the pages are rendered once, here, and the result is plain files. The coming-soon home reads no
 * session and no database, so no module is swapped; a page that does is added to the list together with its alias, here.
 */
const packageVersion = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;
const appVersion = process.env.APP_VERSION?.trim() || packageVersion;

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  // Each page is a folder with an index.html: any static host serves /fr without a rewrite rule.
  trailingSlash: true,
  // The monorepo root: the linked files resolve outside the staged folder.
  turbopack: { root: fileURLToPath(new URL("../..", import.meta.url)), resolveAlias: {} },
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_APP_VERSION: appVersion, NEXT_PUBLIC_BUILD_TARGET: PUBLIC_TARGET },
};

export default nextConfig;
