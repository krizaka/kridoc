/* The home of www.kridoc.com (krizaka-internal#8650): the promise, one file through the checks, where the documents will be
   kept, the rules and their bounds, one way to write. Kridoc is in development: no way in, no date.
   Words: messages/<locale>.json; the contact page and the legal line: @krizaka/org; the blocks: @krizaka/ui. */
import "@krizaka/ui/beta.css";

import { CtaPanel } from "@krizaka/ui/cta-panel";
import { Page } from "@krizaka/ui/page";
import { PageHero } from "@krizaka/ui/page-hero";
import { SkipLink } from "@krizaka/ui/skip-link";
import type { Metadata } from "next";

import { ContactButton } from "@/components/home/ContactButton";
import { FileChecks } from "@/components/home/FileChecks";
import { HeroWords } from "@/components/home/HeroWords";
import { HomeBar } from "@/components/home/HomeBar";
import { HomeFooter } from "@/components/home/HomeFooter";
import { HomePlaces } from "@/components/home/HomePlaces";
import { HomeRules } from "@/components/home/HomeRules";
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
  const { hero, contact, closing, places, rules } = t.home;
  return (
    // One width for the whole page: the bar, the h1, the lane, the headings and the footer (the frame's own knob).
    // The bar takes its own place above the hero, so the hero only adds the air under it.
    <div className="group/home [--kz-hero-bottom:0.5rem] [--kz-hero-top:clamp(2.5rem,5vw,4rem)] [--kz-page-max:70rem]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd(locale)) }} />
      <SkipLink href={anchorHref("content")}>{t.home.bar.skip}</SkipLink>
      <HomeBar locale={locale} t={t.home} />
      <main id={HOME_ANCHOR.content}>
        <PageHero
          backdrop="none"
          eyebrow={<span className="font-sans text-body-sm text-fg-secondary">{hero.eyebrow}</span>}
          title={
            <span className="text-[clamp(2.125rem,6.4vw,4.875rem)] leading-[1.1] font-extrabold tracking-tight">
              <HeroWords words={hero} />
            </span>
          }
          lead={
            <span className="mt-1.5 mb-3 block max-w-[34em] text-[clamp(1.125rem,2vw,1.3125rem)] leading-normal">
              {hero.lead}
            </span>
          }
          stack
        >
          <ContactButton locale={locale} label={contact} />
        </PageHero>
        <FileChecks t={t} />
        <HomePlaces t={places} />
        <HomeRules t={rules} />
        <Page className="pt-4 pb-14 lg:pb-20">
          <CtaPanel id={HOME_ANCHOR.closing} align="center" title={closing.title}>
            <ContactButton locale={locale} label={contact} />
            <p className="m-0 w-full text-body-sm text-pretty text-fg-secondary">{closedState(t.home)}</p>
          </CtaPanel>
        </Page>
      </main>
      <HomeFooter settings={footerSettings(locale, t)} words={t.footer} />
    </div>
  );
}
