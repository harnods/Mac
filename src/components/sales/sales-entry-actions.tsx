"use client";

import { useState } from "react";
import { ActionsMenu } from "@/pixel";
import { formatId } from "@/lib/format";
import { SalesEntryDeleteDialog } from "./sales-entry-delete-dialog";

/** The sales entry detail page's title-bar Actions menu: Edit, then Delete. */
export function SalesEntryActions({ id, canEdit, canDelete }: { id: string; canEdit: boolean; canDelete: boolean }) {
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
          number={formatId(id)}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          redirectAfter="/sales"
        />
      )}
    </>
  );
}
