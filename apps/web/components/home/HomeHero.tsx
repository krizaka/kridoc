import { Button } from "@krizaka/ui/button";
import { Page } from "@krizaka/ui/page";

import { DocumentsTable } from "@/components/DocumentsTable";
import { anchorHref } from "@/lib/home/anchors";
import { closedState } from "@/lib/home/closed-state";
import { exampleDocuments } from "@/lib/home/example-documents";
import { retentionBounds } from "@/lib/home/storage-bounds";
import { typeset } from "@/lib/home/typeset";
import { format, type Locale, type Messages } from "@/lib/i18n";

import { AccessState } from "./AccessState";
import { ContactButton } from "./ContactButton";
import { Figure } from "./Figure";
import { RetentionRule } from "./RetentionRule";

const TITLE_ID = "titre";

/** The product's own table and retention setting, on invented documents: the words are the app's, the bounds its settings'. */
function ProductAtHand({ locale, t }: Readonly<{ locale: Locale; t: Messages }>) {
  const { hero, documents: titles } = t.home;
  const { retentionDays, errors } = t.storageAdmin;
  const documents = exampleDocuments(locale, titles);
  const setting = retentionBounds();
  const [newest] = documents;
  return (
    <div className="mt-[clamp(2rem,3.6vw,3rem)] grid items-stretch gap-x-4 gap-y-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <Figure caption={hero.listCaption}>
        <DocumentsTable documents={documents} labels={t.account.documents.table} types={t.documents.types} />
      </Figure>
      {newest ? (
        <Figure caption={hero.ruleCaption}>
          <RetentionRule
            labels={{
              label: retentionDays.label,
              hint: format(retentionDays.hint, { min: setting.min, max: setting.max }),
              refusal: typeset(errors.INVALID_SETTING),
              result: hero.ruleResult,
            }}
            setting={setting}
            document={{ title: newest.title, createdAt: newest.createdAt }}
          />
        </Figure>
      ) : null}
    </div>
  );
}

/** The first screen: what Kridoc promises, for whom, that access is closed, the one way to write, and the way to the files. */
export function HomeHero({ locale, t }: Readonly<{ locale: Locale; t: Messages }>) {
  const { hero, contact } = t.home;
  return (
    <section aria-labelledby={TITLE_ID} className="pt-[clamp(2.5rem,5vw,4rem)]">
      <Page>
        <div className="grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-end lg:gap-[clamp(2.5rem,5vw,5rem)]">
          <h1
            id={TITLE_ID}
            className="font-display text-display-md text-fg-title sm:text-display-lg lg:text-display-xl"
          >
            <span className="block">{hero.kept}</span> <span className="block">{hero.erased}</span>
          </h1>
          <div className="grid max-w-[34rem] gap-4 lg:justify-self-end lg:pb-1.5">
            <p className="text-body-lg text-pretty text-fg-secondary">{hero.lead}</p>
            <AccessState>{closedState(t.home)}</AccessState>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <ContactButton locale={locale} label={contact} />
              <Button asChild variant="ghost" size="lg">
                <a href={anchorHref("file")}>{hero.follow}</a>
              </Button>
            </div>
          </div>
        </div>
        <ProductAtHand locale={locale} t={t} />
      </Page>
    </section>
  );
}
