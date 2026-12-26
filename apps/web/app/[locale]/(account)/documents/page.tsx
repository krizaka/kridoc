import { EmptyState } from "@krizaka/ui/empty-state";
import type { Metadata } from "next";

import { accountOfPage } from "@/app/account-pages-edge";
import { documentsRuntime } from "@/app/documents-edge";
import { AccountDocuments } from "@/components/AccountDocuments";
import { SignedInShell } from "@/components/SignedInShell";
import { ACCOUNT_ROLE } from "@/lib/auth/account-store";
import { readEnv } from "@/lib/env";
import { asLocale, getDictionary } from "@/lib/i18n";
import { SHELL_PAGE } from "@/lib/shell-page";
import { type DocumentView, documentView } from "@/lib/storage/document-service";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = getDictionary(asLocale((await params).locale));
  return { title: t.account.documents.meta.title, robots: { index: false, follow: false } };
}

/** The person's documents; none while the documents feature is off. */
async function documentsOf(accountId: string): Promise<DocumentView[]> {
  if (readEnv().MEDIA_STORAGE_ENABLED !== "on") return [];
  return (await documentsRuntime().service.list(accountId)).map(documentView);
}

/** The person's documents (or the empty state), inside the signed-in shell. */
export default async function DocumentsPage({ params }: Readonly<{ params: Promise<{ locale: string }> }>) {
  const locale = asLocale((await params).locale);
  const account = await accountOfPage(locale, `/${locale}/documents`);
  const t = getDictionary(locale);
  const documents = await documentsOf(account.id);
  return (
    <SignedInShell
      locale={locale}
      account={{ email: account.email, isAdmin: account.role === ACCOUNT_ROLE.admin }}
      current={SHELL_PAGE.documents}
      title={t.account.documents.title}
      labels={t.shell}
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-3 p-6">
        {documents.length === 0 ? (
          <EmptyState title={t.account.documents.empty} description={t.account.documents.emptyHint} />
        ) : (
          <AccountDocuments documents={documents} labels={t.account.documents.table} types={t.documents.types} />
        )}
      </div>
    </SignedInShell>
  );
}
