import { DescriptionList } from "@krizaka/ui/description-list";
import { Section } from "@krizaka/ui/page";

import { HOME_ANCHOR } from "@/lib/home/anchors";
import { documentTypes, fileSizeBounds, retentionBounds } from "@/lib/home/storage-bounds";
import { format, type Messages } from "@/lib/i18n";

const RULES_ID = "regles";

/** What a business can answer its own clients, beside the rules and the bounds that the storage settings hold. */
export function Answers({ t }: Readonly<{ t: Messages["home"]["answers"] }>) {
  const retention = retentionBounds();
  const size = fileSizeBounds();
  const { rules } = t;
  const names: Readonly<Record<string, string>> = rules.types.names;
  return (
    <Section id={HOME_ANCHOR.answers} title={t.title} lead={t.lead}>
      <div className="grid items-start gap-x-[clamp(2.5rem,6vw,5rem)] gap-y-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <DescriptionList
          layout="rows"
          className="[--kz-dl-term:13rem] *:gap-x-8 *:py-5"
          items={Object.entries(t.items).map(([id, { question, answer }]) => ({
            id,
            term: <span className="font-display text-title-md text-fg-title">{question}</span>,
            details: format(answer, { defaultDays: retention.default }),
          }))}
        />
        <div className="grid gap-4">
          <h3 id={RULES_ID} className="font-display text-title-md text-fg-title">
            {t.rulesTitle}
          </h3>
          <DescriptionList
            layout="inline"
            aria-labelledby={RULES_ID}
            items={[
              { term: rules.retention.term, details: format(rules.retention.details, { ...retention }) },
              { term: rules.size.term, details: format(rules.size.details, { ...size }) },
              {
                term: rules.types.term,
                details: documentTypes()
                  .map((type) => names[type] ?? type)
                  .join(", "),
              },
            ]}
          />
          <p className="text-body-sm text-pretty text-fg-secondary">{t.rulesNote}</p>
        </div>
      </div>
    </Section>
  );
}
