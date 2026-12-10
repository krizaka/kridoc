import { memoryApiKeyStore } from "@krizaka/api-keys";

import { clientTokensOf } from "./client-tokens";
import { memoryStorageClientStore } from "./memory-client-store";
import { createStorageApiKeys } from "./storage-api-keys";
import { createStorageClients } from "./storage-clients";

/** The products' keys over memory adapters, for the tests of the keys service and of the account's keys page. */
export function storageKeysKit(clock: { now(): Date }) {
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
  return { clients, legacy, api };
}
