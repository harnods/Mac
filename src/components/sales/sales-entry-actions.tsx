"use client";

import { useState } from "react";
import { ActionsMenu } from "@/pixel";
import { formatId } from "@/lib/format";
import { SalesEntryDeleteDialog } from "./sales-entry-delete-dialog";

/** The sales entry detail page's title-bar Actions menu: Edit, then Delete. */
export function SalesEntryActions({ id }: { id: string }) {
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <ActionsMenu
        groups={[
          [{ label: "Edit", href: `/sales/${id}/edit` }],
          [{ label: "Delete", onClick: () => setDeleteOpen(true) }],
        ]}
      />
      <SalesEntryDeleteDialog
        id={id}
        number={formatId(id)}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        redirectAfter="/sales"
      />
    </>
  );
}
