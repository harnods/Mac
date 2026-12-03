import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, modulePerms, P } from "@/lib/permissions";
import { ButtonGroup, DetailBody, Page } from "@/pixel";
import { formatNo, formatDate, updaterName } from "@/lib/format";
import { Qty } from "@/components/shared/qty";
import { CompletePrepButton } from "@/components/prep-orders/complete-prep-button";
import { CancelPrepButton } from "@/components/prep-orders/cancel-prep-button";
import { PrepOrderIngredientsTable } from "@/components/prep-orders/prep-order-ingredients-table";
import { Muted, PrepStatusBadge, SummaryField, SummaryGrid } from "@/components/stock/stock-ui";
import type { Updater } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

type PrepOrderDetail = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  status: string;
  batch_count: number;
  target_qty: number;
  qty_to_prep: number | null;
  yield_variance_reason: string | null;
  unit: string;
  notes: string | null;
  planned_date: string;
  created_at: string;
  product: { id: string; name: string; unit: string } | null;
  creator: Updater | null;
  prep_order_items: {
    id: string;
    item_id: string;
    qty_needed: number;
    unit: string;
    item: { id: string; name: string } | null;
  }[];
};

export default async function PrepOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "prep_orders");
  // Add without View: back to the list (its Add button), not the order.
  if (!perms.view && perms.create) redirect("/prep-orders");
  const canCancel = can(profile, P.PREP_ORDERS_CANCEL);
  const canComplete = can(profile, P.PREP_ORDERS_COMPLETE);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("prep_orders")
    .select(
      `id, number, status, batch_count, target_qty, qty_to_prep, yield_variance_reason, unit, notes, planned_date, created_at,
       product:items!product_id(id,name,unit),
       creator:profiles!created_by(full_name,email),
       prep_order_items(id, item_id, qty_needed, unit, item:items(id,name))`
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) notFound();
  const order = data as unknown as PrepOrderDetail;

  const yieldUnit = order.product?.unit ?? order.unit;
  const variance = order.qty_to_prep != null ? order.qty_to_prep - order.target_qty : null;

  return (
    <Page
      title={`Prep order ${formatNo(order.number)}`}
      breadcrumb={[{ label: "Prep orders", href: "/prep-orders" }]}
    >
      <DetailBody>
        <SummaryGrid>
          <SummaryField label="Status">
            <PrepStatusBadge status={order.status} />
          </SummaryField>
          <SummaryField label="Date">{formatDate(order.planned_date)}</SummaryField>
          <SummaryField label="Product">{order.product?.name}</SummaryField>
          <SummaryField label="Target qty">
            <Qty value={order.target_qty} unit={yieldUnit} />
          </SummaryField>
          {order.qty_to_prep != null && (
            <SummaryField label="Actual yield">
              <Qty value={order.qty_to_prep} unit={yieldUnit} />
            </SummaryField>
          )}
          {variance !== null && variance !== 0 && (
            <SummaryField label="Variance">
              <span
                style={{ color: variance < 0 ? "var(--mp-colors-text-danger)" : "var(--mp-colors-text-warning)" }}
              >
                {variance > 0 ? "+" : ""}
                <Qty value={Math.abs(variance)} unit={yieldUnit} />
              </span>{" "}
              <Muted>{variance < 0 ? "waste" : "non-standard"}</Muted>
            </SummaryField>
          )}
          {order.yield_variance_reason && <SummaryField label="Reason" plain>{order.yield_variance_reason}</SummaryField>}
          <SummaryField label="Created by">{updaterName(order.creator)}</SummaryField>
          {order.notes && (
            <SummaryField label="Notes" plain>
              <span style={{ whiteSpace: "pre-wrap" }}>{order.notes}</span>
            </SummaryField>
          )}
        </SummaryGrid>

        <PrepOrderIngredientsTable
          items={order.prep_order_items}
          columnLabel={order.status === "completed" ? "Used" : "Planned"}
        />

        {(canCancel || canComplete) && order.status === "pending" && (
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <ButtonGroup>
              {canCancel && <CancelPrepButton id={id} />}
              {canComplete && <CompletePrepButton id={id} targetQty={order.target_qty} unit={yieldUnit} />}
            </ButtonGroup>
          </div>
        )}
      </DetailBody>
    </Page>
  );
}
