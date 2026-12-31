import { Button } from "@krizaka/ui/button";

import type { Locale } from "@/lib/i18n";
import { CONTACT_SOURCE, contactUrl } from "@/lib/site";

/** The one action of the home: the company's contact page, with Kridoc as the topic. */
export function ContactButton({ locale, label }: Readonly<{ locale: Locale; label: string }>) {
  return (
    <Button asChild variant="primary" size="lg">
      <a href={contactUrl(locale, CONTACT_SOURCE.home)}>{label}</a>
    </Button>
  );
}
