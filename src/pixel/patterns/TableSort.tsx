"use client";

import { useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TableSortHeader, TableSortMenu, type TableSortDir, type TableSortType } from "../Table";
import { compareSortValues, type SortValue } from "../sort";

/**
 * Sorting for a table whose rows are already in the browser: every column the
 * caller lists gets the header sort menu (Pixel `TableSortMenu`), and the rows
 * come back in that order. Sort BEFORE paging, so the whole list is sorted:
 *
 *   const { rows: sorted, sortHead } = useTableSort(filtered, {
 *     name: { type: "text", value: (r) => r.name },
 *     qty:  { type: "number", value: (r) => r.qty },
 *   });
 *   const { pageRows, pagination } = usePagedRows(sorted);
 *   <TableHeaderCell>{sortHead("name", "Name")}</TableHeaderCell>
 *
 * Unsorted (the default, or after picking the active direction again) keeps
 * the rows in the order they came in. Empty values always sort last.
 */
export type SortColumn<T> = { type: TableSortType; value: (row: T) => SortValue };

export function useTableSort<T>(
  rows: T[],
  columns: Record<string, SortColumn<T>>,
  initial?: { key: string; dir: TableSortDir },
): { rows: T[]; sortHead: (key: string, label: ReactNode) => ReactNode; sortKey: string; sortDir: TableSortDir } {
  const [sortKey, setSortKey] = useState(initial?.key ?? "");
  const [sortDir, setSortDir] = useState<TableSortDir>(initial?.dir ?? "asc");
  const col = sortKey ? columns[sortKey] : undefined;

  const sorted = useMemo(() => {
    if (!col) return rows;
    // Index as the tie-break keeps equal rows in their original order.
    return rows
      .map((row, i) => ({ row, i, v: col.value(row) }))
      .sort((a, b) => compareSortValues(a.v, b.v, col.type, sortDir) || a.i - b.i)
      .map((x) => x.row);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sortKey, sortDir]);

  const sortHead = (key: string, label: ReactNode) => {
    const c = columns[key];
    if (!c) return label;
    return (
      <TableSortHeader
        sort={
          <TableSortMenu
            colKey={key}
            sortType={c.type}
            sortKey={sortKey}
            sortDir={sortDir}
            onSortChange={(k, d) => {
              setSortKey(k);
              setSortDir(d);
            }}
          />
        }
      >
        {label}
      </TableSortHeader>
    );
  };

  return { rows: sorted, sortHead, sortKey, sortDir };
}

/**
 * The header sort menu for a list paged on the server (UrlPagination): the
 * sort lives in the URL (?sort=name&dir=desc) and the page reads it with
 * `parseSort` to order its query. Changing it goes back to page 1.
 */
export function UrlSortHead({ colKey, type, children }: { colKey: string; type: TableSortType; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const sortKey = params.get("sort") ?? "";
  const sortDir: TableSortDir = params.get("dir") === "desc" ? "desc" : "asc";
  return (
    <TableSortHeader
      sort={
        <TableSortMenu
          colKey={colKey}
          sortType={type}
          sortKey={sortKey}
          sortDir={sortDir}
          onSortChange={(k, d) => {
            const sp = new URLSearchParams(params.toString());
            if (k) {
              sp.set("sort", k);
              sp.set("dir", d);
            } else {
              sp.delete("sort");
              sp.delete("dir");
            }
            sp.delete("page");
            const qs = sp.toString();
            router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
          }}
        />
      }
    >
      {children}
    </TableSortHeader>
  );
}
