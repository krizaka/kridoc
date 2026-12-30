import { createSessions, dbSessionStore } from "@krizaka/auth";
import { type Clock, type Query } from "@krizaka/db";

import type { SessionAccount } from "./auth-service";

// @fixed: the letters of Kridoc's session tokens (`kd1.<43 characters>`)
const TOKEN_PREFIX = "kd";

/** Kridoc's web sessions over its `session` and `account` tables: a locked account opens nothing at once. The clock, the secret and the length are passed in. */
export function createAccountSessions(deps: { query: Query; clock: Clock; secret: () => string; sessionDays: number }) {
  const sessions = createSessions<SessionAccount>({
    store: dbSessionStore(deps.query, {
      sessions: "session",
      accounts: "account",
      columns: ["id", "email", "role", "locale"],
      toAccount: (row) => ({
        id: String(row.id),
        email: String(row.email),
        role: row.role as SessionAccount["role"],
        locale: row.locale as SessionAccount["locale"],
      }),
      active: { column: "status", equals: "ACTIVE" },
    }),
    clock: deps.clock,
    tokenPrefix: TOKEN_PREFIX,
    secret: deps.secret,
    sessionDays: deps.sessionDays,
  });
  return {
    ...sessions,
    /** Ends every session of the account except the one of `keepToken`. */
    async revokeOthers(accountId: string, keepToken: string | undefined): Promise<void> {
      const keep = sessions.isToken(keepToken) ? sessions.tokenHash(keepToken) : "";
      await deps.query(`DELETE FROM session WHERE account_id = $1 AND token_hash <> $2`, [accountId, keep]);
    },
  };
}
