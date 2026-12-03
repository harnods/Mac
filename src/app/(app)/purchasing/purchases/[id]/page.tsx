import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { canViewCost } from "@/lib/permissions";
import { Button, DetailBody, DetailSection, Page, Text } from "@/pixel";
import { formatDate, formatDateTime, updaterName, formatNo, formatRp } from "@/lib/format";
import { PurchaseItemsList } from "@/components/purchasing/purchase-items-list";
import { TransactionSummary } from "@/components/purchasing/transaction-summary";
import type { Updater } from "@/lib/supabase/types";
import { WhenWho } from "@/components/stock/stock-ui";

export const dynamic = "force-dynamic";

type PurchaseDetail = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  note: string | null;
  transaction_date: string;
  created_at: string;
  updater: Updater | null;
  supplier: { id: string; name: string } | null;
  purchase_purchase_requests: { purchase_request_id: string; request: { number: number } | null }[];
  purchase_items: {
    id: string;
    qty_requested: number | null;
    requested_unit: string | null;
    qty_purchased: number;
    unit: string;
    cost_per_unit: number | null;
    cost_total: number | null;
    row_note: string | null;
    item: { id: string; name: string; unit: string; deleted_at: string | null } | null;
  }[];
};

export default async function PurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  // Recorded purchase cost is confidential after saving — Super admin only.
  const viewCost = canViewCost(profile);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("purchases")
    .select(`
      id, number, note, transaction_date, created_at,
      updater:profiles!updated_by(full_name,email),
      supplier:suppliers(id,name),
      purchase_purchase_requests(purchase_request_id, request:purchase_requests(number)),
      purchase_items(id, qty_requested, requested_unit, qty_purchased, unit, cost_per_unit, cost_total, row_note, item:items(id,name,unit,deleted_at))
    `)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) notFound();
  const purchase = data as unknown as PurchaseDetail;
  // Never send recorded costs to a client that can't view them.
  const purchaseItems = viewCost
    ? purchase.purchase_items
    : purchase.purchase_items.map((pi) => ({ ...pi, cost_per_unit: null, cost_total: null }));

  // The headline amount (cost viewers only): the sum of each line's cost,
  // shown only when every line has one.
  const lineCosts = purchaseItems.map((pi) =>
    pi.cost_total != null
      ? Number(pi.cost_total)
      : pi.cost_per_unit != null
        ? Number(pi.cost_per_unit) * Number(pi.qty_purchased)
        : null,
  );
  const totalCost =
    viewCost && lineCosts.length > 0 && lineCosts.every((c) => c != null)
      ? lineCosts.reduce<number>((s, c) => s + (c ?? 0), 0)
      : null;

  const requests = purchase.purchase_purchase_requests;

  return (
    <Page
      title={`Purchase ${formatNo(purchase.number)}`}
      breadcrumb={[{ label: "Purchases", href: "/purchasing/purchases" }]}
    >
      <DetailBody>
        <TransactionSummary
          fields={[
            { label: "Transaction date", value: formatDate(purchase.transaction_date) },
            { label: "Supplier", value: purchase.supplier?.name },
            {
              label: requests.length > 1 ? "From requests" : "From request",
              value:
                requests.length > 0 ? (
                  <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "var(--mp-spacing-2)" }}>
                    {requests.map(({ purchase_request_id, request }) => (
                      <Button
                        key={purchase_request_id}
                        variant="textLink"
                        href={`/purchasing/requests/${purchase_request_id}`}
                      >
                        {formatNo(request?.number)}
                      </Button>
                    ))}
                  </span>
                ) : null,
            },
            { label: "Created", value: <WhenWho when={formatDateTime(purchase.created_at)} who={updaterName(purchase.updater)} /> },
          ]}
          emphasis={totalCost != null ? { label: "Total cost", value: formatRp(totalCost) } : undefined}
        />

        <DetailSection title="Purchased items">
          {purchase.purchase_items.length === 0 ? (
            <Text style={{ color: "var(--mp-colors-text-secondary)" }}>No items.</Text>
          ) : (
            <PurchaseItemsList items={purchaseItems} showCost={viewCost} />
          )}
        </DetailSection>

        {purchase.note && (
          <DetailSection title="Note">
            <Text style={{ whiteSpace: "pre-wrap" }}>{purchase.note}</Text>
          </DetailSection>
        )}
      </DetailBody>
    </Page>
  );
}
