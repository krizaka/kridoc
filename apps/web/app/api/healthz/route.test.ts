import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

afterEach(() => vi.unstubAllEnvs());

describe("GET /api/healthz", () => {
  it("is ready in production with no database and no accounts", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("AUTH_SESSION_SECRET", "");
    const response = GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "ok", problems: [] });
  });

  it("health reports the access", async () => {
    for (const [asked, access] of [
      [undefined, "closed"],
      ["closed", "closed"],
      ["invitation", "invitation"],
      ["open", "open"],
    ] as const) {
      vi.stubEnv("APP_ACCESS", asked);
      const response = GET();
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ access });
    }
  });
});
