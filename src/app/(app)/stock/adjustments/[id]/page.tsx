import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { isSuperRole, modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Badge, DetailBody, Page, TextLink, badgeColor } from "@/pixel";
import { formatDate, formatDateTime, formatId, updaterName } from "@/lib/format";
import { Qty } from "@/components/shared/qty";
import { SummaryField, SummaryGrid, WhenWho } from "@/components/stock/stock-ui";
import { RecordComments } from "@/components/shared/record-comments";
import { getRecordComments } from "@/app/actions/record-comments";
import type { Updater } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

const ITEM_PATH: Record<string, string> = {
  ingredient: "ingredients",
  supply: "supplies",
  prep_item: "prep-items",
  product: "products",
};

/** One stock adjustment: what moved, why, who recorded it, and its comments. */
export default async function StockAdjustmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "stock_adjustments");
  if (!perms.view) {
    return (
      <Page title="Stock adjustment" breadcrumb={[{ label: "Stock adjustments", href: "/stock/adjustments" }]}>
        <NoViewState />
      </Page>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("stock_adjustments")
    .select(
      "id, direction, qty, unit, reason, note, adjustment_date, created_at, item:items(id, name, type), creator:profiles!created_by(full_name, email)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();

  const adj = data as unknown as {
    id: string;
    direction: "in" | "out";
    qty: number;
    unit: string;
    reason: string | null;
    note: string | null;
    adjustment_date: string;
    created_at: string;
    item: { id: string; name: string; type: string } | null;
    creator: Updater | null;
  };
  const comments = await getRecordComments("stock_adjustment", adj.id);
  const itemHref = adj.item ? `/inventory/${ITEM_PATH[adj.item.type] ?? "ingredients"}/${adj.item.id}` : null;

  return (
    <Page
      title={`Stock adjustment ${formatId(adj.id)}`}
      breadcrumb={[{ label: "Stock adjustments", href: "/stock/adjustments" }]}
      titleAdornment={
        <Badge variant="additionalInformation" color={badgeColor(adj.direction === "in" ? "stock_in" : "stock_out")}>
          {adj.direction === "in" ? "In" : "Out"}
        </Badge>
      }
    >
      <DetailBody>
        <SummaryGrid>
          <SummaryField label="Date">{formatDate(adj.adjustment_date)}</SummaryField>
          <SummaryField label="Item">
            {adj.item && itemHref ? <TextLink href={itemHref}>{adj.item.name}</TextLink> : null}
          </SummaryField>
          <SummaryField label="Qty">
            <Qty value={adj.direction === "out" ? -Number(adj.qty) : Number(adj.qty)} unit={adj.unit} />
          </SummaryField>
          <SummaryField label="Recorded">
            <WhenWho when={formatDateTime(adj.created_at)} who={updaterName(adj.creator)} />
          </SummaryField>
          <SummaryField label="Reason" plain>
            {adj.reason}
          </SummaryField>
          {adj.note && (
            <SummaryField label="Note" plain>
              {adj.note}
            </SummaryField>
          )}
        </SummaryGrid>
        <RecordComments
          type="stock_adjustment"
          recordId={adj.id}
          comments={comments}
          currentUserId={profile?.id ?? null}
          isAdmin={isSuperRole(profile?.role)}
        />
      </DetailBody>
    </Page>
  );
}
