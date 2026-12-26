import { cn } from "@krizaka/ui/cn";
import type { ReactNode } from "react";

import { SentenceRows } from "./SentenceRows";

export interface ExchangeProps {
  labels: { given: string; answer: string; then: string };
  /** What was handed over. */
  given: string;
  /** What came back, in large type. */
  answer: string;
  /** What happens next. */
  steps: readonly string[];
  /** The steps follow one another: they are numbered. */
  ordered: boolean;
}

const ROW = "grid gap-1 sm:grid-cols-[9.5rem_minmax(0,1fr)]";

function Said({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <div className={cn(ROW, "sm:items-baseline")}>
      <dt className="text-body-sm text-fg-secondary">{label}</dt>
      <dd className="m-0">{children}</dd>
    </div>
  );
}

/** What was given, what was answered, then what happens. @krizaka/ui has no such pair (krizaka-internal#8012, #8032). */
export function Exchange({ labels, given, answer, steps, ordered }: Readonly<ExchangeProps>) {
  return (
    <div className="grid gap-7">
      <dl className="m-0 grid gap-6">
        <Said label={labels.given}>
          <span className="text-body-md text-fg tabular-nums">{given}</span>
        </Said>
        <Said label={labels.answer}>
          <p className="max-w-[30ch] font-display text-display-sm text-balance text-fg-title">{answer}</p>
        </Said>
      </dl>
      <div className={ROW}>
        <p className="text-body-sm text-fg-secondary sm:pt-5">{labels.then}</p>
        <SentenceRows items={steps} ordered={ordered} size="md" />
      </div>
    </div>
  );
}
