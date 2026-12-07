import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Badge, Button, DetailBody, DetailSection, Page, Text, badgeColor } from "@/pixel";
import { formatDateTime, formatNo, updaterName } from "@/lib/format";
import { TransactionSummary } from "@/components/purchasing/transaction-summary";
import { AddRequestItem, PurchaseRequestItems, type AddableItem } from "@/components/purchasing/purchase-request-items";
import { requestStatusDisplay, type RequestRowItem } from "@/lib/purchase-requests";
import { CreatePurchaseOrders, PurchaseRequestActions } from "@/components/purchasing/purchase-request-actions";
import { WhenWho } from "@/components/stock/stock-ui";
import type { PurchaseRequestStatus, Updater } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

type RequestDetail = {
  id: string;
  number: number;
  status: PurchaseRequestStatus;
  note: string | null;
  created_by: string | null;
  created_at: string;
  reviewed_at: string | null;
  creator: Updater | null;
  reviewer: Updater | null;
  purchase_request_items: RequestRowItem[];
  purchase_purchase_requests: { purchase_id: string; purchase: { number: number; status: string } | null }[];
};

/**
 * A purchase request: its facts, the purchase orders made from it, and its
 * items, which approvers decide one by one (and add to); "Create purchase
 * orders" turns the approved ones into one purchase order per supplier.
 */
export default async function PurchaseRequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const supabase = await createClient();

  const [{ data, error }, { data: suppliersData }] = await Promise.all([
    supabase
      .from("purchase_requests")
      .select(
        `id, number, status, note, created_by, created_at, reviewed_at,
        creator:profiles!created_by(full_name,email),
        reviewer:profiles!reviewed_by(full_name,email),
        purchase_request_items(id, item_id, qty, approved_qty, unit, status, supplier_id, available_snapshot, available_unit, item:items(name, unit)),
        purchase_purchase_requests(purchase_id, purchase:purchases(number, status))`,
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("suppliers").select("id, name").order("name"),
  ]);
  if (error || !data) notFound();
  const r = data as unknown as RequestDetail;
  const suppliers = (suppliersData ?? []) as { id: string; name: string }[];

  const isAdmin = can(profile, P.PURCHASING_APPROVE);
  const canOrder = can(profile, P.PURCHASING_PURCHASE) || isAdmin;
  const itemIds = r.purchase_request_items.map((i) => i.id);
  const [{ data: orderLines }, { data: addable }] = await Promise.all([
    // Which purchase order (not cancelled) each request item is on.
    itemIds.length
      ? supabase.from("purchase_items").select("request_item_id, purchase:purchases!inner(id, number, status)").in("request_item_id", itemIds).neq("purchase.status", "cancelled")
      : Promise.resolve({ data: [] }),
    isAdmin
      ? supabase
          .from("items")
          .select("id, name, unit, purchase_unit, item_unit_conversions(from_unit, factor, to_unit)")
          .in("type", ["ingredient", "supply"])
          .is("deleted_at", null)
          .order("name")
      : Promise.resolve({ data: [] }),
  ]);
  const orders: Record<string, { id: string; number: number }> = {};
  for (const l of (orderLines ?? []) as unknown as { request_item_id: string; purchase: { id: string; number: number } }[]) orders[l.request_item_id] = l.purchase;
  // Approved items with a supplier, not on an order yet: what "Create purchase orders" would order.
  const toOrder = r.purchase_request_items.filter((i) => i.status === "approved" && !orders[i.id]).length;
  const isOwn = r.created_by === profile?.id;
  const canEditDraft = r.status === "draft" && (isOwn || isAdmin);
  const canDelete = isAdmin || (isOwn && (r.status === "pending" || r.status === "draft"));
  const display = requestStatusDisplay(r.status, r.purchase_request_items);
  const numberText = formatNo(r.number);
  const purchases = r.purchase_purchase_requests.filter((p) => p.purchase?.status !== "cancelled");

  return (
    <Page
      title={`Purchase request ${numberText}`}
      breadcrumb={[{ label: "Purchase requests", href: "/purchasing/requests" }]}
      actions={
        <>
          {canOrder && toOrder > 0 && <CreatePurchaseOrders requestId={r.id} />}
          <PurchaseRequestActions id={r.id} number={numberText} canEditDraft={canEditDraft} canDelete={canDelete} />
        </>
      }
    >
      <DetailBody>
        <TransactionSummary
          fields={[
            {
              label: "Status",
              value: <Badge color={badgeColor(display.key)}>{display.label}</Badge>,
            },
            { label: "Requested", value: <WhenWho when={formatDateTime(r.created_at)} who={updaterName(r.creator)} /> },
            {
              label: "Reviewed",
              value: r.reviewed_at ? <WhenWho when={formatDateTime(r.reviewed_at)} who={updaterName(r.reviewer)} /> : null,
              hidden: !r.reviewed_at,
            },
            {
              label: purchases.length > 1 ? "Purchase orders" : "Purchase order",
              value:
                purchases.length > 0 ? (
                  <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "var(--mp-spacing-2)" }}>
                    {purchases.map((p) => (
                      <Button key={p.purchase_id} variant="textLink" href={`/purchasing/purchases/${p.purchase_id}`}>
                        {formatNo(p.purchase?.number)}
                      </Button>
                    ))}
                  </span>
                ) : null,
            },
          ]}
        />

        <DetailSection
          title="Items"
          actions={isAdmin && r.status !== "draft" ? <AddRequestItem requestId={r.id} items={(addable ?? []) as AddableItem[]} suppliers={suppliers} taken={r.purchase_request_items.flatMap((i) => (i.item_id ? [i.item_id] : []))} /> : undefined}
        >
          <PurchaseRequestItems items={r.purchase_request_items} canApprove={isAdmin} suppliers={suppliers} orders={orders} />
        </DetailSection>

        {r.note && (
          <DetailSection title="Note">
            <Text style={{ whiteSpace: "pre-wrap" }}>{r.note}</Text>
          </DetailSection>
        )}
      </DetailBody>
    </Page>
  );
}
