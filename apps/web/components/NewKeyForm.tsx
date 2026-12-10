"use client";

import { isKrizakaApiError, krizakaFetch, useMutation } from "@krizaka/query";
import { createKrizakaForm } from "@krizaka/ui/form";
import { z } from "zod";

import type { AccountKeysLabels } from "./AccountKeys";

const SCOPES = ["put", "get", "delete", "sign"] as const;
const keyForm = createKrizakaForm({
  schema: z.object({
    name: z.string().trim().min(1).max(80),
    days: z
      .string()
      .trim()
      .regex(/^\d{1,4}$/),
    put: z.boolean(),
    get: z.boolean(),
    delete: z.boolean(),
    sign: z.boolean(),
  }),
  defaultValues: { name: "", days: "", put: false, get: false, delete: false, sign: false },
});
const created = z.object({ key: z.string() });

export interface NewKeyFormProps {
  locale: string;
  labels: AccountKeysLabels;
  defaultExpiryDays: number;
  /** The whole key, once, when the server made it. */
  onCreated: (key: string) => void;
  /** The words of a refusal. */
  onFailed: (message: string) => void;
  onStart: () => void;
}

/** The form that creates a key: the server holds every rule and answers the refusal in the visitor's language. */
export function NewKeyForm({
  locale,
  labels,
  defaultExpiryDays,
  onCreated,
  onFailed,
  onStart,
}: Readonly<NewKeyFormProps>) {
  const create = useMutation({
    mutationFn: (json: { name: string; scopes: string[]; expiresInDays: number }) =>
      krizakaFetch("/api/account/keys", { method: "POST", json, schema: created }),
  });
  const form = keyForm.useForm({
    i18n: { locale },
    defaultValues: { name: "", days: String(defaultExpiryDays), put: false, get: false, delete: false, sign: false },
    onSubmit: async (values) => {
      onStart();
      try {
        const answer = await create.mutateAsync({
          name: values.name,
          scopes: SCOPES.filter((scope) => values[scope]),
          expiresInDays: Number(values.days),
        });
        onCreated(answer.key);
      } catch (error) {
        onFailed((isKrizakaApiError(error) ? error.detail : undefined) ?? labels.failed);
      }
    },
  });
  return (
    <form.Form aria-label={labels.form.title} className="flex max-w-xl flex-col gap-4">
      <h2 className="text-lg font-semibold text-fg">{labels.form.title}</h2>
      <form.TextField name="name" label={labels.form.name} hint={labels.form.nameHint} />
      <form.TextField name="days" label={labels.form.expires} inputMode="numeric" />
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-fg">{labels.form.scopes}</legend>
        {SCOPES.map((scope) => (
          <form.Checkbox key={scope} name={scope} label={labels.scopes[scope] ?? scope} />
        ))}
      </fieldset>
      <form.Submit size="lg">{labels.form.create}</form.Submit>
    </form.Form>
  );
}
