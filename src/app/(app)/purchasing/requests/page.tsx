import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Button, EmptyState, Page, UrlPagination, parsePageSize, parseSort } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { PurchaseRequestsTable } from "@/components/purchasing/purchase-requests-table";
import { PurchaseRequestsFilter } from "@/components/purchasing/purchase-requests-filter";
import type { PurchaseRequestStatus, Updater } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

type RequestRow = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  status: PurchaseRequestStatus;
  note: string | null;
  created_by: string | null;
  created_at: string;
  creator: Updater | null;
  purchase_request_items: {
    id: string;
    qty: number;
    unit: string;
    status: "pending" | "approved" | "rejected";
    supplier_id: string | null;
    available_snapshot: number | null;
    available_unit: string | null;
    item: { name: string; unit: string } | null;
  }[];
};

const LIST_PATH = "/purchasing/requests";
const NEW_PATH = "/purchasing/requests/new";

export default async function PurchaseRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string; size?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const { q = "", status, page: rawPageStr, size: rawSizeStr } = sp;
  const sort = parseSort(sp, ["number", "status", "created_at", "note", "updated_at"] as const, { key: "updated_at", dir: "desc" });
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const profile = await getCurrentProfile();
  const supabase = await createClient();

  const validStatus = status && ["draft", "pending", "approved", "rejected"].includes(status) ? status : null;
  const isFiltered = !!q.trim() || !!validStatus;

  let query = supabase
    .from("purchase_requests")
    .select("id, number, status, note, created_by, created_at, creator:profiles!created_by(full_name,email), purchase_request_items(id, qty, unit, status, supplier_id, available_snapshot, available_unit, item:items(name, unit))", { count: "exact" })
    .order(sort.key, { ascending: sort.ascending, nullsFirst: false })
    .order("id")
    .range(from, to);

  if (q.trim()) query = query.ilike("note", `%${q.trim()}%`);
  if (validStatus) query = query.eq("status", validStatus);

  const [{ data, count }, { data: suppliersData }] = await Promise.all([
    query,
    supabase.from("suppliers").select("id, name").order("name"),
  ]);
  const list = (data ?? []) as unknown as RequestRow[];
  const suppliers = (suppliersData ?? []) as { id: string; name: string }[];
  const isAdmin = can(profile, P.PURCHASING_APPROVE);

  return (
    <Page
      title="Purchase requests"
      actions={
        <Button href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
          New purchase request
        </Button>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {list.length === 0 && !isFiltered ? (
          <EmptyState
            title="No purchase requests"
            description="Purchase requests will appear here."
            action={
              <Button variant="secondary" href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
                New purchase request
              </Button>
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <PurchaseRequestsFilter />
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
                <PurchaseRequestsTable
                  list={list}
                  isAdmin={isAdmin}
                  currentProfileId={profile?.id}
                  suppliers={suppliers}
                />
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
