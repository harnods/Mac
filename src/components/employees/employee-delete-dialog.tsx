"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { DeleteConfirmModal, toast } from "@/pixel";
import { deleteEmployee } from "@/app/actions/employees";

/** Confirm before deleting one crew (rule/btn-danger-confirm). */
export function EmployeeDeleteDialog({
  id,
  name,
  open,
  onOpenChange,
  redirectAfter,
}: {
  id: string;
  name: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  redirectAfter?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function handleDelete() {
    start(async () => {
      const res = await deleteEmployee(id);
      if (!res.ok) {
        // The delete itself failed — no field to show it next to.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Crew deleted");
      onOpenChange(false);
      if (redirectAfter) router.push(redirectAfter);
      else router.refresh();
    });
  }

  return (
    <DeleteConfirmModal
      isOpen={open}
      onClose={() => onOpenChange(false)}
      onConfirm={handleDelete}
      isLoading={pending}
      object="crew"
      title={`Delete ${name}?`}
      description="This crew will be removed from all lists. The record is kept and can be restored if needed."
      confirmLabel="Delete crew"
    />
  );
}
