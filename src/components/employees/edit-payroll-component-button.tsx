"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ActionsMenu, Banner, DeleteConfirmModal, Text, toast } from "@/pixel";
import { PayrollComponentDrawer, type ComponentPrefill } from "@/components/employees/payroll-component-drawer";
import { deleteAllowance } from "@/app/actions/employees";

/**
 * The payroll component detail page's title-bar "Actions" menu
 * (details-page-format.md § C): Edit opens the drawer; Delete (not for a
 * default component) confirms first, then returns to the list.
 */
export function EditPayrollComponentButton({
  prefill,
  today,
  canEdit = true,
  canDelete = false,
}: {
  prefill: ComponentPrefill;
  today: string;
  canEdit?: boolean;
  /** Default components can't be deleted. */
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function handleDelete() {
    start(async () => {
      const res = await deleteAllowance(prefill.id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      toast.success("Payroll component deleted");
      setDeleteOpen(false);
      router.push("/hr/allowances");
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
      <PayrollComponentDrawer open={open} onOpenChange={setOpen} prefill={prefill} today={today} />
      <DeleteConfirmModal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        isLoading={pending}
        object={prefill.name}
        confirmLabel="Delete component"
        description={
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {deleteError && <Banner variant="danger">{deleteError}</Banner>}
            <Text>This removes the component and its history. Deleted components cannot be restored.</Text>
          </div>
        }
      />
    </>
  );
}
