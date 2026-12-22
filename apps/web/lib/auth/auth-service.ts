import { passwordProblem } from "@krizaka/auth";
import type { Limiter } from "@krizaka/rate-limit";

import { ACCOUNT_STATUS, type AccountRecord, type AccountStore } from "./account-store";
import type { PasswordChangeInput, SignInInput, SignUpInput } from "./credentials";
import { AUTH_ERROR, AuthError } from "./errors";

/** Who is asking: the address the limiter counts and what the session remembers. */
export interface Caller {
  ip: string | null;
  userAgent: string | null;
}

/** What a signed-in account is, as the session carries it (never the hash). */
export interface SessionAccount {
  id: string;
  email: string;
  role: AccountRecord["role"];
  locale: AccountRecord["locale"];
}

export interface OpenedSession {
  account: SessionAccount;
  token: string;
  expires: Date;
}

export interface PasswordAuditLine {
  action: "account.password.changed" | "account.password.refused";
  accountId: string;
  /** The typed refusal's code, when refused. */
  reason?: string;
}

/** Who changes the password: the signed-in account, the token of its current session, and where the call comes from. */
export interface PasswordChangeContext {
  accountId: string;
  token: string | undefined;
  caller: Caller;
}

export interface AuthServiceDeps {
  accounts: AccountStore;
  limiter: Limiter;
  hash: (password: string) => Promise<string>;
  verify: (password: string, hash: string) => Promise<boolean>;
  /** A hash to verify against when the address has no account: the same work, the same time. */
  decoy: () => Promise<string>;
  openSession: (accountId: string, caller: Caller) => Promise<{ token: string; expires: Date }>;
  closeSession: (token: string | undefined) => Promise<void>;
  /** Ends every session of the account but the one of this token. */
  closeOtherSessions: (accountId: string, keepToken: string | undefined) => Promise<void>;
  /** One line per change: who and what, never a password or a hash. */
  audit: (line: PasswordAuditLine) => void;
  signupOpen: boolean;
  maxFailedSignIns: number;
}

const accountOf = (record: AccountRecord): SessionAccount => ({
  id: record.id,
  email: record.email,
  role: record.role,
  locale: record.locale,
});

export interface AuthService {
  signIn(input: SignInInput, caller: Caller): Promise<OpenedSession>;
  signUp(input: SignUpInput, caller: Caller): Promise<OpenedSession>;
  signOut(token: string | undefined): Promise<void>;
  /** Changes the password of a signed-in account and ends its other sessions; the current one stays. @throws AuthError */
  changePassword(input: PasswordChangeInput, context: PasswordChangeContext): Promise<void>;
}

/** Sign-in, sign-up and sign-out of Kridoc's own accounts. Ports in, typed `AuthError` out; nothing here logs a password or a token. */
export function createAuthService(deps: AuthServiceDeps): AuthService {
  /** The password check, the lock and the count of wrong ones: one job. A locked account is named only to whoever knows its password. */
  async function authenticate(input: SignInInput): Promise<AccountRecord> {
    const record = await deps.accounts.findByEmail(input.email);
    const right = await deps.verify(input.password, record?.passwordHash ?? (await deps.decoy()));
    if (!record || !right) {
      if (record?.status === ACCOUNT_STATUS.active) await deps.accounts.recordFailure(record.id, deps.maxFailedSignIns);
      throw new AuthError(AUTH_ERROR.invalidCredentials);
    }
    if (record.status === ACCOUNT_STATUS.locked) throw new AuthError(AUTH_ERROR.accountLocked);
    await deps.accounts.recordSuccess(record.id);
    return record;
  }

  async function enforce(
    action: "signIn" | "signUp" | "passwordChange",
    caller: Caller,
    subject?: string,
  ): Promise<void> {
    await deps.limiter.enforce(action, { ip: caller.ip, subject });
  }

  /** The new password's length, as a typed refusal. */
  function assertPolicy(password: string): void {
    const problem = passwordProblem(password);
    if (problem === "TOO_SHORT") throw new AuthError(AUTH_ERROR.passwordTooShort);
    if (problem === "TOO_LONG") throw new AuthError(AUTH_ERROR.passwordTooLong);
  }

  /** The checks of a change, in order: the right current password, then the policy. Nothing is written here. */
  async function assertMayChange(input: PasswordChangeInput, accountId: string): Promise<void> {
    const record = await deps.accounts.findById(accountId);
    const right = await deps.verify(input.current, record?.passwordHash ?? (await deps.decoy()));
    if (!record || !right) throw new AuthError(AUTH_ERROR.currentPasswordWrong);
    assertPolicy(input.next);
  }

  const opened = async (record: AccountRecord, caller: Caller): Promise<OpenedSession> => ({
    account: accountOf(record),
    ...(await deps.openSession(record.id, caller)),
  });

  return {
    async signIn(input, caller) {
      await enforce("signIn", caller, input.email);
      const record = await authenticate(input);
      await deps.limiter.forget("signIn", { ip: caller.ip, subject: input.email });
      return opened(record, caller);
    },
    async signUp(input, caller) {
      if (!deps.signupOpen) throw new AuthError(AUTH_ERROR.signupClosed);
      await enforce("signUp", caller);
      assertPolicy(input.password);
      const record = await deps.accounts.create({
        email: input.email,
        passwordHash: await deps.hash(input.password),
        locale: input.locale ?? "fr",
      });
      if (!record) throw new AuthError(AUTH_ERROR.emailTaken);
      return opened(record, caller);
    },
    async changePassword(input, context) {
      const { accountId, token, caller } = context;
      await enforce("passwordChange", caller, accountId);
      try {
        await assertMayChange(input, accountId);
      } catch (error) {
        if (error instanceof AuthError)
          deps.audit({ action: "account.password.refused", accountId, reason: error.code });
        throw error;
      }
      await deps.accounts.setPasswordHash(accountId, await deps.hash(input.next));
      await deps.closeOtherSessions(accountId, token);
      await deps.limiter.forget("passwordChange", { ip: caller.ip, subject: accountId });
      deps.audit({ action: "account.password.changed", accountId });
    },
    signOut: (token) => deps.closeSession(token),
  };
}
