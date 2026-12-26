import { ListShift } from "@krizaka/ui/beta/list-shift";
import type { ComponentProps } from "react";

import { DocumentsTable } from "./DocumentsTable";

/**
 * The signed-in person's documents: when the order changes, each row slides to its new place. The slide is here, not in the
 * table: the public home shows the same table, and nothing moves there.
 */
export function AccountDocuments(props: Readonly<ComponentProps<typeof DocumentsTable>>) {
  return (
    <ListShift>
      <DocumentsTable {...props} />
    </ListShift>
  );
}
