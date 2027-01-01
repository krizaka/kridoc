import { Section } from "@krizaka/ui/page";

import { HOME_ANCHOR } from "@/lib/home/anchors";
import { documentTypes, fileSizeBounds, retentionBounds } from "@/lib/home/storage-bounds";
import type { Messages } from "@/lib/i18n";

import { HomeTitle } from "./HomeTitle";
import { RulesDemo } from "./RulesDemo";

/** The rules every file obeys: two to move on a made-up account, then the bounds the storage settings hold them to. */
export function HomeRules({ t }: Readonly<{ t: Messages["home"]["rules"] }>) {
  const retention = retentionBounds();
  const size = fileSizeBounds();
  const { title, lead, note, types, names, days, years, megabytes, history, empty, to } = t;
  const typeNames: Readonly<Record<string, string>> = names;
  return (
    <Section id={HOME_ANCHOR.rules} title={<HomeTitle>{title}</HomeTitle>} lead={lead}>
      <div className="grid gap-5">
        <RulesDemo
          retention={retention}
          size={size}
          words={{ days, years, megabytes, history, empty, to, retention: t.retention, size: t.size, types }}
          types={documentTypes().map((type) => typeNames[type] ?? type)}
        />
        <p className="text-body-sm text-pretty text-fg-secondary">{note}</p>
      </div>
    </Section>
  );
}
