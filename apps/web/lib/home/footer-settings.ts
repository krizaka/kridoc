import { org } from "@krizaka/org";
import type { FooterSettings } from "@krizaka/ui/site-footer";

import type { Locale, Messages } from "@/lib/i18n";
import { CONTACT_SOURCE, contactUrl, KRIZAKA_URL } from "@/lib/site";

import { anchorHref, HOME_SECTIONS } from "./anchors";

type FooterMessages = Pick<Messages, "home" | "footer">;

/** What the home's footer holds: the page's sections, the publisher, the legal line. Plain strings, never the whole `org` (47 KB). */
export const footerSettings = (locale: Locale, { home, footer }: FooterMessages): FooterSettings => ({
  labelKey: "label",
  columns: [
    {
      id: "page",
      titleKey: "page",
      links: HOME_SECTIONS.map((section) => ({ label: home.bar[section], href: anchorHref(section) })),
    },
    {
      id: "publisher",
      titleKey: "publisher",
      links: [
        { label: home.contact, href: contactUrl(locale, CONTACT_SOURCE.site), external: true },
        { label: footer.krizaka, href: `${KRIZAKA_URL}/${locale}`, external: true },
      ],
    },
  ],
  legal: {
    legalName: org.company.legalName,
    neq: org.company.neq,
    city: org.company.city,
    showVersion: false,
    links: org.footer.legal.map(({ label, url }) => ({ label: label[locale], href: url[locale], external: true })),
  },
});
