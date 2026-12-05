import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { DetailBody, DetailSection, InfoList, Page, Text } from "@/pixel";
import { formatNo, formatDate, formatDateTime, updaterName, formatRp } from "@/lib/format";
import { WhenWho } from "@/components/stock/stock-ui";
import { SalesEntryActions } from "@/components/sales/sales-entry-actions";
import { SalesEntryItemsTable } from "@/components/sales/sales-entry-items-table";
import { TotalsList, TransactionSummary } from "@/components/purchasing/transaction-summary";
import type { Updater } from "@/lib/supabase/types";
import { getVariantNames } from "@/lib/product-variants-server";

export const dynamic = "force-dynamic";

type SalesEntryDetail = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  entry_date: string;
  shift: string | null;
  notes: string | null;
  gross_sales: number;
  total_discount: number;
  service_charge: number;
  tax_total: number;
  net_sales: number;
  created_at: string;
  creator: Updater | null;
  sales_entry_items: {
    id: string;
    qty: number;
    unit: string;
    variant_id: string | null;
    product: { id: string; name: string } | null;
  }[];
  sales_entry_payments: { id: string; method: string; amount: number }[];
};

export default async function SalesEntryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "sales");
  // Add without View: back to the list (its Add button), not the entry.
  if (!perms.view && perms.create) redirect("/sales");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("sales_entries")
    .select(`
      id, number, entry_date, shift, notes, gross_sales, total_discount, service_charge, tax_total, net_sales, created_at,
      creator:profiles!created_by(full_name,email),
      sales_entry_items(id, qty, unit, variant_id, product:items!product_id(id,name)),
      sales_entry_payments(id, method, amount)
    `)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) notFound();
  const entry = data as unknown as SalesEntryDetail;
  // A sold variant shows as "Americano - Iced".
  const variantNames = await getVariantNames(supabase, entry.sales_entry_items.map((i) => i.variant_id ?? ""));
  const soldItems = entry.sales_entry_items.map((i) => ({
    ...i,
    variantName: i.variant_id ? variantNames.get(i.variant_id) ?? null : null,
  }));

  return (
    <Page
      title={`Sales entry ${formatNo(entry.number)}`}
      breadcrumb={[{ label: "Sales", href: "/sales" }]}
      actions={
        perms.edit || perms.delete ? (
          <SalesEntryActions id={id} number={entry.number} canEdit={perms.edit} canDelete={perms.delete} />
        ) : undefined
      }
    >
      <DetailBody>
        <TransactionSummary
          fields={[
            { label: "Date", value: formatDate(entry.entry_date) },
            { label: "Shift", value: entry.shift },
            // The product count is in the table's footer (owner): not repeated here.
            { label: "Created", value: <WhenWho when={formatDateTime(entry.created_at)} who={updaterName(entry.creator)} /> },
          ]}
          emphasis={{ label: "Net sales", value: formatRp(entry.net_sales) }}
        />

        <DetailSection title="Products sold">
          {entry.sales_entry_items.length === 0 ? (
            <Text style={{ color: "var(--mp-colors-text-secondary)" }}>No products recorded.</Text>
          ) : (
            <SalesEntryItemsTable items={soldItems} />
          )}
        </DetailSection>

        {/* Notes + payments on the left, the totals on the right */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(var(--mp-spacing-64), 1fr))",
            gap: "var(--mp-spacing-8)",
            alignItems: "start",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-8)" }}>
            {entry.sales_entry_payments.length > 0 && (
              <DetailSection title="Payment methods">
                <InfoList
                  rows={entry.sales_entry_payments.map((p) => ({ label: p.method, value: formatRp(p.amount) }))}
                />
              </DetailSection>
            )}
            {entry.notes && (
              <DetailSection title="Notes">
                <Text style={{ whiteSpace: "pre-wrap" }}>{entry.notes}</Text>
              </DetailSection>
            )}
          </div>

          <DetailSection title="Sales summary">
            <TotalsList
              subtotalFirst
              rows={[
                { label: "Gross sales", value: formatRp(entry.gross_sales) },
                {
                  label: "Total discount",
                  value: `(${formatRp(entry.total_discount)})`,
                  hidden: !(entry.total_discount > 0),
                },
                { label: "Service charge (5%)", value: formatRp(entry.service_charge) },
                { label: "Tax (PB1 10%)", value: formatRp(entry.tax_total) },
              ]}
              total={{ label: "Net sales", value: formatRp(entry.net_sales) }}
            />
          </DetailSection>
        </div>
      </DetailBody>
    </Page>
  );
}
