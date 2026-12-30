"use client";

import { isKrizakaApiError, krizakaFetch, useMutation } from "@krizaka/query";
import { Alert } from "@krizaka/ui/alert";
import { createKrizakaForm } from "@krizaka/ui/form";
import { useState } from "react";
import { z } from "zod";

const passwordForm = createKrizakaForm({
  schema: z.object({ current: z.string().min(1), next: z.string().min(1) }),
  defaultValues: { current: "", next: "" },
});

export interface PasswordChangeLabels {
  formTitle: string;
  current: string;
  next: string;
  nextHint: string;
  submit: string;
  done: string;
  failed: string;
}

/** The current and the new password; the server judges both and answers in the visitor's language. */
export function PasswordChangeForm({ labels, locale }: Readonly<{ labels: PasswordChangeLabels; locale: string }>) {
  const [status, setStatus] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const request = useMutation({
    mutationFn: (json: { current: string; next: string }) =>
      krizakaFetch("/api/account/password", { method: "PUT", json }),
  });
  const form = passwordForm.useForm({
    i18n: { locale },
    onSubmit: async (values) => {
      setStatus(null);
      try {
        await request.mutateAsync(values);
        form.reset();
        setStatus({ tone: "success", text: labels.done });
      } catch (error) {
        setStatus({ tone: "danger", text: (isKrizakaApiError(error) ? error.detail : undefined) ?? labels.failed });
      }
    },
  });
  return (
    <form.Form aria-label={labels.formTitle} className="flex max-w-xl flex-col gap-4">
      <form.TextField name="current" label={labels.current} type="password" autoComplete="current-password" />
      <form.TextField
        name="next"
        label={labels.next}
        hint={labels.nextHint}
        type="password"
        autoComplete="new-password"
      />
      {status ? <Alert tone={status.tone}>{status.text}</Alert> : null}
      <form.Submit size="lg">{labels.submit}</form.Submit>
    </form.Form>
  );
}
