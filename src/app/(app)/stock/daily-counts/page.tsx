import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page, UrlPagination, parsePageSize, parseSort } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { DailyCountsFilter } from "@/components/stock/daily-counts-filter";
import { DailyCountsTable, type DailyCountRecord } from "@/components/stock/daily-counts-table";

export const dynamic = "force-dynamic";

const LIST_PATH = "/stock/daily-counts";
const NEW_PATH = "/stock/daily-counts/new";

export default async function DailyStockCountsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string; size?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const { q = "", status, page: rawPageStr, size: rawSizeStr } = sp;
  const sort = parseSort(sp, ["number", "count_date", "status", "note", "created_at", "started_at", "completed_at"] as const, { key: "count_date", dir: "desc" });
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "daily_stock_counts");
  if (!perms.open) {
    return (
      <Page title="Daily stock count">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const canWrite = perms.create;
  const newButton = canWrite ? (
    <Button href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
      New daily count
    </Button>
  ) : undefined;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Daily stock count" actions={newButton}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  let query = supabase
    .from("daily_stock_counts")
    .select(
      "id, number, count_date, status, note, started_at, completed_at, created_at, creator:profiles!created_by(full_name, email), daily_stock_count_items(id)",
      { count: "exact" },
    )
    .order(sort.key, { ascending: sort.ascending, nullsFirst: false })
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, to);

  if (status === "draft" || status === "counting" || status === "completed") {
    query = query.eq("status", status);
  }
  if (q.trim()) {
    query = query.ilike("note", `%${q.trim()}%`);
  }

  const { data, count } = await query;
  const list = (data ?? []) as unknown as DailyCountRecord[];
  const isFiltered = !!q.trim() || !!status;

  return (
    <Page
      title="Daily stock count"
      actions={newButton}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {list.length === 0 && !isFiltered && page === 1 ? (
          <EmptyState
            title="No daily stock counts"
            description="Daily stock counts will appear here."
            action={
              canWrite ? (
                <Button variant="secondary" href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
                  New daily count
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <DailyCountsFilter />
            </Suspense>
            {list.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search or status."
                action={
                  <Button variant="secondary" href={LIST_PATH}>
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <div>
                <DailyCountsTable list={list} canContinue={perms.create || perms.edit} canDelete={perms.delete} />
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
