"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Pagination } from "@/components/pixel";
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from "@/components/ui/pagination-bar";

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
