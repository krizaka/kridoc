import { Button } from "@krizaka/ui/button";
import { ErrorPage } from "@krizaka/ui/error-page";
import { Mascot } from "@krizaka/ui/mascots";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { productClosed } from "@/lib/access";
import { asLocale, getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type ClosedProps = Readonly<{ params: Promise<{ locale: string }> }>;

export async function generateMetadata({ params }: ClosedProps): Promise<Metadata> {
  const t = getDictionary(asLocale((await params).locale)).closed;
  return { title: t.title, robots: { index: false, follow: false } };
}

/** What every door shows while nobody may use the product (`APP_ACCESS=closed`): the proxy sends it in place of the page asked for. No form. */
export default async function ClosedPage({ params }: ClosedProps) {
  if (!productClosed()) notFound();
  const locale = asLocale((await params).locale);
  const t = getDictionary(locale).closed;
  return (
    <main id="content">
      <ErrorPage
        code="403"
        mascot={<Mascot bird="falcon" tone="own" mood="empty" size={120} />}
        title={t.title}
        text={t.text}
        actions={
          <Button asChild variant="primary" size="lg">
            <Link href={`/${locale}`}>{t.home}</Link>
          </Button>
        }
        data-testid="product-closed"
      />
    </main>
  );
}
