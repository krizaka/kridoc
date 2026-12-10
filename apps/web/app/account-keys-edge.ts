import { API_KEY_CODE, ApiKeyError, dbApiKeyStore } from "@krizaka/api-keys";
import { z } from "zod";

import { accountsRuntime } from "@/app/accounts-edge";
import { AUTH_ERROR, AuthError } from "@/lib/auth/errors";
import { jsonBody, localeOfRequest, problemOf, refusal } from "@/lib/auth/http";
import { tokenOfRequest } from "@/lib/auth/session-cookie";
import { databaseOf } from "@/lib/db/connection";
import { createStorageClientStore } from "@/lib/db/storage-client-store";
import { type Env, readEnv, SETTINGS } from "@/lib/env";
import { getDictionary } from "@/lib/i18n";
import { ACCOUNT_KEYS_ERROR, type AccountKeys, AccountKeysError, createAccountKeys } from "@/lib/storage/account-keys";
import { STORAGE_SCOPE } from "@/lib/storage/client-port";
import { createStorageApiKeys } from "@/lib/storage/storage-api-keys";
import { createStorageClients } from "@/lib/storage/storage-clients";

import { storageClientsOf } from "./storage-api-edge";
import { systemClock } from "./system-clock";

const keyBody = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.enum(Object.values(STORAGE_SCOPE))).min(1),
  expiresInDays: z.number().int().min(1).max(SETTINGS.storageKeys.maxExpiryDays),
});

/** The account's keys on the process's pool; the `kst1.` tokens still open the API through the same service. */
export function accountKeysOf(env: Env = readEnv()): AccountKeys {
  const { query } = databaseOf(env);
  const clients = createStorageClientStore(query);
  const legacy: ReturnType<typeof createStorageClients> = storageClientsOf(env);
  const api = createStorageApiKeys({
    store: dbApiKeyStore(query),
    clients,
    legacy,
    clock: systemClock,
    rules: { env: env.NODE_ENV === "production" ? "prod" : "test", ...SETTINGS.storageKeys },
  });
  return createAccountKeys({ api, clients, maxActive: SETTINGS.storageKeys.maxActive });
}

const STATUS_OF_KEY: Readonly<Record<string, number>> = {
  [API_KEY_CODE.notFound]: 404,
  [API_KEY_CODE.limit]: 409,
  [ACCOUNT_KEYS_ERROR.noClient]: 409,
};

/** A refusal of the keys page: the library's and the page's codes keep their status, anything else is the accounts' one answer. */
function keysRefusal(error: unknown, request: Request): Response {
  const code = error instanceof ApiKeyError || error instanceof AccountKeysError ? error.code : null;
  if (!code) return refusal(error, request);
  const status = STATUS_OF_KEY[code] ?? 400;
  return problemOf(
    code,
    status,
    (getDictionary(localeOfRequest(request)).accountKeys.errors as Record<string, string | undefined>)[code] ?? code,
  );
}

/** A keys route, whole: the accounts feature, the session's account, the one service call; every refusal answered in one place. */
export async function accountKeysRoute(
  request: Request,
  work: (ctx: {
    keys: AccountKeys;
    accountId: string;
    body: () => Promise<z.infer<typeof keyBody>>;
  }) => Promise<Response>,
): Promise<Response> {
  try {
    const { sessions } = accountsRuntime();
    const session = await sessions.resolve(tokenOfRequest(request.headers));
    if (!session) throw new AuthError(AUTH_ERROR.unauthenticated);
    const body = async () => {
      const parsed = keyBody.safeParse(await jsonBody(request));
      if (!parsed.success) throw new AuthError(AUTH_ERROR.invalidInput);
      return parsed.data;
    };
    return await work({ keys: accountKeysOf(), accountId: session.account.id, body });
  } catch (error) {
    return keysRefusal(error, request);
  }
}
