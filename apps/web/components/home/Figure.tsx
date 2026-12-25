import type { ReactNode } from "react";

/** A live piece of the product and the line that says where it comes from. @krizaka/ui frames pictures and films only (krizaka-internal#8012). */
export function Figure({ caption, children }: Readonly<{ caption: string; children: ReactNode }>) {
  return (
    <figure className="m-0 grid min-w-0 grid-rows-[1fr_auto] gap-3">
      {children}
      <figcaption className="max-w-[58ch] text-body-sm text-pretty text-fg-secondary">{caption}</figcaption>
    </figure>
  );
}
