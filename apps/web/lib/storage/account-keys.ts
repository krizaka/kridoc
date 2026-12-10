import type { ApiKeyView } from "@krizaka/api-keys";

import type { StorageClientStore } from "./client-port";
import type { StorageApiKeys } from "./storage-api-keys";

/** The refusals of the account's keys page that the key library does not already name. */
export const ACCOUNT_KEYS_ERROR = { noClient: "ACCOUNT_KEYS_NO_CLIENT" } as const;

export class AccountKeysError extends Error {
  constructor(readonly code: (typeof ACCOUNT_KEYS_ERROR)[keyof typeof ACCOUNT_KEYS_ERROR]) {
    super(code);
    this.name = "AccountKeysError";
  }
}

export interface NewAccountKey {
  name: string;
  scopes: readonly string[];
  expiresInDays: number;
}

export interface AccountKeys {
  list(accountId: string): Promise<ApiKeyView[]>;
  /** The whole key is in the answer once; only its view can be read again. @throws AccountKeysError `noClient`, ApiKeyError */
  issue(accountId: string, input: NewAccountKey): Promise<{ key: string; view: ApiKeyView }>;
  /** @throws ApiKeyError `API_KEY_NOT_FOUND` for a key of another account */
  revoke(accountId: string, id: string): Promise<void>;
}

export interface AccountKeysDeps {
  api: StorageApiKeys;
  clients: Pick<StorageClientStore, "findActiveByAccount">;
  /** Settings: how many live keys one account may hold. */
  maxActive: number;
}

/** What an account does with its keys, all through @krizaka/api-keys (the owner id is the account's): no second key logic. */
export function createAccountKeys(deps: AccountKeysDeps): AccountKeys {
  const plan = { maxActive: deps.maxActive };
  const { keys } = deps.api;
  return {
    async list(accountId) {
      return (await keys.list(accountId)).map((record) => keys.publicView(record));
    },
    async issue(accountId, input) {
      if (!(await deps.clients.findActiveByAccount(accountId))) throw new AccountKeysError(ACCOUNT_KEYS_ERROR.noClient);
      const { key, record } = await keys.create(accountId, input, plan);
      return { key, view: keys.publicView(record) };
    },
    revoke: (accountId, id) => keys.revoke(accountId, id),
  };
}
