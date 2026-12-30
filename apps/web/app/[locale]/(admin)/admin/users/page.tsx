import type { Metadata } from "next";

import { accountDirectory, administratorOfPage } from "@/app/account-pages-edge";
import { SignedInShell } from "@/components/SignedInShell";
import { UsersTable } from "@/components/UsersTable";
import { asLocale, getDictionary } from "@/lib/i18n";
import { SHELL_PAGE } from "@/lib/shell-page";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = getDictionary(asLocale((await params).locale));
  return { title: t.usersAdmin.meta.title, robots: { index: false, follow: false } };
}

/** The administrator's users screen: every account, its role and status. Not found for anyone else; accounts are made with `pnpm auth:create-admin`. */
export default async function UsersAdminPage({ params }: Readonly<{ params: Promise<{ locale: string }> }>) {
  const locale = asLocale((await params).locale);
  const account = await administratorOfPage(locale, `/${locale}/admin/users`);
  const t = getDictionary(locale);
  const users = await accountDirectory().list();
  return (
    <SignedInShell
      locale={locale}
      account={{ email: account.email, isAdmin: true }}
      current={SHELL_PAGE.users}
      title={t.usersAdmin.title}
      labels={t.shell}
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-4 p-6">
        <p className="text-sm text-fg-muted">{t.usersAdmin.description}</p>
        <UsersTable users={users} labels={t.usersAdmin} />
      </div>
    </SignedInShell>
  );
}
