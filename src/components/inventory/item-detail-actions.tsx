"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Popover,
  PopoverDivider,
  PopoverListItem,
  toast,
} from "@/pixel";
import { ChevronDown } from "@/pixel/icons";
import { ItemDeleteDialog } from "@/components/inventory/item-delete-dialog";
import { setProductStatus } from "@/app/actions/inventory";
import type { ItemTypeSlug } from "@/lib/item-types";

/**
 * The master-data detail page's one title-bar control (erp-app
 * details-page-format.md § C): a primary "Actions" menu — Edit, the product's
 * Publish / Set as draft when it has a status, then Delete (confirm first).
 * Edit and Publish / Set as draft need `canEdit`; Delete needs `canDelete`.
 */
export function ItemDetailActions({
  itemTypeSlug,
  itemId,
  name,
  backUrl,
  productStatus,
  canEdit = true,
  canDelete = true,
}: {
  itemTypeSlug: ItemTypeSlug | "prep-items";
  itemId: string;
  name: string;
  backUrl: string;
  /** Products only: adds Publish / Set as draft. */
  productStatus?: "active" | "draft";
  /** Shows Edit (and Publish / Set as draft). */
  canEdit?: boolean;
  /** Shows Delete. */
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [, start] = useTransition();

  function toggleStatus() {
    setOpen(false);
    const next = productStatus === "draft" ? "active" : "draft";
    start(async () => {
      const res = await setProductStatus(itemId, next);
      if (!res.ok) {
        // A failed status change has no field to sit under: a system failure,
        // which rule/toast-success-only allows as an error toast.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(next === "active" ? "Product published" : "Product set as draft");
      router.refresh();
    });
  }

  return (
    <>
      <Popover
        isOpen={open}
        onClose={() => setOpen(false)}
        placement="bottom-end"
        trigger={
          <Button
            rightIcon={<ChevronDown size={16} aria-hidden="true" />}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            Actions
          </Button>
        }
      >
        {canEdit && (
          <PopoverListItem
            onClick={() => {
              setOpen(false);
              router.push(`/inventory/${itemTypeSlug}/${itemId}/edit`);
            }}
          >
            Edit
          </PopoverListItem>
        )}
        {canEdit && productStatus && (
          <PopoverListItem onClick={toggleStatus}>
            {productStatus === "draft" ? "Publish" : "Set as draft"}
          </PopoverListItem>
        )}
        {canDelete && (
          <>
            {canEdit && <PopoverDivider />}
            <PopoverListItem
              onClick={() => {
                setOpen(false);
                setDeleteOpen(true);
              }}
            >
              Delete
            </PopoverListItem>
          </>
        )}
      </Popover>

      {canDelete && (
        <ItemDeleteDialog id={itemId} name={name} open={deleteOpen} onOpenChange={setDeleteOpen} redirectAfter={backUrl} />
      )}
    </>
  );
}
