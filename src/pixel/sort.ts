// Shared, server-safe parts of table sorting (the client hook is in
// patterns/TableSort.tsx).
import type { TableSortDir, TableSortType } from "./Table";

export type SortValue = string | number | Date | boolean | null | undefined;

const collator = new Intl.Collator("id-ID", { numeric: true, sensitivity: "base" });

/** Compare two cell values for a column type; empty values sort last either way. */
export function compareSortValues(a: SortValue, b: SortValue, type: TableSortType, dir: TableSortDir): number {
  const emptyA = a == null || a === "";
  const emptyB = b == null || b === "";
  if (emptyA || emptyB) return emptyA === emptyB ? 0 : emptyA ? 1 : -1;
  let c: number;
  if (type === "number") c = Number(a) - Number(b);
  else if (type === "date") c = new Date(a as string).getTime() - new Date(b as string).getTime();
  else c = collator.compare(String(a), String(b));
  return dir === "desc" ? -c : c;
}

/** Sort a list by a column, keeping equal rows in their original order. */
export function sortRows<T>(rows: T[], value: (row: T) => SortValue, type: TableSortType, dir: TableSortDir): T[] {
  return rows
    .map((row, i) => ({ row, i, v: value(row) }))
    .sort((a, b) => compareSortValues(a.v, b.v, type, dir) || a.i - b.i)
    .map((x) => x.row);
}

/**
 * The URL sort of a server-paged list (?sort=&dir=), when it names one of the
 * page's sortable columns; else the page's default order.
 */
export function parseSort<K extends string>(
  sp: { sort?: string; dir?: string },
  keys: readonly K[],
  fallback: { key: K; dir: TableSortDir },
): { key: K; dir: TableSortDir; ascending: boolean } {
  const key = (keys as readonly string[]).includes(sp.sort ?? "") ? (sp.sort as K) : fallback.key;
  const dir: TableSortDir = key === fallback.key && !sp.sort ? fallback.dir : sp.dir === "desc" ? "desc" : "asc";
  return { key, dir, ascending: dir === "asc" };
}
