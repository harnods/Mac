import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { isSuperRole, modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Badge, DetailBody, Page, badgeColor } from "@/pixel";
import { formatDate, formatDateTime, formatId, updaterName } from "@/lib/format";
import { AdjustmentItems } from "@/components/stock/adjustment-items";
import { SummaryField, SummaryGrid, WhenWho } from "@/components/stock/stock-ui";
import { RecordComments } from "@/components/shared/record-comments";
import { getRecordComments } from "@/app/actions/record-comments";
import type { Updater } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

/** One stock adjustment (everything saved together): why, who, its items and comments. */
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
  const SELECT =
    "id, batch_id, direction, qty, unit, reason, note, adjustment_date, created_at, item:items(id, name, type), creator:profiles!created_by(full_name, email)";
  // The id is the adjustment's (batch) id; an older link may carry one item row's id.
  const { data } = await supabase.from("stock_adjustments").select(SELECT).eq("batch_id", id).order("created_at");
  if (!data?.length) {
    const { data: row } = await supabase.from("stock_adjustments").select("batch_id").eq("id", id).maybeSingle();
    if (row) redirect(`/stock/adjustments/${row.batch_id}`);
    notFound();
  }

  const lines = (data ?? []) as unknown as {
    id: string;
    batch_id: string;
    direction: "in" | "out";
    qty: number;
    unit: string;
    reason: string | null;
    note: string | null;
    adjustment_date: string;
    created_at: string;
    item: { id: string; name: string; type: string } | null;
    creator: Updater | null;
  }[];
  const adj = lines[0];
  const comments = await getRecordComments("stock_adjustment", id);

  return (
    <Page
      title={`Stock adjustment ${formatId(id)}`}
      breadcrumb={[{ label: "Stock adjustments", href: "/stock/adjustments" }]}
      titleAdornment={
        <Badge variant="additionalInformation" color={badgeColor(adj.direction === "in" ? "stock_in" : "stock_out")}>
          {adj.direction === "in" ? "In" : "Out"}
        </Badge>
      }
    >
      <DetailBody>
        <SummaryGrid>
          {/* When the stock moved (picked in the form; can be an earlier day). */}
          <SummaryField label="Adjustment date">{formatDate(adj.adjustment_date)}</SummaryField>
          {/* When it was saved in the app, and by which login (like a stock count). */}
          <SummaryField label="Created">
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
          <SummaryField label="Items">{lines.length === 1 ? "1 item" : `${lines.length} items`}</SummaryField>
        </SummaryGrid>
        <AdjustmentItems
          direction={adj.direction}
          lines={lines}
          commentCount={comments.length}
          comments={
            <RecordComments
              type="stock_adjustment"
              recordId={id}
              comments={comments}
              currentUserId={profile?.id ?? null}
              isAdmin={isSuperRole(profile?.role)}
              bare
            />
          }
        />
      </DetailBody>
    </Page>
  );
}
