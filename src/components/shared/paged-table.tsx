"use client";

import { type CSSProperties, type ReactNode } from "react";
import {
  Table,
  TableBody,
  TableHead,
  TableHeaderCell,
  TableRow,
  useLocalPagedRows,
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
 * and paginates (owner rules).
 */
export function PagedTable({
  columns,
  rows,
  packed,
  footer,
}: {
  columns: PagedColumn[];
  rows: PagedRow[];
  packed?: boolean | "beforeLast";
  /** A row that stays last whatever the sort (a total), shown on every page. */
  footer?: ReactNode;
}) {
  const sortCols = Object.fromEntries(
    columns.flatMap((c, i) => (c.sort ? [[String(i), { type: c.sort, value: (r: PagedRow) => r.sort[i] }]] : [])),
  );
  const { rows: sorted, sortHead } = useTableSort(rows, sortCols);
  const { pageRows, pagination } = useLocalPagedRows(sorted);
  return (
    <div>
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
          {pageRows.map((r) => r.node)}
          {footer}
        </TableBody>
      </Table>
      {pagination}
    </div>
  );
}
