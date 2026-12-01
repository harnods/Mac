"use client";

import { useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, RowActions, TableCell, TableRow, Text } from "@/pixel";
import { formatId, formatDate, updaterName } from "@/lib/format";
import { SalesEntryDeleteDialog } from "./sales-entry-delete-dialog";
import type { Updater } from "@/lib/supabase/types";

type Props = {
  id: string;
  entryDate: string;
  itemCount: number;
  notes: string | null;
  creator: Updater | null;
  createdAt: string;
  canDelete: boolean;
  showDate?: boolean;
  showProducts?: boolean;
  showNotes?: boolean;
  showRecordedBy?: boolean;
};

const stop = (e: MouseEvent) => e.stopPropagation();

export function SalesEntryRow({
  id,
  entryDate,
  itemCount,
  notes,
  creator,
  createdAt,
  canDelete,
  showDate = true,
  showProducts = true,
  showNotes = true,
  showRecordedBy = true,
}: Props) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const href = `/sales/${id}`;
  const number = formatId(id);

  return (
    <>
      {/* The whole row opens the entry; the link and the menu stop the click. */}
      <TableRow interactive onClick={() => router.push(href)}>
        <TableCell className="pxl-datatable__td--nowrap">
          <Button variant="textLink" href={href} onClick={stop}>
            {number}
          </Button>
        </TableCell>
        {showDate && <TableCell className="pxl-datatable__td--nowrap">{formatDate(entryDate)}</TableCell>}
        {showProducts && <TableCell align="right">{itemCount}</TableCell>}
        {showNotes && <TableCell>{notes ?? "—"}</TableCell>}
        {showRecordedBy && (
          <TableCell className="pxl-datatable__td--nowrap">
            <Text as="span">{updaterName(creator)}</Text>
            <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
              {formatDate(createdAt)}
            </Text>
          </TableCell>
        )}
        <TableCell align="right" onClick={stop}>
          <RowActions
            label={`Actions for ${number}`}
            groups={[
              [{ label: "View details", href }],
              [{ label: "Delete", onClick: () => setDeleteOpen(true), hidden: !canDelete }],
            ]}
          />
        </TableCell>
      </TableRow>

      {canDelete && (
        <SalesEntryDeleteDialog id={id} number={number} open={deleteOpen} onOpenChange={setDeleteOpen} />
      )}
    </>
  );
}
