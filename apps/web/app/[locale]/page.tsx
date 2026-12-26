/* The home of www.kridoc.com (krizaka-internal#8010, #8086, #8088; the validated mockup is #8028): the promise and the closed state, the app's
   own table and retention rule to try, what is done with a file, the app at work, the answers to give a client, what is missing, one way to write.
   Kridoc is in development: no way in, no date.
   Words: messages/<locale>.json; the contact page and the legal line: @krizaka/org; the blocks: @krizaka/ui. */
import { Section } from "@krizaka/ui/page";
import { SkipLink } from "@krizaka/ui/skip-link";
import type { Metadata } from "next";

import { AccessState } from "@/components/home/AccessState";
import { Answers } from "@/components/home/Answers";
import { AtWork } from "@/components/home/AtWork";
import { ContactButton } from "@/components/home/ContactButton";
import { FileCases } from "@/components/home/FileCases";
import { HomeBar } from "@/components/home/HomeBar";
import { HomeFooter } from "@/components/home/HomeFooter";
import { HomeHero } from "@/components/home/HomeHero";
import { SentenceRows } from "@/components/home/SentenceRows";
import { anchorHref, HOME_ANCHOR } from "@/lib/home/anchors";
import { closedState } from "@/lib/home/closed-state";
import { footerSettings } from "@/lib/home/footer-settings";
import { asLocale, getDictionary } from "@/lib/i18n";
import { pageMetadata, siteJsonLd } from "@/lib/seo";

type HomeProps = Readonly<{ params: Promise<{ locale: string }> }>;

/** The page's own title: the layout names every page without one « Kridoc ». */
export async function generateMetadata({ params }: HomeProps): Promise<Metadata> {
  return pageMetadata(asLocale((await params).locale));
}

export default async function Home({ params }: HomeProps) {
  const locale = asLocale((await params).locale);
  const t = getDictionary(locale);
  return (
    // One width for the whole page: the bar, the h1, the table, the headings and the footer (the frame's own knob).
    <div className="[--kz-page-max:80rem]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd(locale)) }} />
      <SkipLink href={anchorHref("content")}>{t.home.bar.skip}</SkipLink>
      <HomeBar locale={locale} t={t.home} />
      <main id={HOME_ANCHOR.content}>
        <HomeHero locale={locale} t={t} />
        <FileCases t={t} />
        <AtWork locale={locale} t={t.home.app} />
        <Answers t={t.home.answers} />
        <Section id={HOME_ANCHOR.limits} title={t.home.limits.title}>
          <SentenceRows items={Object.values(t.home.limits.items)} />
        </Section>
        <Section id={HOME_ANCHOR.closing} title={t.home.closing.title}>
          <div className="grid justify-items-start gap-5">
            <ContactButton locale={locale} label={t.home.contact} />
            <AccessState>{closedState(t.home)}</AccessState>
          </div>
        </Section>
      </main>
      <HomeFooter settings={footerSettings(locale, t)} words={t.footer} />
    </div>
  );
}
