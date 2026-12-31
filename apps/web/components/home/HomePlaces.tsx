import { type MapPlace, PlaceMap } from "@krizaka/ui/beta/place-map";
import { Section } from "@krizaka/ui/page";

import { HOME_ANCHOR } from "@/lib/home/anchors";
import type { Messages } from "@/lib/i18n";

/** Montréal is planned; the others are only possible. None is a setting of Kridoc: these are the page's words, and nothing here is chosen. */
const CITIES = [
  { id: "montreal", stage: "planned", position: [-73.57, 45.5] },
  { id: "toronto", stage: "later", position: [-79.38, 43.65], nameSide: "left" },
  { id: "calgary", stage: "later", position: [-114.07, 51.05] },
  { id: "paris", stage: "later", position: [2.35, 48.86], nameSide: "left" },
] as const satisfies readonly Pick<MapPlace, "id" | "stage" | "position" | "nameSide">[];

/** Where the documents will be kept: a drawn map beside the list of its places. */
export function HomePlaces({ t }: Readonly<{ t: Messages["home"]["places"] }>) {
  return (
    <Section id={HOME_ANCHOR.places} title={t.title} lead={t.lead}>
      <div className="grid gap-6">
        <PlaceMap places={CITIES.map((city) => ({ ...city, ...t.cities[city.id], status: t[city.stage] }))} />
        <p className="text-body-sm text-pretty text-fg-secondary">{t.note}</p>
      </div>
    </Section>
  );
}
