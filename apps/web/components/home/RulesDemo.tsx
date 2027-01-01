"use client";

import { format } from "@krizaka/i18n";
import { SettingHistory } from "@krizaka/ui/beta/setting-history";

import { retentionInWords, type RetentionWords } from "@/lib/home/setting-words";
import type { StorageBounds } from "@/lib/home/storage-bounds";

/** The slider's step, in days: both ends of the bounds are on it (home-page.test.tsx), and whole years too. */
export const RETENTION_STEP = 10;
/** The invented line already in the history: the size the made-up account had before the product's default. */
const PAST_MEGABYTES = 10;

export interface RulesDemoProps {
  retention: StorageBounds;
  size: StorageBounds;
  words: RetentionWords & {
    retention: string;
    size: string;
    megabytes: string;
    history: string;
    empty: string;
    to: string;
    types: string;
  };
  /** The accepted types, by name: fixed, beside the two settings. */
  types: readonly string[];
}

/** Two of the storage settings to move, on a made-up account: each change leaves its line. Nothing is sent. */
export function RulesDemo({ retention, size, words, types }: Readonly<RulesDemoProps>) {
  const inMegabytes = (count: number) => format(words.megabytes, { count });
  return (
    <SettingHistory
      look="card"
      aside={
        <div className="grid gap-2">
          <p>{words.types}</p>
          <ul className="flex flex-wrap gap-2">
            {types.map((type) => (
              <li key={type} className="rounded-md border border-border-default px-3 py-1 text-body-sm">
                {type}
              </li>
            ))}
          </ul>
        </div>
      }
      settings={[
        {
          id: "retention",
          name: words.retention,
          min: retention.min,
          max: retention.max,
          step: RETENTION_STEP,
          value: retention.default,
          format: (days) => retentionInWords(days, words),
        },
        { id: "size", name: words.size, min: size.min, max: size.max, value: size.default, format: inMegabytes },
      ]}
      past={[{ id: "size", name: words.size, before: inMegabytes(PAST_MEGABYTES), after: inMegabytes(size.default) }]}
      labels={{ history: words.history, empty: words.empty, to: words.to }}
    />
  );
}
