import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page, UrlPagination, parsePageSize } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { AdjustmentsFilter } from "@/components/stock/adjustments-filter";
import { AdjustmentsTable } from "@/components/stock/adjustments-table";
import { groupAdjustments, type AdjustmentLine } from "@/lib/stock-adjustments";

export const dynamic = "force-dynamic";

const LIST_PATH = "/stock/adjustments";
const NEW_PATH = "/stock/adjustments/new";

export default async function StockAdjustmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; direction?: string; page?: string; size?: string }>;
}) {
  const { q = "", direction, page: rawPageStr, size: rawSizeStr } = await searchParams;
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "stock_adjustments");
  if (!perms.open) {
    return (
      <Page title="Stock adjustments">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const isAdmin = perms.create;
  const newButton = isAdmin ? (
    <Button href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
      New stock adjustment
    </Button>
  ) : undefined;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Stock adjustments" actions={newButton}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  let query = supabase
    .from("stock_adjustments")
    .select("id, batch_id, number, direction, qty, unit, reason, note, adjustment_date, created_at, item:items(name), creator:profiles!created_by(full_name, email)")
    .order("created_at", { ascending: false });

  if (direction === "in" || direction === "out") {
    query = query.eq("direction", direction);
  }

  const { data } = await query;
  // One row per adjustment: the item rows saved together.
  const list = groupAdjustments((data ?? []) as unknown as AdjustmentLine[]);

  const needle = q.trim().toLowerCase();
  const filtered = needle
    ? list.filter((a) => `${a.itemNames.join(" ")} ${a.reason ?? ""} ${a.note ?? ""}`.toLowerCase().includes(needle))
    : list;

  const from = (page - 1) * PAGE_SIZE;
  const paged = filtered.slice(from, from + PAGE_SIZE);
  const isFiltered = !!q.trim() || !!direction;

  return (
    <Page
      title="Stock adjustments"
      actions={newButton}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {list.length === 0 && !isFiltered ? (
          <EmptyState
            title="No stock adjustments"
            description="Stock adjustments will appear here."
            action={
              isAdmin ? (
                <Button variant="secondary" href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
                  New stock adjustment
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <AdjustmentsFilter />
            </Suspense>
            {filtered.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search or direction."
                action={
                  <Button variant="secondary" href={LIST_PATH}>
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <div>
                <AdjustmentsTable list={paged} />
                <Suspense fallback={null}>
                  <UrlPagination page={page} total={filtered.length} perPage={PAGE_SIZE} />
                </Suspense>
              </div>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
