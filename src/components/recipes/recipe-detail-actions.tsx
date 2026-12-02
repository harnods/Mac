"use client";

import { useState } from "react";
import { ActionsMenu } from "@/pixel";
import { RecipeDeleteDialog } from "@/components/recipes/recipe-delete-dialog";

/**
 * The recipe detail page's one title-bar control: Actions ▾ — Edit (needs
 * `canEdit`), then Delete (needs `canDelete`; confirm first).
 */
export function RecipeDetailActions({
  id,
  name,
  canEdit = true,
  canDelete = true,
}: {
  id: string;
  name: string;
  canEdit?: boolean;
  canDelete?: boolean;
}) {
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <ActionsMenu
        groups={[
          [{ label: "Edit", href: `/recipes/${id}/edit`, hidden: !canEdit }],
          [{ label: "Delete", onClick: () => setDeleteOpen(true), hidden: !canDelete }],
        ]}
      />
      {canDelete && (
        <RecipeDeleteDialog id={id} name={name} open={deleteOpen} onOpenChange={setDeleteOpen} redirectAfter="/recipes" />
      )}
    </>
  );
}
