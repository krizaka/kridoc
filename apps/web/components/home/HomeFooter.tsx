"use client";

import { type FooterSettings, resolveFooterSettings, SiteFooter } from "@krizaka/ui/site-footer";

export interface HomeFooterProps {
  settings: FooterSettings;
  /** The words the settings name by key. */
  words: Readonly<Record<string, string>>;
}

/**
 * The home's footer. A file of the browser because `resolveFooterSettings` lives in one: called from the server page, it throws.
 * The family's words are not passed: this footer draws none of them, and they would be written in the page's data.
 */
export function HomeFooter({ settings, words }: Readonly<HomeFooterProps>) {
  return <SiteFooter current="kridoc" config={resolveFooterSettings(settings, (key) => words[key] ?? key)} />;
}
