"use client";

import { type CSSProperties, type ReactNode } from "react";
import {
  Table,
  TableBody,
  TableHead,
  TableHeaderCell,
  TableRow,
  useLocalPagedRows,
  useProgressiveRows,
  useTableSort,
  type SortValue,
  type TableSortType,
} from "@/pixel";

export type PagedColumn = {
  label: ReactNode;
  /** Sortable as this type; leave out for a column that isn't (a Unit column, an action). */
  sort?: TableSortType;
  align?: "left" | "right" | "center";
  className?: string;
  style?: CSSProperties;
  "aria-label"?: string;
};

export type PagedRow = {
  key: string;
  /** The rendered TableRow. */
  node: ReactNode;
  /** One value per column, in column order, for sorting (null for none). */
  sort: SortValue[];
};

/**
 * A table whose rows are rendered on the server (report pages), sorted and
 * paged in the browser: pass the columns (with their sort type) and the rows
 * with their sort values; the pager sits under the table. Every table sorts
 * and paginates (owner rules). `progressive` (a detail page's embedded tables)
 * loads more rows as you scroll instead of pages.
 */
export function PagedTable({
  columns,
  rows,
  packed,
  footer,
  progressive,
}: {
  columns: PagedColumn[];
  rows: PagedRow[];
  packed?: boolean | "beforeLast";
  /** Progressive pagination: what the rows are called in "Showing 10 of 24 {noun}". */
  progressive?: { noun: string };
  /** A row that stays last whatever the sort (a total), shown on every page. */
  footer?: ReactNode;
}) {
  const sortCols = Object.fromEntries(columns.flatMap((c, i) => (c.sort ? [[String(i), { type: c.sort, value: (r: PagedRow) => r.sort[i] }]] : [])));
  const { rows: sorted, sortHead } = useTableSort(rows, sortCols);
  const paged = useLocalPagedRows(sorted);
  const more = useProgressiveRows(sorted, { noun: progressive?.noun ?? "items" });
  const table = (rowsShown: PagedRow[]) => (
    <Table packed={packed}>
      <TableHead>
        <TableRow>
          {columns.map((c, i) => (
            <TableHeaderCell key={i} align={c.align} className={c.className} style={c.style} aria-label={c["aria-label"]}>
              {c.sort ? sortHead(String(i), c.label) : c.label}
            </TableHeaderCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rowsShown.map((r) => r.node)}
        {footer}
      </TableBody>
    </Table>
  );
  if (progressive) return <>{more.wrap(table(more.visibleRows))}</>;
  return (
    <div>
      {table(paged.pageRows)}
      {paged.pagination}
    </div>
  );
}
