import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { Button, ButtonGroup, DetailBody, EmptyState, Page } from "@/pixel";
import { RecordComments } from "@/components/shared/record-comments";
import { getRecordComments } from "@/app/actions/record-comments";
import { isSuperRole } from "@/lib/permissions";
import { formatDate, formatDateTime, updaterName, formatNo } from "@/lib/format";
import type { Updater } from "@/lib/supabase/types";
import { DailyCountWorkspace, type DailyCountItem } from "@/components/stock/daily-count-workspace";
import type { FormulaAttribute } from "@/lib/daily-count";
import { CountStatusBadge, SummaryField, SummaryGrid, WhenWho, type CountStatus } from "@/components/stock/stock-ui";

export const dynamic = "force-dynamic";

type CountRecord = {
  id: string;
  /** The short running number shown as #10090. */
  number: number;
  count_date: string;
  status: CountStatus;
  note: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  creator: Updater | null;
  starter: Updater | null;
  completer: Updater | null;
  daily_stock_count_items: DailyCountItem[];
};

export default async function DailyStockCountDetailPage({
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
  const perms = modulePerms(profile, "daily_stock_counts");
  if (!perms.open) notFound();
  // Filling in a count (add items, start, save, finish) takes Add or Edit.
  const canFill = perms.create || perms.edit;
  const supabase = await createClient();

  const { data } = await supabase
    .from("daily_stock_counts")
    .select(`
      id, number, count_date, status, note, started_at, completed_at, created_at,
      formula:daily_count_formulas(id, effective_date, attributes),
      creator:profiles!created_by(full_name, email),
      starter:profiles!started_by(full_name, email),
      completer:profiles!completed_by(full_name, email),
      daily_stock_count_items(
        id, item_id, unit, opening_qty, sold_qty, adjustments, counted_qty, counted_unit, counted_input_qty, variance_note,
        item:items(name, brand, type, unit, purchase_unit, purchase_unit_qty, item_unit_conversions(from_unit, factor, to_unit))
      )
    `)
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();
  // Add without View: a count can be filled in until it's finished, but not
  // looked at afterwards.
  if (!perms.view && data.status === "completed") redirect("/stock/daily-counts");

  const count = data as unknown as CountRecord;
  const comments = await getRecordComments("daily_stock_count", count.id);
  // The formula the count was created under (Settings > Daily stock count).
  const attributes = ((data as unknown as { formula: { attributes: FormulaAttribute[] } | null }).formula?.attributes ?? []);
  const items = [...(count.daily_stock_count_items ?? [])].sort((a, b) =>
    (a.item?.name ?? "").localeCompare(b.item?.name ?? ""),
  );

  const summary = (
    <>
      {/* The status lives here, never as a badge in the page title (owner). */}
      <SummaryField label="Status">
        <CountStatusBadge status={count.status} />
      </SummaryField>
      <SummaryField label="Count date">{formatDate(count.count_date)}</SummaryField>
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
      title={`Daily stock count ${formatNo(count.number)}`}
      breadcrumb={[{ label: "Daily stock count", href: "/stock/daily-counts" }]}
      // While counting (filling it in) the title has no badge; View details keeps it (owner).
      actions={
        <ButtonGroup>
          {/* Opened as "View details": a way back to filling an unfinished count. */}
          {viewOnly && canFill && count.status !== "completed" && (
            <Button href={`/stock/daily-counts/${count.id}`}>Continue counting</Button>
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
          <DailyCountWorkspace
            comments={
              <RecordComments
                type="daily_stock_count"
                recordId={count.id}
                comments={comments}
                currentUserId={profile?.id ?? null}
                isAdmin={isSuperRole(profile?.role)}
                bare
              />
            }
            commentCount={comments.length}
            count={count} items={items} attributes={attributes} canEdit={canFill} viewOnly={viewOnly} summary={summary} />
        )}
      </DetailBody>
    </Page>
  );
}
