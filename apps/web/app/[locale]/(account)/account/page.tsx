import type { Metadata } from "next";

import { accountOfPage } from "@/app/account-pages-edge";
import { AccountSettingsPanel } from "@/components/AccountSettingsPanel";
import { SignedInShell } from "@/components/SignedInShell";
import { ACCOUNT_ROLE } from "@/lib/auth/account-store";
import { asLocale, getDictionary } from "@/lib/i18n";
import { SHELL_PAGE } from "@/lib/shell-page";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = getDictionary(asLocale((await params).locale));
  return { title: t.account.meta.title, robots: { index: false, follow: false } };
}

/** The account's settings on @krizaka/ui's account settings, inside the signed-in shell. */
export default async function AccountPage({ params }: Readonly<{ params: Promise<{ locale: string }> }>) {
  const locale = asLocale((await params).locale);
  const account = await accountOfPage(locale, `/${locale}/account`);
  const t = getDictionary(locale);
  return (
    <SignedInShell
      locale={locale}
      account={{ email: account.email, isAdmin: account.role === ACCOUNT_ROLE.admin }}
      current={SHELL_PAGE.account}
      title={t.account.title}
      labels={t.shell}
    >
      <div className="mx-auto max-w-3xl p-6">
        <AccountSettingsPanel locale={locale} email={account.email} labels={t.account.settings} />
      </div>
    </SignedInShell>
  );
}
