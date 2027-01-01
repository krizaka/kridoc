import { afterEach, describe, expect, it, vi } from "vitest";

import { accountsRuntime } from "@/app/accounts-edge";
import { ACCESS, accessNow, assertAccess, closedAnswer, DOOR, productClosed } from "@/lib/access";
import { readEnv } from "@/lib/env";

/** An environment where accounts can be: the access, and made-up values for what it requires. */
const withAccess = (access?: string) =>
  readEnv({
    DATABASE_ENABLED: "on",
    DATABASE_URL: "postgresql://localhost:1/none",
    AUTH_SESSION_SECRET: "s".repeat(32),
    ...(access === undefined ? {} : { APP_ACCESS: access }),
  });
const refusalOfSignUp = (access: string) =>
  accountsRuntime(withAccess(access))
    .service.signUp({ email: "a@b.test", password: "x" }, { ip: "127.0.0.1", userAgent: "test" })
    .catch((error: { code?: string }) => error.code);

afterEach(() => vi.unstubAllEnvs());

describe("who may use the product (krizaka-internal#8029)", () => {
  it("an absent APP_ACCESS closes every way in", () => {
    for (const absent of [undefined, "", "on", "opened", "invitations"]) {
      const source = absent === undefined ? {} : { APP_ACCESS: absent };
      expect(accessNow(source), String(absent)).toBe(ACCESS.closed);
      for (const door of Object.values(DOOR)) expect(() => assertAccess(door, source), door).toThrow("ACCESS_CLOSED");
    }
    vi.stubEnv("APP_ACCESS", undefined);
    expect(productClosed()).toBe(true);
    expect(() => accountsRuntime(withAccess())).toThrow("ACCESS_CLOSED");
  });

  it("the accounts follow the access", async () => {
    for (const access of [ACCESS.invitation, ACCESS.open]) {
      expect(productClosed({ APP_ACCESS: access })).toBe(false);
      for (const door of [DOOR.signIn, DOOR.session, DOOR.apiKey, DOOR.tokenLink])
        expect(() => assertAccess(door, { APP_ACCESS: access }), `${door} ${access}`).not.toThrow();
    }
    expect(() => assertAccess(DOOR.signUp, { APP_ACCESS: ACCESS.invitation })).toThrow("ACCESS_CLOSED");
    expect(() => assertAccess(DOOR.signUp, { APP_ACCESS: ACCESS.open })).not.toThrow();
    // The service itself: by invitation it refuses before it reads what was sent; open, it reads it.
    expect(await refusalOfSignUp(ACCESS.invitation)).toBe("SIGNUP_CLOSED");
    expect(await refusalOfSignUp(ACCESS.open)).toBe("PASSWORD_TOO_SHORT");
  });

  it("answers 403 ACCESS_CLOSED for a shut door, and nothing for any other error", async () => {
    const refused = (() => {
      try {
        return assertAccess(DOOR.session, {});
      } catch (error) {
        return error;
      }
    })();
    const answer = closedAnswer(refused);
    expect(answer?.status).toBe(403);
    expect(await answer?.json()).toMatchObject({ code: "ACCESS_CLOSED" });
    expect(closedAnswer(new Error("ACCESS_CLOSED"))).toBeNull();
  });
});
