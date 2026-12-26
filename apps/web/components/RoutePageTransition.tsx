"use client";

import { PageTransition } from "@krizaka/ui/motion";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The page change of the whole application (@krizaka/ui's PageTransition), keyed by the pathname: only a change of page
 * cross-fades. A refresh of the same page (a key made or revoked, a setting saved) leaves the page still.
 */
export function RoutePageTransition({ children }: Readonly<{ children: ReactNode }>) {
  return <PageTransition routeKey={usePathname()}>{children}</PageTransition>;
}
