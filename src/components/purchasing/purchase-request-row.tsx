"use client";

import { useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, RowActions, TableCell, TableRow, badgeColor } from "@/pixel";
import { formatDate, formatNo } from "@/lib/format";
import { PurchaseRequestDeleteDialog } from "./purchase-request-delete-dialog";
import { requestStatusDisplay, type RequestRowItem } from "@/lib/purchase-requests";
import { useSubmitDraft } from "./purchase-request-actions";
import type { PurchaseRequestStatus, Updater } from "@/lib/supabase/types";

export type { RequestRowItem };

type Props = {
  id: string;
  number: number;
  status: PurchaseRequestStatus;
  items: RequestRowItem[];
  note: string | null;
  creator: Updater | null;
  createdAt: string;
  isAdmin: boolean;
  isOwn: boolean;
  showStatus?: boolean;
  showRequestor?: boolean;
  showRequestDate?: boolean;
  showItems?: boolean;
  showNote?: boolean;
};

const stop = (e: MouseEvent) => e.stopPropagation();

/** One purchase request in the list: the whole row opens its detail page. */
export function PurchaseRequestRow({
  id, number, status, items, note, creator, createdAt, isAdmin, isOwn,
  showStatus = true, showRequestor = true, showRequestDate = true, showItems = true, showNote = true,
}: Props) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const submitDraft = useSubmitDraft(id);
  const href = `/purchasing/requests/${id}`;
  const canDelete = isAdmin || (isOwn && (status === "pending" || status === "draft"));
  const canEditDraft = status === "draft" && (isOwn || isAdmin);
  const display = requestStatusDisplay(status, items);
  const numberText = formatNo(number);

  return (
    <>
      <TableRow interactive onClick={() => router.push(href)}>
        <TableCell className="pxl-datatable__td--nowrap">
          <Button variant="textLink" href={href} onClick={stop}>
            {numberText}
          </Button>
        </TableCell>
        {showItems && <TableCell align="right">{items.length}</TableCell>}
        {showRequestDate && <TableCell className="pxl-datatable__td--nowrap">{formatDate(createdAt)}</TableCell>}
        {showRequestor && <TableCell>{creator?.full_name ?? creator?.email ?? "—"}</TableCell>}
        {showNote && <TableCell>{note ?? "—"}</TableCell>}
        {showStatus && (
          <TableCell>
            <Badge color={badgeColor(display.key)}>{display.label}</Badge>
          </TableCell>
        )}
        <TableCell align="right" onClick={stop}>
          <RowActions
            label={`Actions for ${numberText}`}
            groups={[
              [{ label: "View details", href }],
              [
                { label: "Edit draft", href: `${href}/edit`, hidden: !canEditDraft },
                { label: "Submit request", onClick: submitDraft, hidden: !canEditDraft },
              ],
              [{ label: "Delete", onClick: () => setDeleteOpen(true), hidden: !canDelete }],
            ]}
          />
        </TableCell>
      </TableRow>
      <PurchaseRequestDeleteDialog id={id} number={numberText} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </>
  );
}
