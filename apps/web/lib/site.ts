import { org } from "@krizaka/org";

/** Addresses of the site — structure, not words (the words are in messages/). */
export const SITE_URL = new URL("https://www.kridoc.com").origin;
/** The company site: the way back to the family, and the publisher of every JSON-LD node. */
export const KRIZAKA_URL = "https://www.krizaka.com";
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.1.0";
/** Where a contact link was: the home's own action, or anything else of the site (its footer). A message says which. */
export const CONTACT_SOURCE = { home: "kridoc-home", site: "kridoc-com" } as const;
export type ContactSource = (typeof CONTACT_SOURCE)[keyof typeof CONTACT_SOURCE];

/** The one contact, « Nous contacter »: the contact page of `@krizaka/org` in the page's language, with the product as the topic and the
 *  place it was written from as the source. */
export const contactUrl = (locale: "fr" | "en", source: ContactSource) =>
  `${org.contact.page[locale]}?topic=kridoc&source=${source}`;
