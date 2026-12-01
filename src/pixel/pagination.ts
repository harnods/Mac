/* Page-size rules for server-paginated lists (no "use client": server pages
   call parsePageSize). The pager itself is patterns/UrlPagination. */
export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 25;

/** Parse a raw `size` query param into an allowed page size. */
export function parsePageSize(raw?: string): number {
  const n = Number(raw);
  return (PAGE_SIZE_OPTIONS as readonly number[]).includes(n) ? n : DEFAULT_PAGE_SIZE;
}
