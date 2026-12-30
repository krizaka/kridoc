import type { Query } from "@krizaka/db";

import { createAccountStore } from "./account-store";

export interface PasswordReplacementDeps {
  /** The unit of work of the database: a failure rolls everything back and is rethrown. */
  transaction: <T>(work: (run: Query) => Promise<T>) => Promise<T>;
  /** The sessions over the transaction's own query, so their writes belong to it. */
  sessionsOn: (run: Query) => { revokeOthers: (accountId: string, keepToken: string | undefined) => Promise<unknown> };
}

/** The new hash and the end of the other sessions, in one transaction: both happen, or neither. */
export function createPasswordReplacement(deps: PasswordReplacementDeps) {
  return (accountId: string, passwordHash: string, keepToken: string | undefined): Promise<void> =>
    deps.transaction(async (run) => {
      await createAccountStore(run).setPasswordHash(accountId, passwordHash);
      await deps.sessionsOn(run).revokeOthers(accountId, keepToken);
    });
}
