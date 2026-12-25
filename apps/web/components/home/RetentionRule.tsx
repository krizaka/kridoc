"use client";

import { format } from "@krizaka/i18n";
import { CardBody, CardRoot } from "@krizaka/ui/card";
import { Field, Input } from "@krizaka/ui/field";
import { useId, useState } from "react";

import { dayOf, erasedAfter, retentionOf } from "@/lib/home/retention-date";
import type { RetentionSetting } from "@/lib/home/retention-setting";

export interface RetentionRuleProps {
  /** The app's own words for the setting; `result` holds the places `{title}`, `{added}` and `{erased}`. */
  labels: { label: string; hint: string; refusal: string; result: string };
  setting: RetentionSetting;
  document: { title: string; createdAt: string };
}

/** The retention of the storage settings, to try: it opens on the default and says the day a listed document is erased. Nothing is sent. */
export function RetentionRule({ labels, setting, document }: Readonly<RetentionRuleProps>) {
  const [typed, setTyped] = useState(String(setting.default));
  const id = useId();
  const days = retentionOf(typed, setting);
  const { title, createdAt } = document;
  return (
    <CardRoot className="h-full">
      <CardBody className="grid gap-5">
        <Field.Root>
          <Field.Label htmlFor={id}>{labels.label}</Field.Label>
          <Input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            value={typed}
            invalid={days === null}
            aria-describedby={`${id}-hint ${id}-result`}
            onChange={(event) => setTyped(event.target.value)}
          />
          <Field.Hint id={`${id}-hint`}>{labels.hint}</Field.Hint>
        </Field.Root>
        <p
          id={`${id}-result`}
          aria-live="polite"
          className="min-h-[4.5em] border-t border-border-default pt-4 text-body-md text-pretty text-fg tabular-nums lg:min-h-[3em]"
        >
          {days === null
            ? labels.refusal
            : format(labels.result, { title, added: dayOf(createdAt), erased: erasedAfter(createdAt, days) })}
        </p>
      </CardBody>
    </CardRoot>
  );
}
