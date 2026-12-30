import { beforeEach, describe, expect, it, vi } from "vitest";

const runtime = vi.hoisted(() => ({
  resolve: vi.fn(),
  changePassword: vi.fn(),
}));

vi.mock("@/app/accounts-edge", () => ({
  accountsRuntime: () => ({
    env: {},
    service: { changePassword: runtime.changePassword },
    sessions: { resolve: runtime.resolve },
  }),
  callerOf: () => ({ ip: "203.0.113.9", userAgent: "vitest" }),
}));

import { PUT } from "./route";

const put = (body: string, cookie?: string) =>
  PUT(
    new Request("https://www.kridoc.com/api/account/password", {
      method: "PUT",
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body,
    }),
  );

describe("PUT /api/account/password", () => {
  beforeEach(() => {
    runtime.resolve.mockReset();
    runtime.changePassword.mockReset();
  });

  it("answers 401 without a session and changes nothing", async () => {
    runtime.resolve.mockResolvedValue(null);
    const response = await put(JSON.stringify({ current: "a", next: "b" }));
    expect(response.status).toBe(401);
    expect(runtime.changePassword).not.toHaveBeenCalled();
  });

  it("answers 400 on a malformed body", async () => {
    runtime.resolve.mockResolvedValue({ account: { id: "account-1" } });
    const response = await put("not json");
    expect(response.status).toBe(400);
    expect(runtime.changePassword).not.toHaveBeenCalled();
  });

  it("answers 400 when a field is missing", async () => {
    runtime.resolve.mockResolvedValue({ account: { id: "account-1" } });
    const response = await put(JSON.stringify({ current: "only" }));
    expect(response.status).toBe(400);
  });
});
