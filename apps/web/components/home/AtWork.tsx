import { Rich } from "@krizaka/i18n/rich";
import { Section } from "@krizaka/ui/page";

import { HOME_ANCHOR } from "@/lib/home/anchors";
import { ENDED_LEASE_ADDED } from "@/lib/home/example-documents";
import { type RecordingLayout, type RecordingName, recordingOf, RECORDINGS } from "@/lib/home/recordings";
import { format, type Locale, type Messages } from "@/lib/i18n";

import { Day } from "./Day";
import { Recording } from "./Recording";

/** Every take of a recording in a language: the reader's width and theme choose one, in the browser. */
function takesOf(name: RecordingName, locale: Locale) {
  const inThemes = (layout: RecordingLayout) => ({
    light: recordingOf({ name, layout, theme: "light", locale }),
    dark: recordingOf({ name, layout, theme: "dark", locale }),
  });
  return { wide: inThemes("wide"), phone: inThemes("phone") };
}

/** The real app at work, on a demonstration copy: two recordings, each beside what it shows, above what it is not. */
export function AtWork({ locale, t: { app: t, documents } }: Readonly<{ locale: Locale; t: Messages["home"] }>) {
  return (
    <Section id={HOME_ANCHOR.app} title={t.title} lead={t.lead}>
      <div className="grid gap-y-[clamp(3rem,6vw,4.5rem)]">
        {RECORDINGS.map((name) => {
          const { title, body, alt, note } = t.takes[name];
          const heading = `${HOME_ANCHOR.app}-${name}`;
          return (
            <div
              key={name}
              className="grid items-start gap-x-[clamp(2rem,5vw,4.5rem)] gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]"
            >
              <div className="grid max-w-[34rem] gap-3">
                <h3 id={heading} className="font-display text-title-lg text-fg-title">
                  {title}
                </h3>
                <p className="text-body-md text-pretty text-fg">
                  <Rich text={body} slots={{ date: <Day>{ENDED_LEASE_ADDED}</Day> }} />
                </p>
              </div>
              <div className="grid min-w-0 gap-3">
                <Recording
                  files={takesOf(name, locale)}
                  alt={format(alt, { ...documents, date: ENDED_LEASE_ADDED })}
                  heading={heading}
                  labels={t.control}
                />
                <div className="grid gap-1">
                  <p className="text-body-sm font-semibold text-fg">{t.platform}</p>
                  <p className="max-w-[58ch] text-body-sm text-pretty text-fg-secondary">{note}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Section>
  );
}
