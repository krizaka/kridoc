"use client";

import type { ApiKeyView } from "@krizaka/api-keys";
import { isKrizakaApiError, krizakaFetch, useMutation } from "@krizaka/query";
import { Alert } from "@krizaka/ui/alert";
import { Badge } from "@krizaka/ui/badge";
import { Button } from "@krizaka/ui/button";
import { ConfirmButton } from "@krizaka/ui/confirm-button";
import { DataTable, type DataTableColumn } from "@krizaka/ui/data-table";
import { EmptyState } from "@krizaka/ui/empty-state";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { dayOf } from "@/lib/day";

import { NewKeyForm } from "./NewKeyForm";

export interface AccountKeysLabels {
  empty: string;
  emptyHint: string;
  table: Record<
    "caption" | "name" | "key" | "scopes" | "lastUsed" | "expires" | "status" | "never" | "actions",
    string
  >;
  statuses: Record<ApiKeyView["status"], string>;
  scopes: Record<string, string>;
  form: Record<"title" | "name" | "nameHint" | "expires" | "scopes" | "create", string>;
  created: Record<"title" | "hint" | "done", string>;
  revoke: string;
  revokeConfirm: string;
  failed: string;
}

export interface AccountKeysProps {
  locale: string;
  keys: ApiKeyView[];
  labels: AccountKeysLabels;
  defaultExpiryDays: number;
}

const TONE = { active: "success", expired: "neutral", revoked: "danger", rotated: "neutral" } as const;
const day = (iso: string | null, never: string): string => (iso ? dayOf(iso) : never);

function columnsOf(labels: AccountKeysLabels, revoke: (id: string) => void): DataTableColumn<ApiKeyView>[] {
  const { table } = labels;
  return [
    { id: "name", header: table.name, sortable: true, card: "title", value: (k) => k.name },
    { id: "key", header: table.key, value: (k) => k.hint, cell: (k) => <code>{k.hint}</code> },
    {
      id: "scopes",
      header: table.scopes,
      value: (k) => k.scopes.join(","),
      cell: (k) => k.scopes.map((s) => labels.scopes[s] ?? s).join(", "),
    },
    { id: "lastUsed", header: table.lastUsed, value: (k) => day(k.lastUsedAt, table.never) },
    { id: "expires", header: table.expires, value: (k) => day(k.expiresAt, table.never) },
    {
      id: "status",
      header: table.status,
      value: (k) => k.status,
      cell: (k) => <Badge tone={TONE[k.status]}>{labels.statuses[k.status]}</Badge>,
    },
    {
      id: "actions",
      header: table.actions,
      value: (k) => k.id,
      cell: (k) =>
        k.status === "active" ? (
          <ConfirmButton variant="outline" confirmLabel={labels.revokeConfirm} onConfirm={() => revoke(k.id)}>
            {labels.revoke}
          </ConfirmButton>
        ) : null,
    },
  ];
}

/** The account's keys: the list, the form that creates one, and the new key shown once. */
export function AccountKeys({ locale, keys, labels, defaultExpiryDays }: Readonly<AccountKeysProps>) {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const revoke = useMutation({
    mutationFn: (id: string) => krizakaFetch(`/api/account/keys/${id}`, { method: "DELETE" }),
    onSuccess: () => router.refresh(),
    onError: (error) => setProblem((isKrizakaApiError(error) ? error.detail : undefined) ?? labels.failed),
  });
  const columns = useMemo(() => columnsOf(labels, (id) => revoke.mutate(id)), [labels, revoke]);
  return (
    <div className="flex flex-col gap-8">
      {shown ? (
        <Alert tone="success" title={labels.created.title}>
          <p>{labels.created.hint}</p>
          <code className="mt-2 block break-all rounded-md bg-surface-2 p-3 text-sm">{shown}</code>
          <Button variant="outline" className="mt-3" onClick={() => setShown(null)}>
            {labels.created.done}
          </Button>
        </Alert>
      ) : null}
      {problem ? <Alert tone="danger">{problem}</Alert> : null}
      {keys.length === 0 ? (
        <EmptyState title={labels.empty} description={labels.emptyHint} />
      ) : (
        <DataTable
          caption={labels.table.caption}
          rows={keys}
          columns={columns}
          getRowId={(k) => k.id}
          rowLabel={(k) => k.name}
        />
      )}
      <NewKeyForm
        locale={locale}
        labels={labels}
        defaultExpiryDays={defaultExpiryDays}
        onStart={() => {
          setProblem(null);
          setShown(null);
        }}
        onCreated={(key) => {
          setShown(key);
          router.refresh();
        }}
        onFailed={setProblem}
      />
    </div>
  );
}
