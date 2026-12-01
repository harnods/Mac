"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banner, DeleteConfirmModal, Text, toast } from "@/pixel";
import { deletePurchaseRequest } from "@/app/actions/purchasing";

/** Confirm before deleting a purchase request (rule/btn-danger-confirm). */
export function PurchaseRequestDeleteDialog({
  id,
  number,
  open,
  onOpenChange,
  redirectAfter,
}: {
  id: string;
  /** The request's display number, for the copy. */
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
      const res = await deletePurchaseRequest(id);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Purchase request deleted");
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
      object="purchase request"
      title={number ? `Delete purchase request ${number}?` : undefined}
      confirmLabel="Delete purchase request"
      description={
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
          {serverError && <Banner variant="danger">{serverError}</Banner>}
          <Text>Deleted purchase request cannot be restored.</Text>
        </div>
      }
    />
  );
}
