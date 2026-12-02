"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ActionsMenu, toast } from "@/pixel";
import { EmployeeDeleteDialog } from "@/components/employees/employee-delete-dialog";
import { EmployeeResignDialog } from "@/components/employees/employee-resign-dialog";
import { EmployeeInactivateDialog } from "@/components/employees/employee-inactivate-dialog";
import { setEmployeeActive } from "@/app/actions/employees";

/**
 * The crew detail page's title-bar "Actions" menu (details-page-format.md § C):
 * Edit, the status changes, then Delete last (confirm first).
 */
export function EmployeeDetailActions({
  id,
  name,
  canEdit,
  canDelete,
  active = true,
  terminationDate,
  lastDay,
}: {
  id: string;
  name: string;
  canEdit: boolean;
  canDelete: boolean;
  active?: boolean;
  terminationDate?: string | null;
  lastDay?: string | null;
}) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [resignOpen, setResignOpen] = useState(false);
  const [inactivateOpen, setInactivateOpen] = useState(false);
  const [pending, start] = useTransition();

  function handleActiveToggle() {
    if (active) {
      // Deactivating: capture the effective date.
      setInactivateOpen(true);
      return;
    }
    if (pending) return;
    start(async () => {
      const res = await setEmployeeActive(id, true);
      if (!res.ok) {
        // No field to show it next to: a system failure (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(`${name} marked active`);
      router.refresh();
    });
  }

  return (
    <>
      <ActionsMenu
        groups={[
          [
            { label: "Edit", href: `/hr/crew/${id}/edit`, hidden: !canEdit },
            { label: active ? "Mark as inactive" : "Mark as active", onClick: handleActiveToggle, hidden: !canEdit },
            { label: "Resign", onClick: () => setResignOpen(true), hidden: !canEdit },
          ],
          [{ label: "Delete", onClick: () => setDeleteOpen(true), hidden: !canDelete }],
        ]}
      />

      {canEdit && (
        <>
          <EmployeeResignDialog
            id={id}
            name={name}
            terminationDate={terminationDate}
            lastDay={lastDay}
            open={resignOpen}
            onOpenChange={setResignOpen}
          />
          <EmployeeInactivateDialog id={id} name={name} open={inactivateOpen} onOpenChange={setInactivateOpen} />
        </>
      )}
      {canDelete && (
        <EmployeeDeleteDialog id={id} name={name} open={deleteOpen} onOpenChange={setDeleteOpen} redirectAfter="/hr/crew" />
      )}
    </>
  );
}
