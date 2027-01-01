/**
 * The public pages of Kridoc: what anybody reads, whatever the access (krizaka-internal#8029). One list, read by the proxy (a closed
 * product serves these and nothing else), the journeys and their checks. A page is added here AND reviewed for server parts.
 * Never in the list: sign-in, account, documents, admin.
 */
export const PUBLIC_LOCALES = ["fr", "en"];

/** The page folders under `app/[locale]/` ("" is the home). */
export const PUBLIC_PAGES = [""];

/** Their addresses (`/fr`, `/en`). */
export const PUBLIC_ROUTES = PUBLIC_LOCALES.flatMap((locale) =>
  PUBLIC_PAGES.map((page) => (page ? `/${locale}/${page}` : `/${locale}`)),
);

/** What is served beside the pages: the language choice, the crawlers' files, the pictures of `app/`, and the health the platform reads. */
export const PUBLIC_FILES = ["/", "/robots.txt", "/sitemap.xml", "/llms.txt", "/og.png", "/icon.svg", "/api/healthz"];

const PUBLIC_PATHS = new Set([...PUBLIC_ROUTES, ...PUBLIC_FILES]);

/** Whether an address stays served when the product is closed: an exact address of the list, never a prefix or a pattern. */
export const isPublicPath = (pathname) => PUBLIC_PATHS.has(pathname);
