import type { Metadata } from "next";

import { accountKeysOf } from "@/app/account-keys-edge";
import { accountOfPage } from "@/app/account-pages-edge";
import { AccountKeys } from "@/components/AccountKeys";
import { SignedInShell } from "@/components/SignedInShell";
import { ACCOUNT_ROLE } from "@/lib/auth/account-store";
import { SETTINGS } from "@/lib/env";
import { asLocale, getDictionary } from "@/lib/i18n";
import { SHELL_PAGE } from "@/lib/shell-page";

export const dynamic = "force-dynamic";

export async function generateMetadata(props: Readonly<{ params: Promise<{ locale: string }> }>): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: getDictionary(asLocale(locale)).accountKeys.meta.title, robots: { index: false } };
}

/** The signed-in account's API keys: listed with their rights and last use, created (shown once) and revoked. Only its own, never another's. */
export default async function AccountKeysPage({ params }: Readonly<{ params: Promise<{ locale: string }> }>) {
  const locale = asLocale((await params).locale);
  const account = await accountOfPage(locale, `/${locale}/account/keys`);
  const dictionary = getDictionary(locale);
  const t = dictionary.accountKeys;
  const keys = await accountKeysOf().list(account.id);
  return (
    <SignedInShell
      locale={locale}
      account={{ email: account.email, isAdmin: account.role === ACCOUNT_ROLE.admin }}
      current={SHELL_PAGE.keys}
      title={t.title}
      labels={dictionary.shell}
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-4 p-6">
        <p className="text-sm text-fg-muted">{t.description}</p>
        <AccountKeys
          locale={locale}
          keys={keys}
          labels={t}
          defaultExpiryDays={SETTINGS.storageKeys.defaultExpiryDays}
        />
      </div>
    </SignedInShell>
  );
}
