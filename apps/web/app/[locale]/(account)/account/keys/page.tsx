import { PageHeader } from "@krizaka/ui/page-header";
import type { Metadata } from "next";
import Link from "next/link";

import { accountKeysOf } from "@/app/account-keys-edge";
import { accountOfPage } from "@/app/account-pages-edge";
import { AccountKeys } from "@/components/AccountKeys";
import { SETTINGS } from "@/lib/env";
import { asLocale, getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function generateMetadata(props: Readonly<{ params: Promise<{ locale: string }> }>): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: getDictionary(asLocale(locale)).accountKeys.meta.title, robots: { index: false } };
}

/** The signed-in account's API keys: listed with their rights and last use, created (shown once) and revoked. Only its own, never another's. */
export default async function AccountKeysPage({ params }: Readonly<{ params: Promise<{ locale: string }> }>) {
  const locale = asLocale((await params).locale);
  const account = await accountOfPage(locale, `/${locale}/account/keys`);
  const t = getDictionary(locale).accountKeys;
  const keys = await accountKeysOf().list(account.id);
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-10">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          <Link href={`/${locale}/account`} className="text-sm font-medium text-fg-accent hover:underline">
            {t.back}
          </Link>
        }
      />
      <AccountKeys locale={locale} keys={keys} labels={t} defaultExpiryDays={SETTINGS.storageKeys.defaultExpiryDays} />
    </main>
  );
}
