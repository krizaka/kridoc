import { Section } from "@krizaka/ui/page";

import { HOME_ANCHOR } from "@/lib/home/anchors";
import type { Messages } from "@/lib/i18n";

import { HomeTitle } from "./HomeTitle";

/** Where the documents will be kept. One place is planned, and nothing here is chosen. */
export function HomePlaces({ t }: Readonly<{ t: Messages["home"]["places"] }>) {
  return (
    <Section id={HOME_ANCHOR.places} title={<HomeTitle>{t.title}</HomeTitle>} spacing="sm">
      <p className="flex max-w-prose gap-4 text-body text-pretty text-fg-secondary">
        <span aria-hidden="true" className="mt-2 size-3.5 flex-none rounded-full bg-accent" />
        <span>
          <strong className="font-display text-fg">{t.name}</strong> · {t.planned}
          <br />
          {t.detail}
        </span>
      </p>
    </Section>
  );
}
