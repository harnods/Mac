"use client";

import { useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, RowActions, TableCell, TableRow, Text } from "@/pixel";
import { formatNo, formatDate, formatRp, updaterName } from "@/lib/format";
import { formatNum } from "@/lib/units";
import { SalesEntryDeleteDialog } from "./sales-entry-delete-dialog";
import type { Updater } from "@/lib/supabase/types";

type Props = {
  id: string;
  /** The short running number shown as #10090. */
  number: number;
  entryDate: string;
  itemCount: number;
  netSales: number;
  qtySold: number;
  creator: Updater | null;
  createdAt: string;
  canDelete: boolean;
  showDate?: boolean;
  showProducts?: boolean;
  showNetSales?: boolean;
  showQtySold?: boolean;
  showRecordedBy?: boolean;
};

const stop = (e: MouseEvent) => e.stopPropagation();

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** The day of a date-only string (2026-12-05 → Saturday), read as a calendar date. */
const weekday = (iso: string) => WEEKDAYS[new Date(`${iso.slice(0, 10)}T00:00:00Z`).getUTCDay()];

export function SalesEntryRow({
  number,
  id,
  entryDate,
  itemCount,
  netSales,
  qtySold,
  creator,
  createdAt,
  canDelete,
  showDate = true,
  showProducts = true,
  showNetSales = true,
  showQtySold = true,
  showRecordedBy = true,
}: Props) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const href = `/sales/${id}`;
  const numberText = formatNo(number);

  return (
    <>
      {/* The whole row opens the entry; the link and the menu stop the click. */}
      <TableRow interactive onClick={() => router.push(href)}>
        <TableCell className="pxl-datatable__td--nowrap">
          <Button variant="textLink" href={href} onClick={stop}>
            {numberText}
          </Button>
        </TableCell>
        {showDate && (
          <TableCell className="pxl-datatable__td--nowrap">
            {formatDate(entryDate)}
            <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
              {weekday(entryDate)}
            </Text>
          </TableCell>
        )}
        {showProducts && <TableCell align="right">{formatNum(itemCount)}</TableCell>}
        {showQtySold && <TableCell align="right">{formatNum(qtySold)}</TableCell>}
        {showNetSales && (
          <TableCell align="right" className="pxl-datatable__td--nowrap">
            {formatRp(Number(netSales))}
          </TableCell>
        )}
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
            label={`Actions for ${numberText}`}
            groups={[
              [{ label: "View details", href }],
              [{ label: "Delete", onClick: () => setDeleteOpen(true), hidden: !canDelete }],
            ]}
          />
        </TableCell>
      </TableRow>

      {canDelete && (
        <SalesEntryDeleteDialog id={id} number={numberText} open={deleteOpen} onOpenChange={setDeleteOpen} />
      )}
    </>
  );
}
