import { DescriptionList } from "@krizaka/ui/description-list";
import { Section } from "@krizaka/ui/page";

import { HOME_ANCHOR } from "@/lib/home/anchors";
import { retentionInWords } from "@/lib/home/setting-words";
import { documentTypes, fileSizeBounds, retentionBounds } from "@/lib/home/storage-bounds";
import { format, type Messages } from "@/lib/i18n";

import { RulesDemo } from "./RulesDemo";

/** The rules every file obeys: two to move on a made-up account, then the bounds the storage settings hold them to. */
export function HomeRules({ t }: Readonly<{ t: Messages["home"]["rules"] }>) {
  const retention = retentionBounds();
  const size = fileSizeBounds();
  const { title, lead, note, range, types, names, days, years, megabytes, history, empty, to } = t;
  const typeNames: Readonly<Record<string, string>> = names;
  const inMegabytes = (count: number) => format(megabytes, { count });
  return (
    <Section id={HOME_ANCHOR.rules} title={title} lead={lead}>
      <div className="grid gap-10">
        <RulesDemo
          retention={retention}
          size={size}
          words={{ days, years, megabytes, history, empty, to, retention: t.retention, size: t.size }}
        />
        <DescriptionList
          layout="inline"
          items={[
            {
              id: "retention",
              term: t.retention,
              details: format(range, {
                min: retentionInWords(retention.min, t),
                max: retentionInWords(retention.max, t),
              }),
            },
            {
              id: "size",
              term: t.size,
              details: format(range, { min: inMegabytes(size.min), max: inMegabytes(size.max) }),
            },
            {
              id: "types",
              term: types,
              details: documentTypes()
                .map((type) => typeNames[type] ?? type)
                .join(", "),
            },
          ]}
        />
        <p className="text-body-sm text-pretty text-fg-secondary">{note}</p>
      </div>
    </Section>
  );
}
