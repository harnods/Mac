"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  DeleteConfirmModal,
  RowActions,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TextLink,
  UrlSortHead,
  toast,
} from "@/pixel";
import { deleteStockCount } from "@/app/actions/stock";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { formatDate, formatDateTime, formatNo, updaterName } from "@/lib/format";
import { CountStatusBadge, Muted, SubLine, type CountStatus } from "@/components/stock/stock-ui";
import type { Updater } from "@/lib/supabase/types";

export const COUNT_COLUMNS: ColumnDef[] = [
  { key: "status", label: "Status" },
  { key: "items", label: "# Items" },
  { key: "note", label: "Note" },
  { key: "created", label: "Created" },
  { key: "start", label: "Start time", defaultHidden: true },
  { key: "end", label: "End time", defaultHidden: true },
];

export type CountRecord = {
  number: number;
  id: string;
  count_date: string | null;
  status: CountStatus;
  note: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  creator: Updater | null;
  stock_count_items: { id: string }[];
};

/** A row of either count list (stock counts, daily stock counts). */
export type CountListRow = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  count_date: string | null;
  status: CountStatus;
  note: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  creator: Updater | null;
  itemCount: number;
};

type CountListConfig = {
  /** Column-visibility storage key. */
  tableId: string;
  columns: ColumnDef[];
  /** Detail path prefix, e.g. "/stock/counts". */
  basePath: string;
  dateLabel: string;
  /** The record's name in copy, e.g. "stock count". */
  noun: string;
  remove: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>;
};

function CountRowActions({
  row,
  config,
  canContinue,
  canDelete,
}: {
  row: CountListRow;
  config: CountListConfig;
  canContinue: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);
  // Completed counts already adjusted stock, so they can't be deleted.
  const deletable = canDelete && row.status !== "completed";

  async function onDelete() {
    setPending(true);
    const res = await config.remove(row.id);
    setPending(false);
    if (!res.ok) {
      // A failed delete has no field to show it under: a system failure.
      toast.error(res.error); // pixel-police-allow-toast-error
      return;
    }
    toast.success(`${config.noun.charAt(0).toUpperCase()}${config.noun.slice(1)} deleted`);
    setConfirmOpen(false);
    router.refresh();
  }

  return (
    <>
      <RowActions
        label={`Actions for ${config.noun}`}
        groups={[
          [
            { label: "View details", href: `${config.basePath}/${row.id}?view=1` },
            { label: "Continue", href: `${config.basePath}/${row.id}`, hidden: !canContinue || row.status === "completed" },
          ],
          [{ label: "Delete", onClick: () => setConfirmOpen(true), hidden: !deletable }],
        ]}
      />
      <DeleteConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={onDelete}
        isLoading={pending}
        object={config.noun}
        description={`This count is still ${row.status === "draft" ? "a draft" : "in progress"} and hasn't adjusted stock. Deleted ${config.noun} cannot be restored.`}
      />
    </>
  );
}

/** A count list as a Pixel Table: static rows, a ⋯ menu per row (View details, Continue, Delete). */
export function CountListTable({
  rows,
  config,
  canContinue,
  canDelete,
}: {
  rows: CountListRow[];
  config: CountListConfig;
  /** Continue filling in an unfinished count (Add or Edit). */
  canContinue: boolean;
  canDelete: boolean;
}) {
  const { isVisible: shownByUser } = useColumnVisibility(config.tableId, config.columns);
  // A column shows only when the list defines it (daily counts have no Note) and the user hasn't hidden it.
  const isVisible = (key: string) => config.columns.some((c) => c.key === key) && shownByUser(key);

  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell><UrlSortHead colKey="number" type="number">Number</UrlSortHead></TableHeaderCell>
          <TableHeaderCell><UrlSortHead colKey="count_date" type="date">{config.dateLabel}</UrlSortHead></TableHeaderCell>
          {isVisible("status") && <TableHeaderCell><UrlSortHead colKey="status" type="text">Status</UrlSortHead></TableHeaderCell>}
          {/* A count of item rows: the server can't order by it. */}
          {isVisible("items") && <TableHeaderCell align="right"># Items</TableHeaderCell>}
          {isVisible("note") && <TableHeaderCell><UrlSortHead colKey="note" type="text">Note</UrlSortHead></TableHeaderCell>}
          {isVisible("created") && <TableHeaderCell><UrlSortHead colKey="created_at" type="date">Created</UrlSortHead></TableHeaderCell>}
          {isVisible("start") && <TableHeaderCell><UrlSortHead colKey="started_at" type="date">Start time</UrlSortHead></TableHeaderCell>}
          {isVisible("end") && <TableHeaderCell><UrlSortHead colKey="completed_at" type="date">End time</UrlSortHead></TableHeaderCell>}
          <TableHeaderCell aria-label="Actions" />
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="pxl-datatable__td--nowrap">
              {/* Opens the count: to fill it when unfinished (and allowed), else to view it. */}
              <TextLink
                href={
                  canContinue && row.status !== "completed"
                    ? `${config.basePath}/${row.id}`
                    : `${config.basePath}/${row.id}?view=1`
                }
              >
                {formatNo(row.number)}
              </TextLink>
            </TableCell>
            <TableCell className="pxl-datatable__td--nowrap">
              {row.count_date ? formatDate(row.count_date) : <Muted>Not started</Muted>}
            </TableCell>
            {isVisible("status") && (
              <TableCell>
                <CountStatusBadge status={row.status} />
              </TableCell>
            )}
            {isVisible("items") && <TableCell align="right">{row.itemCount}</TableCell>}
            {isVisible("note") && <TableCell>{row.note ?? "—"}</TableCell>}
            {isVisible("created") && (
              <TableCell>
                <span style={{ display: "block" }}>{updaterName(row.creator)}</span>
                <SubLine>{formatDate(row.created_at)}</SubLine>
              </TableCell>
            )}
            {isVisible("start") && (
              <TableCell className="pxl-datatable__td--nowrap">
                {row.started_at ? formatDateTime(row.started_at) : <Muted>—</Muted>}
              </TableCell>
            )}
            {isVisible("end") && (
              <TableCell className="pxl-datatable__td--nowrap">
                {row.completed_at ? formatDateTime(row.completed_at) : <Muted>—</Muted>}
              </TableCell>
            )}
            <TableCell align="right">
              <CountRowActions row={row} config={config} canContinue={canContinue} canDelete={canDelete} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const STOCK_COUNT_CONFIG: CountListConfig = {
  tableId: "counts",
  columns: COUNT_COLUMNS,
  basePath: "/stock/counts",
  dateLabel: "Date",
  noun: "stock count",
  remove: deleteStockCount,
};

export function CountsTable({
  list,
  canContinue,
  canDelete,
}: {
  list: CountRecord[];
  canContinue: boolean;
  canDelete: boolean;
}) {
  return (
    <CountListTable
      config={STOCK_COUNT_CONFIG}
      canContinue={canContinue}
      canDelete={canDelete}
      rows={list.map(({ stock_count_items, ...c }) => ({ ...c, itemCount: stock_count_items.length }))}
    />
  );
}
