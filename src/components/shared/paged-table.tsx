"use client";

import { type ReactNode } from "react";
import { Table, TableBody, useLocalPagedRows } from "@/pixel";

/**
 * A table whose rows are rendered on the server (report pages) and paged in
 * the browser: pass the header and the rows (keyed TableRows); the pager sits
 * under the table. Every table paginates (owner rule).
 */
export function PagedTable({
  head,
  rows,
  packed,
}: {
  head: ReactNode;
  rows: ReactNode[];
  packed?: boolean | "beforeLast";
}) {
  const { pageRows, pagination } = useLocalPagedRows(rows);
  return (
    <div>
      <Table packed={packed}>
        {head}
        <TableBody>{pageRows}</TableBody>
      </Table>
      {pagination}
    </div>
  );
}
