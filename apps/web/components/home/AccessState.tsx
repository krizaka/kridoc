import type { ReactNode } from "react";

/** What is open and what is not, as one sentence in the page's own type: @krizaka/ui has no such notice in production (krizaka-internal#8012). */
export function AccessState({ children }: Readonly<{ children: ReactNode }>) {
  return <p className="text-body-md text-pretty text-fg">{children}</p>;
}
