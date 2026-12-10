import { accountKeysRoute } from "@/app/account-keys-edge";
import { jsonOf } from "@/lib/auth/http";

export const dynamic = "force-dynamic";

/** Revokes one of the account's keys; a key of another account answers « not found ». */
export async function DELETE(request: Request, { params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  return accountKeysRoute(request, async ({ keys, accountId }) => {
    await keys.revoke(accountId, id);
    return jsonOf({ ok: true });
  });
}
