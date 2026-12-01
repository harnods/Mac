import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Button, EmptyState, Page, UrlPagination, parsePageSize } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { SalesFilter } from "@/components/sales/sales-filter";
import { SalesTable } from "@/components/sales/sales-table";
import type { Updater } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

type SalesEntry = {
  id: string;
  entry_date: string;
  notes: string | null;
  created_at: string;
  creator: Updater | null;
  sales_entry_items: { id: string }[];
};

const LIST_PATH = "/sales";
const NEW_PATH = "/sales/new";

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; size?: string }>;
}) {
  const { q = "", page: rawPageStr, size: rawSizeStr } = await searchParams;
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const profile = await getCurrentProfile();
  const isAdmin = can(profile, P.SALES_WRITE);
  const supabase = await createClient();
  const isFiltered = !!q.trim();

  let query = supabase
    .from("sales_entries")
    .select("id, entry_date, notes, created_at, creator:profiles!created_by(full_name,email), sales_entry_items(id)", { count: "exact" })
    .order("entry_date", { ascending: false })
    .range(from, to);

  if (q.trim()) {
    query = query.ilike("notes", `%${q.trim()}%`);
  }

  const { data, count } = await query;
  const list = (data ?? []) as unknown as SalesEntry[];

  return (
    <Page
      title="Sales"
      actions={
        isAdmin ? (
          <Button href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
            New sales entry
          </Button>
        ) : undefined
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {list.length === 0 && !isFiltered ? (
          <EmptyState
            title="No sales entries"
            description="Sales entries will appear here."
            action={
              isAdmin ? (
                <Button variant="secondary" href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
                  New sales entry
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <SalesFilter />
            </Suspense>

            {list.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href={LIST_PATH}>
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <div>
                <SalesTable list={list} canDelete={isAdmin} />
                <Suspense fallback={null}>
                  <UrlPagination page={page} total={count ?? 0} perPage={PAGE_SIZE} />
                </Suspense>
              </div>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
