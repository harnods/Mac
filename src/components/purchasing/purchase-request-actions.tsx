"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ActionsMenu, toast } from "@/pixel";
import { submitDraftRequest } from "@/app/actions/purchasing";
import { PurchaseRequestDeleteDialog } from "./purchase-request-delete-dialog";

/** Submits a draft request for approval, with its toast. */
export function useSubmitDraft(id: string) {
  const router = useRouter();
  const [, start] = useTransition();
  return () =>
    start(async () => {
      const res = await submitDraftRequest(id);
      if (!res.ok) {
        // A failed workflow step has no field to sit under (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Request submitted");
      router.refresh();
    });
}

/** The request detail page's Actions menu: edit or submit a draft, and delete last. */
export function PurchaseRequestActions({
  id,
  number,
  canEditDraft,
  canDelete,
}: {
  id: string;
  number: string;
  canEditDraft: boolean;
  canDelete: boolean;
}) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const submitDraft = useSubmitDraft(id);
  if (!canEditDraft && !canDelete) return null;
  return (
    <>
      <ActionsMenu
        groups={[
          [
            { label: "Edit draft", href: `/purchasing/requests/${id}/edit`, hidden: !canEditDraft },
            { label: "Submit request", onClick: submitDraft, hidden: !canEditDraft },
          ],
          [{ label: "Delete", onClick: () => setDeleteOpen(true), hidden: !canDelete }],
        ]}
      />
      <PurchaseRequestDeleteDialog
        id={id}
        number={number}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        redirectAfter="/purchasing/requests"
      />
    </>
  );
}
