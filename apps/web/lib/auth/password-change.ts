import { passwordProblem } from "@krizaka/auth";
import { type Limiter, RateLimited } from "@krizaka/rate-limit";

import type { AccountStore } from "./account-store";
import type { PasswordChangeInput } from "./credentials";
import { AUTH_ERROR, AuthError } from "./errors";

export interface PasswordAuditLine {
  action: "account.password.changed" | "account.password.refused";
  accountId: string;
  /** The typed refusal's code, when refused. */
  reason?: string;
}

/** Who changes the password: the signed-in account, the token of its current session, and the address the limiter counts. */
export interface PasswordChangeContext {
  accountId: string;
  token: string | undefined;
  caller: { ip: string | null };
}

export interface PasswordChangeDeps {
  accounts: AccountStore;
  limiter: Limiter;
  hash: (password: string) => Promise<string>;
  verify: (password: string, hash: string) => Promise<boolean>;
  /** A hash to verify against when the account is gone: the same work, the same time. */
  decoy: () => Promise<string>;
  /** Saves the new hash and ends every session of the account but the one of this token: one atomic write. */
  replacePassword: (accountId: string, passwordHash: string, keepToken: string | undefined) => Promise<void>;
  /** One line per change: who and what, never a password or a hash. */
  audit: (line: PasswordAuditLine) => void;
}

/** The new password's length, as a typed refusal. */
export function assertPasswordPolicy(password: string): void {
  const problem = passwordProblem(password);
  if (problem === "TOO_SHORT") throw new AuthError(AUTH_ERROR.passwordTooShort);
  if (problem === "TOO_LONG") throw new AuthError(AUTH_ERROR.passwordTooLong);
}

/** The stable code of a refusal worth an audit line: a typed refusal or the limit; anything else is a failure, not a refusal. */
function refusalCode(error: unknown): string | null {
  if (error instanceof AuthError) return error.code;
  if (error instanceof RateLimited) return AUTH_ERROR.rateLimited;
  return null;
}

/** A signed-in account changes its password: the right current one, then the policy, then the new hash and the end of the other sessions. Every attempt counts toward the limit. */
export function createPasswordChange(deps: PasswordChangeDeps) {
  /** The checks, in order; nothing is written here. */
  async function assertMayChange(input: PasswordChangeInput, accountId: string): Promise<void> {
    const record = await deps.accounts.findById(accountId);
    const right = await deps.verify(input.current, record?.passwordHash ?? (await deps.decoy()));
    if (!record || !right) throw new AuthError(AUTH_ERROR.currentPasswordWrong);
    assertPasswordPolicy(input.next);
  }

  return async function changePassword(input: PasswordChangeInput, context: PasswordChangeContext): Promise<void> {
    const { accountId, token, caller } = context;
    const keys = { ip: caller.ip, subject: accountId };
    try {
      await deps.limiter.enforce("passwordChange", keys);
      await assertMayChange(input, accountId);
    } catch (error) {
      const reason = refusalCode(error);
      if (reason) deps.audit({ action: "account.password.refused", accountId, reason });
      throw error;
    }
    await deps.replacePassword(accountId, await deps.hash(input.next), token);
    await deps.limiter.forget("passwordChange", keys);
    deps.audit({ action: "account.password.changed", accountId });
  };
}
