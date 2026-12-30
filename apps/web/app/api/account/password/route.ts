import { accountsRuntime, callerOf } from "@/app/accounts-edge";
import { parseInput, passwordChangeInput } from "@/lib/auth/credentials";
import { AUTH_ERROR, AuthError } from "@/lib/auth/errors";
import { jsonBody, jsonOf, refusal } from "@/lib/auth/http";
import { tokenOfRequest } from "@/lib/auth/session-cookie";

export const dynamic = "force-dynamic";

/** The signed-in account changes its password (`{ current, next }`): its other sessions end, this one stays. Rate limited; never echoes a password. */
export async function PUT(request: Request) {
  try {
    const { env, service, sessions } = accountsRuntime();
    const token = tokenOfRequest(request.headers);
    const session = await sessions.resolve(token);
    if (!session) throw new AuthError(AUTH_ERROR.unauthenticated);
    const input = parseInput(passwordChangeInput, await jsonBody(request));
    await service.changePassword(input, {
      accountId: session.account.id,
      token,
      caller: callerOf(request.headers, env),
    });
    return jsonOf({ ok: true });
  } catch (error) {
    return refusal(error, request);
  }
}
