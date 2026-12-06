import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page, UrlPagination, parsePageSize, parseSort } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { SalesFilter } from "@/components/sales/sales-filter";
import { SalesTable } from "@/components/sales/sales-table";
import { ImportSalesButton } from "@/components/sales/import-sales-button";
import type { Updater } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

type SalesEntry = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  entry_date: string;
  net_sales: number;
  created_at: string;
  creator: Updater | null;
  sales_entry_items: { id: string; qty: number }[];
};

const LIST_PATH = "/sales";
const NEW_PATH = "/sales/new";

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; size?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const { q = "", page: rawPageStr, size: rawSizeStr } = sp;
  // Sorted on the server, by a column the list can order by (?sort=&dir=).
  const sort = parseSort(sp, ["number", "entry_date", "net_sales"] as const, { key: "entry_date", dir: "desc" });
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "sales");
  if (!perms.open) {
    return (
      <Page title="Sales">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const isAdmin = perms.create;
  const newButton = isAdmin ? (
    <>
      <ImportSalesButton />
      <Button href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
        New sales entry
      </Button>
    </>
  ) : undefined;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Sales" actions={newButton}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();
  const isFiltered = !!q.trim();

  let query = supabase
    .from("sales_entries")
    .select("id, number, entry_date, net_sales, created_at, creator:profiles!created_by(full_name,email), sales_entry_items(id, qty)", { count: "exact" })
    .order(sort.key, { ascending: sort.ascending, nullsFirst: false })
    .order("number", { ascending: false })
    .range(from, to);

  if (q.trim()) {
    query = query.ilike("notes", `%${q.trim()}%`);
  }

  const { data, count } = await query;
  const list = (data ?? []) as unknown as SalesEntry[];

  return (
    <Page
      title="Sales"
      actions={newButton}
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
                <SalesTable list={list} canDelete={perms.delete} />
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
