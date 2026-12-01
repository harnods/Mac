"use client";

import { useState } from "react";
import { ActionsMenu } from "@/pixel";
import { RecipeDeleteDialog } from "@/components/recipes/recipe-delete-dialog";

/** The recipe detail page's one title-bar control: Actions ▾ — Edit, then Delete (confirm first). */
export function RecipeDetailActions({ id, name }: { id: string; name: string }) {
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <ActionsMenu
        groups={[
          [{ label: "Edit", href: `/recipes/${id}/edit` }],
          [{ label: "Delete", onClick: () => setDeleteOpen(true) }],
        ]}
      />
      <RecipeDeleteDialog id={id} name={name} open={deleteOpen} onOpenChange={setDeleteOpen} redirectAfter="/recipes" />
    </>
  );
}
