"use client";

import { krizakaFetch, useMutation } from "@krizaka/query";
import { ProductLogo } from "@krizaka/ui";
import { AccountMenu } from "@krizaka/ui/account-menu";
import { AppShell } from "@krizaka/ui/app-shell";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import type { Messages } from "@/lib/i18n";

import { AccountProviders } from "./AccountProviders";

/** The destinations of the signed-in pages: a closed set, the shell marks the current one. */
export const SHELL_PAGE = {
  documents: "documents",
  account: "account",
  keys: "keys",
  users: "users",
  storage: "storage",
} as const;
export type ShellPage = (typeof SHELL_PAGE)[keyof typeof SHELL_PAGE];

export interface ShellAccount {
  email: string;
  isAdmin: boolean;
}

const PATH: Record<ShellPage, string> = {
  documents: "documents",
  account: "account",
  keys: "account/keys",
  users: "admin/users",
  storage: "admin/storage",
};

/** Ends the session on the server (the cookie is cleared there), then goes to the sign-in. */
function useSignOut(locale: string) {
  const router = useRouter();
  const request = useMutation({
    mutationFn: () => krizakaFetch("/api/auth/sign-out", { method: "POST" }),
    onSuccess: () => {
      router.replace(`/${locale}/sign-in`);
      router.refresh();
    },
  });
  return () => request.mutate();
}

function Destination({
  locale,
  page,
  current,
  label,
}: Readonly<{ locale: string; page: ShellPage; current: ShellPage; label: string }>) {
  return (
    <AppShell.Item label={label} current={page === current} asChild>
      <Link href={`/${locale}/${PATH[page]}`} />
    </AppShell.Item>
  );
}

function ShellMenu({
  locale,
  account,
  labels,
}: Readonly<{ locale: string; account: ShellAccount; labels: Messages["shell"] }>) {
  const signOut = useSignOut(locale);
  const links = [
    { id: "account", label: labels.account, href: `/${locale}/account` },
    ...(account.isAdmin ? [{ id: "admin", label: labels.admin, href: `/${locale}/admin/users` }] : []),
  ];
  return (
    <AccountMenu
      label={labels.accountMenu}
      email={account.email}
      showName={false}
      links={links}
      linkAs={Link}
      signOut={{ label: labels.signOut, onSelect: signOut }}
    />
  );
}

/**
 * Every signed-in page, one frame: @krizaka/ui's app shell (sidebar, header, drawer on a phone) with the account menu
 * (identity, settings, « Administration » for an administrator only, sign out). The pages hold no frame of their own.
 */
export function SignedInShell({
  locale,
  account,
  current,
  title,
  labels,
  children,
}: Readonly<{
  locale: string;
  account: ShellAccount;
  current: ShellPage;
  title: string;
  labels: Messages["shell"];
  children: ReactNode;
}>) {
  const destination = (page: ShellPage, label: string) => (
    <Destination locale={locale} page={page} current={current} label={label} />
  );
  return (
    <AccountProviders>
      <AppShell.Root skipLabel={labels.skip}>
        <AppShell.Sidebar
          label={labels.navigation}
          brand={
            <>
              <ProductLogo id="kridoc" size={24} /> {labels.brand}
            </>
          }
          closeLabel={labels.closeMenu}
          collapseLabels={[labels.collapse, labels.expand]}
        >
          {destination(SHELL_PAGE.documents, labels.documents)}
          {destination(SHELL_PAGE.account, labels.account)}
          {destination(SHELL_PAGE.keys, labels.keys)}
          {account.isAdmin ? (
            <>
              <AppShell.Group>{labels.admin}</AppShell.Group>
              {destination(SHELL_PAGE.users, labels.users)}
              {destination(SHELL_PAGE.storage, labels.storage)}
            </>
          ) : null}
        </AppShell.Sidebar>
        <AppShell.Body>
          <AppShell.Header
            title={title}
            menuLabel={labels.openMenu}
            actions={<ShellMenu locale={locale} account={account} labels={labels} />}
          />
          <AppShell.Main>{children}</AppShell.Main>
        </AppShell.Body>
      </AppShell.Root>
    </AccountProviders>
  );
}
