"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ActionsMenu, Banner, DeleteConfirmModal, Text, toast } from "@/pixel";
import type { OvertimeCriteriaOptions } from "@/lib/overtime";
import { OvertimeCompDrawer, type OvertimePrefill } from "@/components/employees/overtime-comp-drawer";
import { deleteOvertimeCompensation } from "@/app/actions/overtime";

/**
 * The overtime compensation detail page's title-bar "Actions" menu
 * (details-page-format.md § C): Edit opens the drawer; Delete confirms
 * first, then returns to the list.
 */
export function EditOvertimeCompButton({
  prefill,
  options,
  today,
  canEdit,
  canDelete,
}: {
  prefill: OvertimePrefill;
  options: OvertimeCriteriaOptions;
  today: string;
  canEdit: boolean;
  /** False too once a payroll run has used this setting. */
  canDelete: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function handleDelete() {
    start(async () => {
      const res = await deleteOvertimeCompensation(prefill.id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      toast.success("Overtime compensation deleted");
      setDeleteOpen(false);
      router.push("/hr/overtime-settings");
    });
  }

  return (
    <>
      <ActionsMenu
        groups={[
          [{ label: "Edit", hidden: !canEdit, onClick: () => setOpen(true) }],
          [
            {
              label: "Delete",
              hidden: !canDelete,
              onClick: () => {
                setDeleteError(null);
                setDeleteOpen(true);
              },
            },
          ],
        ]}
      />
      <OvertimeCompDrawer open={open} onOpenChange={setOpen} options={options} prefill={prefill} today={today} />
      <DeleteConfirmModal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        isLoading={pending}
        object={prefill.name}
        confirmLabel="Delete overtime"
        description={
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {deleteError && <Banner variant="danger">{deleteError}</Banner>}
            <Text>
              This removes the overtime compensation and its history. Deleted overtime compensation cannot be restored.
            </Text>
          </div>
        }
      />
    </>
  );
}
