import { join } from "node:path";

import { PUBLIC_PAGES } from "./pages.mjs";

/**
 * The public export of Kridoc (krizaka-internal#7428): the pages a visitor may read, with no server part, no database and no sign-in.
 * One list, read by the build script (which stages exactly these page files), the export check and their tests.
 * A page is added here AND reviewed for server parts: nothing else is ever exported. Never in the list: sign-in, account, documents, admin.
 */
export const PUBLIC_LOCALES = ["fr", "en"];

export { PUBLIC_PAGES } from "./pages.mjs";

/** The routes the export holds, as the check reads them in the output folder (`/fr`, `/en`). */
export const PUBLIC_ROUTES = PUBLIC_LOCALES.flatMap((locale) =>
  PUBLIC_PAGES.map((page) => (page ? `/${locale}/${page}` : `/${locale}`)),
);

/** HTML files that are not routes: the static host's own pages are handled by the check; Kridoc has no HTML file in public/. */
export const PUBLIC_ASSET_PAGES = [];

/** Files of `app/` the staged project needs besides the page files (styles, icon): never a route of their own. */
export const PUBLIC_APP_ASSETS = ["globals.css", "icon.svg"];

/** What the staged project links to, unchanged, from `apps/web`: the code the pages import. */
export const PUBLIC_SHARED_ENTRIES = ["components", "lib", "messages", "package.json", "postcss.config.mjs"];

/** The target the staged build is made for. */
export const PUBLIC_TARGET = "public";

/** The files of `app/` the staged project links, relative to it: the locale layout, the page of each exported folder, the assets. */
export const stagedAppFiles = () => [
  ...PUBLIC_APP_ASSETS,
  join("[locale]", "layout.tsx"),
  ...PUBLIC_PAGES.map((page) => join("[locale]", page, "page.tsx")),
];
