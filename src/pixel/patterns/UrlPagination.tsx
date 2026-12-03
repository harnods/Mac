"use client";

import { useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Pagination } from "./Pagination";
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, parsePageSize } from "../pagination";

/**
 * The Pixel index-table pager for server-paginated lists: page and rows per
 * page live in the URL (?page=, ?size=), as the old PaginationBar kept them.
 */
export function UrlPagination({ page, total, perPage }: { page: number; total: number; perPage: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const go = (next: { page?: number; size?: number }) => {
    const sp = new URLSearchParams(params.toString());
    if (next.size !== undefined) {
      if (next.size === DEFAULT_PAGE_SIZE) sp.delete("size");
      else sp.set("size", String(next.size));
    }
    const p = next.page ?? 1;
    if (p > 1) sp.set("page", String(p));
    else sp.delete("page");
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <Pagination
      page={page}
      total={total}
      perPage={perPage}
      onPageChange={(p) => go({ page: p, size: perPage })}
      perPageOptions={PAGE_SIZE_OPTIONS}
      onPerPageChange={(s) => go({ page: 1, size: s })}
    />
  );
}

/**
 * Client-side paging for a list that is already loaded (filtered in the
 * browser): returns the rows for the current page and the pager to render
 * under the table. Page and rows per page live in the URL like UrlPagination.
 *
 *   const { pageRows, pagination } = usePagedRows(filtered);
 *   <div>                       ← table + pager share one wrapper:
 *     <Table>…{pageRows.map(…)}…</Table>
 *     {pagination}              ← sits flush under the table, no gap
 *   </div>
 */
export function usePagedRows<T>(rows: T[]): { pageRows: T[]; pagination: ReactNode } {
  const params = useSearchParams();
  const perPage = parsePageSize(params.get("size") ?? undefined);
  const pageCount = Math.max(1, Math.ceil(rows.length / perPage));
  const page = Math.min(Math.max(1, Number(params.get("page")) || 1), pageCount);
  return {
    pageRows: rows.slice((page - 1) * perPage, page * perPage),
    pagination: rows.length > 0 ? <UrlPagination page={page} total={rows.length} perPage={perPage} /> : null,
  };
}

/**
 * Like usePagedRows, but the page lives in the component, not the URL: for
 * tables inside a detail page, tab or panel, where several tables share one
 * URL and must not move each other's page. Resets to page 1 when the rows
 * shrink below the current page.
 */
export function useLocalPagedRows<T>(rows: T[], initialPerPage = DEFAULT_PAGE_SIZE): { pageRows: T[]; pagination: ReactNode } {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(initialPerPage);
  const pageCount = Math.max(1, Math.ceil(rows.length / perPage));
  const current = Math.min(page, pageCount);
  return {
    pageRows: rows.slice((current - 1) * perPage, current * perPage),
    pagination:
      rows.length > 0 ? (
        <Pagination
          page={current}
          total={rows.length}
          perPage={perPage}
          onPageChange={setPage}
          perPageOptions={PAGE_SIZE_OPTIONS}
          onPerPageChange={(s) => {
            setPerPage(s);
            setPage(1);
          }}
        />
      ) : null,
  };
}
