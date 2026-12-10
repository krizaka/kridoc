import { accountKeysRoute } from "@/app/account-keys-edge";
import { jsonOf } from "@/lib/auth/http";

export const dynamic = "force-dynamic";

/** The signed-in account's own keys: never another account's, never a secret. */
export async function GET(request: Request) {
  return accountKeysRoute(request, async ({ keys, accountId }) => jsonOf({ keys: await keys.list(accountId) }));
}

/** Issues a key owned by the account; the whole key is in this answer once. */
export async function POST(request: Request) {
  return accountKeysRoute(request, async ({ keys, accountId, body }) =>
    jsonOf(await keys.issue(accountId, await body()), { status: 201 }),
  );
}
