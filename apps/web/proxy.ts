import { accessRefusal } from "@krizaka/auth";
import { type NextRequest, NextResponse } from "next/server";

import { productClosed } from "@/lib/access";
import { devRedirect, isDevHost } from "@/lib/dev-host";
import { LOCALES } from "@/lib/i18n";
import { preferredLocale } from "@/lib/locale";
import { isPublicPath } from "@/lib/public-routes.mjs";
import { SITE_URL } from "@/lib/site";

const NOINDEX = "noindex, nofollow";

/**
 * When nobody may use the product (`APP_ACCESS=closed`, lib/access.ts) only the public list is served, before any other rule: the first of
 * the two locks. Then the dev host sends its pages to www (308), and an address without a language gets one (lib/locale.ts: French unless
 * asked otherwise).
 */
export function proxy(request: NextRequest) {
  const closed = productClosed() && !isPublicPath(request.nextUrl.pathname);
  const response = closed ? closedResponse(request) : routed(request);
  if (closed || isDevHost(request.headers.get("host"))) response.headers.set("X-Robots-Tag", NOINDEX);
  return response;
}

const chosenLocale = (request: NextRequest) =>
  preferredLocale(request.cookies.get("NEXT_LOCALE")?.value, request.headers.get("accept-language"));

/** The language an address names, if it names one. */
const localeOf = (pathname: string) => LOCALES.find((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));

/** The API, a file, or what the framework serves (`/_next/image`): no page, so nothing to route by language. */
const isData = (pathname: string): boolean => /^\/(?:api|_next)(?:\/|$)/.test(pathname) || pathname.includes(".");

/** What a closed product answers outside the public list: a refusal (403 `ACCESS_CLOSED`), or the closed page for an address people open. */
function closedResponse(request: NextRequest): NextResponse {
  const { status, headers, body } = accessRefusal();
  const { pathname } = request.nextUrl;
  if (isData(pathname)) return NextResponse.json(body, { status, headers });
  const page = `/${localeOf(pathname) ?? chosenLocale(request)}/closed`;
  return NextResponse.rewrite(new URL(page, request.url), { status });
}

function routed(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  if (isData(pathname)) return NextResponse.next();
  const to = devRedirect(request.headers.get("host"), pathname, search, SITE_URL, process.env.APP_DEV_HOST);
  if (to) return NextResponse.redirect(to, 308);
  if (localeOf(pathname)) return NextResponse.next();
  return NextResponse.redirect(new URL(`/${chosenLocale(request)}${pathname === "/" ? "" : pathname}`, request.url));
}

// Every address but the build's own assets: the API and a path with a dot too, so that a closed product leaves none aside. One case goes
// past this file: a request to the API that carries a large body, or does not say its size. Next keeps the body of whatever a proxy sees
// in memory, and cuts it at 10 MB without a word: a file would be kept half. Such a request meets its route, which refuses by itself when
// closed (`assertAccess`) before it reads a byte. The matcher must stay plain literals (Next reads it statically at build).
export const config = {
  matcher: [
    "/((?!_next/static/|api/).*)",
    {
      source: "/api/:path*",
      missing: [
        { type: "header", key: "content-length", value: "\\d{7,}" },
        { type: "header", key: "transfer-encoding" },
      ],
    },
  ],
};
