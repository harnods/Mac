import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Button, EmptyState, Page, UrlPagination, parsePageSize, parseSort } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { PurchasesFilter } from "@/components/purchasing/purchases-filter";
import { PurchasesTable } from "@/components/purchasing/purchases-table";
import type { Updater } from "@/lib/supabase/types";
import type { PurchaseOrderStatus } from "@/lib/purchase-requests";

export const dynamic = "force-dynamic";

type PurchaseRecord = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  note: string | null;
  transaction_date: string;
  created_at: string;
  updated_by: string | null;
  updater: Updater | null;
  status: PurchaseOrderStatus;
  supplier: { name: string } | null;
  purchase_purchase_requests: { purchase_request_id: string; request: { number: number } | null }[];
  purchase_items: { id: string }[];
};

const LIST_PATH = "/purchasing/purchases";
const NEW_PATH = "/purchasing/purchases/new";

export default async function PurchasesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string; size?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const { q = "", page: rawPageStr, size: rawSizeStr } = sp;
  const status = ["ordered", "received", "cancelled"].includes(sp.status ?? "") ? sp.status! : null;
  const sort = parseSort(sp, ["number", "transaction_date", "created_at", "note", "status", "updated_at"] as const, { key: "updated_at", dir: "desc" });
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const profile = await getCurrentProfile();
  const isAdmin = can(profile, P.PURCHASING_PURCHASE);
  const supabase = await createClient();
  const isFiltered = !!q.trim() || !!status;

  let query = supabase
    .from("purchases")
    .select("id, number, status, note, transaction_date, created_at, updated_by, updater:profiles!updated_by(full_name,email), supplier:suppliers(name), purchase_purchase_requests(purchase_request_id, request:purchase_requests(number)), purchase_items(id)", { count: "exact" })
    .order(sort.key, { ascending: sort.ascending, nullsFirst: false })
    .order("id")
    .range(from, to);

  if (q.trim()) query = query.ilike("note", `%${q.trim()}%`);
  if (status) query = query.eq("status", status);

  const { data, count } = await query;
  const list = (data ?? []) as unknown as PurchaseRecord[];

  return (
    <Page
      title="Purchase orders"
      actions={
        isAdmin ? (
          <Button href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
            New purchase order
          </Button>
        ) : undefined
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {list.length === 0 && !isFiltered ? (
          <EmptyState
            title="No purchase orders"
            description="Purchase orders made from approved purchase requests, or added here, will appear here."
            action={
              isAdmin ? (
                <Button variant="secondary" href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
                  New purchase order
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <PurchasesFilter />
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
                <PurchasesTable list={list} />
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
