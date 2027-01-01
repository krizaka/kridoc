import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { config, proxy } from "@/proxy";

const call = (host: string, path = "/fr") => proxy(new NextRequest(`https://${host}${path}`, { headers: { host } }));

describe("the proxy on the dev host", () => {
  it("marks every answer of dev.kridoc.com noindex", () => {
    expect(call("dev.kridoc.com").headers.get("x-robots-tag")).toContain("noindex");
    expect(call("dev.kridoc.com", "/").headers.get("x-robots-tag")).toContain("noindex");
  });
  it("leaves www indexable", () => {
    expect(call("www.kridoc.com").headers.get("x-robots-tag")).toBeNull();
  });
});

const seen = (url: string, headers: Record<string, string> = {}) =>
  unstable_doesMiddlewareMatch({ config, nextConfig: {}, url, headers });

describe("the gate of a closed product (krizaka-internal#8050)", () => {
  const www = (path: string) => call("www.kridoc.com", path);
  const served = (path: string) => www(path).headers.get("x-middleware-next") === "1";

  beforeEach(() => void vi.stubEnv("APP_ACCESS", "closed"));
  afterEach(() => vi.unstubAllEnvs());

  it("the gate covers the api", async () => {
    for (const path of ["/api/storage/v1/objects/a.pdf", "/api/auth/sign-in", "/api/documents", "/api", "/a.json"]) {
      expect(seen(path), path).toBe(true);
      const answer = www(path);
      expect(answer.status, path).toBe(403);
      expect(await answer.json(), path).toMatchObject({ code: "ACCESS_CLOSED" });
    }
    // An exact address, never a prefix.
    expect(served("/api/healthz")).toBe(true);
    expect(www("/api/healthz/x").status).toBe(403);
  });

  it("lets a large body go to its route uncut, and only to a route of the API", () => {
    const file = "/api/storage/v1/objects/a.pdf";
    expect(seen(file, { "content-length": "999999" })).toBe(true);
    expect(seen(file, { "content-length": "20971520" })).toBe(false);
    expect(seen(file, { "transfer-encoding": "chunked" })).toBe(false);
    expect(seen("/fr/documents", { "content-length": "20971520", "transfer-encoding": "chunked" })).toBe(true);
  });

  it("shows the closed page in place of a page, in the language asked", () => {
    for (const [path, page] of [
      ["/en/sign-in", "/en/closed"],
      ["/fr/documents", "/fr/closed"],
      ["/account", "/fr/closed"],
    ] as const) {
      const answer = www(path);
      expect(answer.status, path).toBe(403);
      expect(answer.headers.get("x-middleware-rewrite"), path).toBe(`https://www.kridoc.com${page}`);
      expect(answer.headers.get("x-robots-tag"), path).toContain("noindex");
    }
  });

  it("serves the public list, and every address once it is not closed", () => {
    for (const path of ["/fr", "/en", "/robots.txt", "/sitemap.xml", "/llms.txt", "/og.png", "/icon.svg"])
      expect(served(path), path).toBe(true);
    vi.stubEnv("APP_ACCESS", "invitation");
    for (const path of ["/fr/sign-in", "/api/documents"]) expect(served(path), path).toBe(true);
  });
});
