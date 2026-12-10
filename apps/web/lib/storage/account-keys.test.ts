import { memoryApiKeyStore } from "@krizaka/api-keys";
import { describe, expect, it } from "vitest";

import { ACCOUNT_KEYS_ERROR, createAccountKeys } from "./account-keys";
import { STORAGE_PRODUCT, STORAGE_SCOPE } from "./client-port";
import { clientTokensOf } from "./client-tokens";
import { memoryStorageClientStore } from "./memory-client-store";
import { createStorageApiKeys } from "./storage-api-keys";
import { createStorageClients } from "./storage-clients";

const ME = "00000000-0000-4000-8000-0000000000a1";
const OTHER = "00000000-0000-4000-8000-0000000000a2";

async function setup() {
  const clock = { now: () => new Date("2026-12-10T12:00:00Z") };
  const clients = memoryStorageClientStore();
  const legacy = createStorageClients({
    store: clients,
    tokens: clientTokensOf(new Uint8Array(32).fill(7)),
    clock,
    audit: async () => {},
  });
  const api = createStorageApiKeys({
    store: memoryApiKeyStore(),
    clients,
    legacy,
    clock,
    rules: { env: "test", maxExpiryDays: 365, rotationGraceHours: 168, lastUsedEveryMinutes: 5 },
  });
  await legacy.issue({
    product: STORAGE_PRODUCT.verikora,
    tenantId: "verikora-test",
    scopes: Object.values(STORAGE_SCOPE),
    accountId: ME,
  });
  return { api, keys: createAccountKeys({ api, clients, maxActive: 5 }) };
}

describe("an account's keys", () => {
  it("issues a key shown once, listed without its secret, that opens the API", async () => {
    const { api, keys } = await setup();
    const { key, view } = await keys.issue(ME, { name: "verikora", scopes: ["put", "get"], expiresInDays: 90 });
    expect(key).toMatch(/^kdk_test_/);
    expect(view).toMatchObject({ name: "verikora", scopes: ["put", "get"], status: "active" });
    const listed = await keys.list(ME);
    expect(JSON.stringify(listed)).not.toContain(key);
    expect((await api.authenticate(key, "put")).tenantId).toBe("verikora-test");
  });

  it("refuses to issue for an account that has no storage client", async () => {
    const { keys } = await setup();
    await expect(keys.issue(OTHER, { name: "k", scopes: ["get"], expiresInDays: 30 })).rejects.toMatchObject({
      code: ACCOUNT_KEYS_ERROR.noClient,
    });
  });

  it("shows an account only its own keys and cannot revoke another's", async () => {
    const { keys } = await setup();
    const { view } = await keys.issue(ME, { name: "mine", scopes: ["get"], expiresInDays: 30 });
    expect(await keys.list(OTHER)).toEqual([]);
    await expect(keys.revoke(OTHER, view.id)).rejects.toBeDefined();
    await keys.revoke(ME, view.id);
    expect((await keys.list(ME))[0]?.status).toBe("revoked");
  });
});
