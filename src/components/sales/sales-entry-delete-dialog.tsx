"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banner, DeleteConfirmModal, Text, toast } from "@/pixel";
import { deleteSalesEntry } from "@/app/actions/sales";

/** Confirm before deleting a sales entry (rule/btn-danger-confirm). */
export function SalesEntryDeleteDialog({
  id,
  number,
  open,
  onOpenChange,
  redirectAfter,
}: {
  id: string;
  /** The entry's display number, for the title. */
  number?: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  redirectAfter?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);

  function close() {
    setServerError(null);
    onOpenChange(false);
  }

  function handleDelete() {
    start(async () => {
      const res = await deleteSalesEntry(id);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Sales entry deleted, stock restored");
      close();
      if (redirectAfter) router.push(redirectAfter);
      else router.refresh();
    });
  }

  return (
    <DeleteConfirmModal
      isOpen={open}
      onClose={close}
      onConfirm={handleDelete}
      isLoading={pending}
      object="sales entry"
      title={number ? `Delete sales entry ${number}?` : undefined}
      confirmLabel="Delete sales entry"
      description={
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
          {serverError && <Banner variant="danger">{serverError}</Banner>}
          <Text>Deleted sales entry cannot be restored. The stock it consumed is restored.</Text>
        </div>
      }
    />
  );
}
