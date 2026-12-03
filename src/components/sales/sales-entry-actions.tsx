"use client";

import { useState } from "react";
import { ActionsMenu } from "@/pixel";
import { formatNo } from "@/lib/format";
import { SalesEntryDeleteDialog } from "./sales-entry-delete-dialog";

/** The sales entry detail page's title-bar Actions menu: Edit, then Delete. */
export function SalesEntryActions({ id, number, canEdit, canDelete }: { id: string; number: number; canEdit: boolean; canDelete: boolean }) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  if (!canEdit && !canDelete) return null;

  return (
    <>
      <ActionsMenu
        groups={[
          [{ label: "Edit", href: `/sales/${id}/edit`, hidden: !canEdit }],
          [{ label: "Delete", onClick: () => setDeleteOpen(true), hidden: !canDelete }],
        ]}
      />
      {canDelete && (
        <SalesEntryDeleteDialog
          id={id}
          number={formatNo(number)}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          redirectAfter="/sales"
        />
      )}
    </>
  );
}
