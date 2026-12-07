import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, canViewCost, P } from "@/lib/permissions";
import { formatRp } from "@/lib/format";
import { changeNote, fetchAll, formatCost, formatPct, previousRange, reportRange } from "@/lib/reports";
import { Qty } from "@/components/shared/qty";
import { PagedTable } from "@/components/shared/paged-table";
import { ReportDateFilter } from "@/components/reports/report-date-filter";
import { ReportFigures } from "@/components/reports/report-figures";
import { DetailBody, EmptyState, Page, TableCell, TableRow } from "@/pixel";

export const dynamic = "force-dynamic";

const TITLE = "Purchases report";
const CRUMBS = [{ label: "Reports", href: "/reports" }];

type Line = {
  qty_purchased: number | null;
  unit: string;
  cost_total: number | null;
  item: { id: string; name: string; type: string; categories: { name: string } | null } | null;
  purchase: { id: string; transaction_date: string; supplier: { id: string; name: string } | null };
};

async function loadLines(supabase: Awaited<ReturnType<typeof createClient>>, from: string, to: string) {
  return fetchAll<Line>((a, b) =>
    supabase
      .from("purchase_items")
      .select("qty_purchased, unit, cost_total, item:items(id, name, type, categories(name)), purchase:purchases!inner(id, transaction_date, received_on, status, supplier:suppliers(id, name))")
      // Spend is what was received, on the day it came in.
      .eq("purchase.status", "received")
      .gte("purchase.received_on", from)
      .lte("purchase.received_on", to)
      .order("id")
      .range(a, b),
  );
}

/** What was bought and from whom: spend per supplier or per item over a date range. */
export default async function PurchasesReportPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; period?: string; view?: string }> }) {
  const profile = await getCurrentProfile();
  if (!can(profile, P.PURCHASING_READ) || !canViewCost(profile)) {
    return (
      <Page title={TITLE} breadcrumb={CRUMBS}>
        <EmptyState title="No access" description="This report shows costs. Ask an admin for access." />
      </Page>
    );
  }
  const sp = await searchParams;
  const range = reportRange(sp, "spend");
  const { from, to } = range;
  const view = sp.view === "item" ? "item" : "supplier";
  const prev = previousRange(from, to);
  const supabase = await createClient();
  const [lines, prevLines] = await Promise.all([loadLines(supabase, from, to), loadLines(supabase, prev.from, prev.to)]);

  const spend = lines.reduce((s, l) => s + Number(l.cost_total ?? 0), 0);
  const spendBefore = prevLines.reduce((s, l) => s + Number(l.cost_total ?? 0), 0);
  const purchaseIds = new Set(lines.map((l) => l.purchase.id));

  const suppliers = new Map<string, { name: string; purchases: Set<string>; items: Set<string>; spend: number }>();
  for (const l of lines) {
    const key = l.purchase.supplier?.id ?? "none";
    const s = suppliers.get(key) ?? { name: l.purchase.supplier?.name ?? "No supplier", purchases: new Set<string>(), items: new Set<string>(), spend: 0 };
    s.purchases.add(l.purchase.id);
    if (l.item) s.items.add(l.item.id);
    s.spend += Number(l.cost_total ?? 0);
    suppliers.set(key, s);
  }
  const supplierList = [...suppliers.entries()].map(([id, s]) => ({ id, ...s })).sort((a, b) => b.spend - a.spend);

  // Per item and unit: an item bought in two units is two rows (qty can't add up).
  const items = new Map<string, { name: string; category: string; unit: string; qty: number; spend: number; purchases: Set<string> }>();
  for (const l of lines) {
    if (!l.item) continue;
    const key = `${l.item.id}:${l.unit}`;
    const it = items.get(key) ?? { name: l.item.name, category: l.item.categories?.name ?? "Uncategorized", unit: l.unit, qty: 0, spend: 0, purchases: new Set<string>() };
    it.qty += Number(l.qty_purchased ?? 0);
    it.spend += Number(l.cost_total ?? 0);
    it.purchases.add(l.purchase.id);
    items.set(key, it);
  }
  const itemList = [...items.entries()].map(([key, it]) => ({ key, ...it })).sort((a, b) => b.spend - a.spend);

  return (
    <Page title={TITLE} breadcrumb={CRUMBS}>
      <DetailBody>
        <Suspense fallback={null}>
          <ReportDateFilter range={range}
            selects={[
              {
                param: "view",
                label: "Group by",
                value: view,
                options: [
                  { value: "supplier", label: "Per supplier" },
                  { value: "item", label: "Per item" },
                ],
              },
            ]}
          />
        </Suspense>

        <ReportFigures
          figures={[
            { label: "Total spend", value: formatRp(spend), note: changeNote(spend, spendBefore) },
            { label: "Purchases", value: String(purchaseIds.size) },
            { label: "Suppliers", value: String(supplierList.filter((s) => s.id !== "none").length) },
            { label: "Top supplier", value: supplierList[0]?.name ?? "—", note: supplierList[0] ? formatPct((supplierList[0].spend / (spend || 1)) * 100) + " of spend" : undefined },
          ]}
        />

        {lines.length === 0 ? (
          <EmptyState inline title="No purchases in this range" description="Try another date range." />
        ) : view === "supplier" ? (
          <PagedTable
            columns={[
              { label: "Supplier", sort: "text" },
              { label: "Purchases", align: "right", sort: "number" },
              { label: "Items", align: "right", sort: "number" },
              { label: "Spend", align: "right", sort: "number" },
              { label: "Share", align: "right", sort: "number" },
            ]}
            rows={supplierList.map((s) => ({
              key: s.id,
              sort: [s.name, s.purchases.size, s.items.size, s.spend, s.spend],
              node: (
                <TableRow key={s.id}>
                  <TableCell>{s.name}</TableCell>
                  <TableCell align="right">{s.purchases.size}</TableCell>
                  <TableCell align="right">{s.items.size}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(s.spend)}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatPct(spend ? (s.spend / spend) * 100 : 0)}</TableCell>
                </TableRow>
              ),
            }))}
          />
        ) : (
          <PagedTable
            columns={[
              { label: "Item", sort: "text" },
              { label: "Category", sort: "text" },
              { label: "Qty bought", align: "right", sort: "number" },
              { label: "Unit", className: "pxl-datatable__unit" },
              { label: "Avg cost", align: "right", sort: "number" },
              { label: "Spend", align: "right", sort: "number" },
              { label: "Share", align: "right", sort: "number" },
            ]}
            rows={itemList.map((it) => ({
              key: it.key,
              sort: [it.name, it.category, it.qty, null, it.qty ? it.spend / it.qty : null, it.spend, it.spend],
              node: (
                <TableRow key={it.key}>
                  <TableCell>{it.name}</TableCell>
                  <TableCell>{it.category}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    <Qty value={it.qty} unit={it.unit} bare />
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{it.unit}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{it.qty ? `${formatCost(it.spend / it.qty)}/${it.unit}` : "—"}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(it.spend)}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatPct(spend ? (it.spend / spend) * 100 : 0)}</TableCell>
                </TableRow>
              ),
            }))}
          />
        )}
      </DetailBody>
    </Page>
  );
}
