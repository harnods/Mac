import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { Button, ButtonGroup, DetailBody, EmptyState, Page } from "@/pixel";
import { RecordComments } from "@/components/shared/record-comments";
import { getRecordComments } from "@/app/actions/record-comments";
import { isSuperRole } from "@/lib/permissions";
import { formatNo, formatDateTime, updaterName } from "@/lib/format";
import type { Updater } from "@/lib/supabase/types";
import { CountWorkspace } from "@/components/stock/count-workspace";
import { CountStatusBadge, SummaryField, SummaryGrid, WhenWho, type CountStatus } from "@/components/stock/stock-ui";

export const dynamic = "force-dynamic";

type CountItemRecord = {
  id: string;
  item_id: string;
  qty_system: number;
  qty_counted: number | null;
  unit: string;
  unopened_qty: number | null;
  unopened_unit: string | null;
  in_use_qty: number | null;
  in_use_unit: string | null;
  note: string | null;
  item: {
    name: string;
    brand: string | null;
    type: string;
    unit: string;
    purchase_unit: string | null;
    purchase_unit_qty: number | null;
    item_unit_conversions: { from_unit: string; factor: number; to_unit: string }[];
  } | null;
};

type CountRecord = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  count_date: string | null;
  status: CountStatus;
  note: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  creator: Updater | null;
  starter: Updater | null;
  completer: Updater | null;
  stock_count_items: CountItemRecord[];
};

export default async function StockCountDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { id } = await params;
  const { view } = await searchParams;
  const viewOnly = view === "1";
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "stock_counts");
  if (!perms.open) notFound();
  // Filling in a count (add items, start, save, finish) takes Add or Edit.
  const canFill = perms.create || perms.edit;
  const supabase = await createClient();

  const { data } = await supabase
    .from("stock_counts")
    .select(`
      id, number, count_date, status, note, started_at, completed_at, created_at,
      creator:profiles!created_by(full_name, email),
      starter:profiles!started_by(full_name, email),
      completer:profiles!completed_by(full_name, email),
      stock_count_items(
        id, item_id, qty_system, qty_counted, unit, unopened_qty, unopened_unit, in_use_qty, in_use_unit, note,
        item:items(name, brand, type, unit, purchase_unit, purchase_unit_qty, item_unit_conversions(from_unit, factor, to_unit))
      )
    `)
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();
  // Add without View: a count can be filled in until it's finished, but not
  // looked at afterwards.
  if (!perms.view && data.status === "completed") redirect("/stock/counts");

  const count = data as unknown as CountRecord;
  const comments = await getRecordComments("stock_count", count.id);
  const items = count.stock_count_items ?? [];

  const summary = (
    <>
      {/* The status lives here, never as a badge in the page title (owner). */}
      <SummaryField label="Status">
        <CountStatusBadge status={count.status} />
      </SummaryField>
      <SummaryField label="Created">
        <WhenWho when={formatDateTime(count.created_at)} who={updaterName(count.creator)} />
      </SummaryField>
      {count.started_at && (
        <SummaryField label="Started">
          <WhenWho when={formatDateTime(count.started_at)} who={updaterName(count.starter)} />
        </SummaryField>
      )}
      {count.completed_at && (
        <SummaryField label="Finished">
          <WhenWho when={formatDateTime(count.completed_at)} who={updaterName(count.completer)} />
        </SummaryField>
      )}
      {count.note && <SummaryField label="Global note" plain>{count.note}</SummaryField>}
    </>
  );

  return (
    <Page
      title={`Stock count ${formatNo(count.number)}`}
      breadcrumb={[{ label: "Stock counts", href: "/stock/counts" }]}
      // While counting (filling it in) the title has no badge; View details keeps it (owner).
      actions={
        <ButtonGroup>
          {/* Opened as "View details": a way back to filling an unfinished count. */}
          {viewOnly && canFill && count.status !== "completed" && (
            <Button href={`/stock/counts/${count.id}`}>Continue counting</Button>
          )}
        </ButtonGroup>
      }
    >
      <DetailBody>
        {items.length === 0 ? (
          <>
            <SummaryGrid>{summary}</SummaryGrid>
            <EmptyState inline title="No items in this count" />
          </>
        ) : (
          <CountWorkspace
            comments={
              <RecordComments
                type="stock_count"
                recordId={count.id}
                comments={comments}
                currentUserId={profile?.id ?? null}
                isAdmin={isSuperRole(profile?.role)}
                bare
              />
            }
            commentCount={comments.length}
            count={count} items={items} canEdit={canFill} viewOnly={viewOnly} summary={summary} />
        )}
      </DetailBody>
    </Page>
  );
}
