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
 * A product with sales gets Archive instead of Delete; an archived one only
 * Unarchive.
 */
export function ItemDetailActions({
  itemTypeSlug,
  itemId,
  name,
  backUrl,
  productStatus,
  canEdit = true,
  canDelete = true,
  hasSales = false,
}: {
  itemTypeSlug: ItemTypeSlug | "prep-items";
  itemId: string;
  name: string;
  backUrl: string;
  /** Products only: adds Publish / Set as draft (or Unarchive when archived). */
  productStatus?: "active" | "draft" | "archived";
  /** A product with sales can't be deleted: Archive takes Delete's place. */
  hasSales?: boolean;
  /** Shows Edit (and Publish / Set as draft). */
  canEdit?: boolean;
  /** Shows Delete. */
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [, start] = useTransition();

  const archived = productStatus === "archived";
  // Sold products are archived, never deleted (their sales history stays).
  const archiveInstead = !!productStatus && hasSales;

  function changeStatus(next: "active" | "draft" | "archived") {
    setOpen(false);
    start(async () => {
      const res = await setProductStatus(itemId, next);
      if (!res.ok) {
        // A failed status change has no field to sit under: a system failure,
        // which rule/toast-success-only allows as an error toast.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(
        next === "archived"
          ? "Product archived"
          : archived
            ? "Product unarchived"
            : next === "active"
              ? "Product published"
              : "Product set as draft",
      );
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
        {canEdit && !archived && (
          <PopoverListItem
            onClick={() => {
              setOpen(false);
              router.push(`/inventory/${itemTypeSlug}/${itemId}/edit`);
            }}
          >
            Edit
          </PopoverListItem>
        )}
        {canEdit && productStatus && !archived && (
          <PopoverListItem onClick={() => changeStatus(productStatus === "draft" ? "active" : "draft")}>
            {productStatus === "draft" ? "Publish" : "Set as draft"}
          </PopoverListItem>
        )}
        {/* Unarchive brings it back as a draft: publishing it again is a separate step. */}
        {canEdit && archived && <PopoverListItem onClick={() => changeStatus("draft")}>Unarchive</PopoverListItem>}
        {canEdit && archiveInstead && !archived && (
          <>
            <PopoverDivider />
            <PopoverListItem onClick={() => changeStatus("archived")}>Archive</PopoverListItem>
          </>
        )}
        {canDelete && !archiveInstead && (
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

      {canDelete && !archiveInstead && (
        <ItemDeleteDialog id={itemId} name={name} open={deleteOpen} onOpenChange={setDeleteOpen} redirectAfter={backUrl} />
      )}
    </>
  );
}
