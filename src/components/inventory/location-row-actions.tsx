"use client";

import { useState, useTransition } from "react";
import { Banner, DeleteConfirmModal, RowActions, Text, toast } from "@/pixel";
import { NameModal } from "./name-modal";
import { updateLocation, deleteLocation } from "@/app/actions/locations";

/** A location's ⋯ menu: Edit (rename; needs `canEdit`), then Delete (needs `canDelete`; confirm first). */
export function LocationRowActions({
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
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function closeDelete() {
    setDeleteOpen(false);
    setDeleteError(null);
  }

  function handleDelete() {
    start(async () => {
      const res = await deleteLocation(id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      toast.success("Location deleted");
      closeDelete();
    });
  }

  return (
    <>
      <RowActions
        label={`Actions for ${name}`}
        groups={[
          [{ label: "Edit", onClick: () => setEditOpen(true), hidden: !canEdit }],
          [{ label: "Delete", onClick: () => setDeleteOpen(true), hidden: !canDelete }],
        ]}
      />
      <NameModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit location"
        label="Name"
        initialValue={name}
        maxLength={80}
        submitLabel="Save changes"
        onSubmit={async (newName) => {
          const res = await updateLocation(id, { name: newName });
          if (res.ok) toast.success("Location renamed");
          return res;
        }}
      />
      <DeleteConfirmModal
        isOpen={deleteOpen}
        onClose={closeDelete}
        onConfirm={handleDelete}
        isLoading={pending}
        object={name}
        description={
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {deleteError && <Banner variant="danger">{deleteError}</Banner>}
            <Text>Items assigned to this location will keep their other details but lose the location.</Text>
          </div>
        }
      />
    </>
  );
}
