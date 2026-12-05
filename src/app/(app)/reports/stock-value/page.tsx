import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, canViewCost, P } from "@/lib/permissions";
import { formatRp } from "@/lib/format";
import { formatCost, formatPct } from "@/lib/reports";
import { loadCostBook } from "@/lib/report-data";
import { Qty } from "@/components/shared/qty";
import { PagedTable } from "@/components/shared/paged-table";
import { ReportDateFilter } from "@/components/reports/report-date-filter";
import { ReportFigures } from "@/components/reports/report-figures";
import { Banner, DetailBody, EmptyState, Page, TableCell, TableRow } from "@/pixel";

export const dynamic = "force-dynamic";

const TITLE = "Stock value";
const CRUMBS = [{ label: "Reports", href: "/reports" }];
const TYPES: Record<string, { label: string; types: string[] }> = {
  stock: { label: "All stock", types: ["ingredient", "prep_item"] },
  ingredient: { label: "Ingredients", types: ["ingredient"] },
  prep_item: { label: "Prep items", types: ["prep_item"] },
  supply: { label: "Supplies", types: ["supply"] },
};

/**
 * What the stock on hand is worth right now: each item's on-hand quantity at
 * its cost (average purchase cost, else last, else the default; a prep item
 * at the cost of its recipe), per item or per category.
 */
export default async function StockValuePage({ searchParams }: { searchParams: Promise<{ type?: string; view?: string }> }) {
  const profile = await getCurrentProfile();
  if (!can(profile, P.INGREDIENTS_READ) || !canViewCost(profile)) {
    return (
      <Page title={TITLE} breadcrumb={CRUMBS}>
        <EmptyState title="No access" description="This report shows costs. Ask an admin for access." />
      </Page>
    );
  }
  const sp = await searchParams;
  const type = sp.type && TYPES[sp.type] ? sp.type : "stock";
  const view = sp.view === "category" ? "category" : "item";
  const supabase = await createClient();
  const book = await loadCostBook(supabase);
  const { data: liveRows } = await supabase.from("items").select("id").in("type", TYPES[type].types).is("deleted_at", null).limit(5000);
  const live = new Set(((liveRows ?? []) as { id: string }[]).map((r) => r.id));

  const rows = [...book.items.values()]
    .filter((it) => live.has(it.id))
    .map((it) => {
      const cost = book.itemCost(it.id);
      const value = cost != null && it.on_hand > 0 ? it.on_hand * cost : 0;
      return { ...it, cost, value };
    });
  const total = rows.reduce((s, r) => s + r.value, 0);
  const noCost = rows.filter((r) => r.cost == null && r.on_hand > 0);
  const negative = rows.filter((r) => r.on_hand < 0);
  const items = rows.filter((r) => r.on_hand !== 0).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));

  const cats = new Map<string, { items: number; value: number }>();
  for (const r of items) {
    const c = cats.get(r.category) ?? { items: 0, value: 0 };
    c.items += 1;
    c.value += r.value;
    cats.set(r.category, c);
  }
  const catList = [...cats.entries()].map(([name, c]) => ({ name, ...c })).sort((a, b) => b.value - a.value);

  return (
    <Page title={TITLE} breadcrumb={CRUMBS}>
      <DetailBody>
        <Suspense fallback={null}>
          <ReportDateFilter
            dates={false}
            selects={[
              { param: "type", label: "Items", value: type, options: Object.entries(TYPES).map(([value, t]) => ({ value, label: t.label })) },
              {
                param: "view",
                label: "Group by",
                value: view,
                options: [
                  { value: "item", label: "Per item" },
                  { value: "category", label: "Per category" },
                ],
              },
            ]}
          />
        </Suspense>

        <ReportFigures
          figures={[
            { label: "Stock value", value: formatRp(total), note: "As of now" },
            { label: "Items in stock", value: String(items.filter((r) => r.on_hand > 0).length) },
            { label: "In stock without a cost", value: String(noCost.length) },
            { label: "Below zero", value: String(negative.length) },
          ]}
        />

        {(noCost.length > 0 || negative.length > 0) && (
          <Banner variant="warning" title="Some stock isn't valued">
            {noCost.length > 0 && `${noCost.length} item(s) in stock have no purchase cost. `}
            {negative.length > 0 && `${negative.length} item(s) are below zero; count them to correct the stock.`}
          </Banner>
        )}

        {items.length === 0 ? (
          <EmptyState inline title="No stock" description="Nothing on hand for these items." />
        ) : view === "category" ? (
          <PagedTable
            columns={[
              { label: "Category", sort: "text" },
              { label: "Items", align: "right", sort: "number" },
              { label: "Value", align: "right", sort: "number" },
              { label: "Share", align: "right", sort: "number" },
            ]}
            rows={catList.map((c) => ({
              key: c.name,
              sort: [c.name, c.items, c.value, c.value],
              node: (
                <TableRow key={c.name}>
                  <TableCell>{c.name}</TableCell>
                  <TableCell align="right">{c.items}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(c.value)}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatPct(total ? (c.value / total) * 100 : 0)}</TableCell>
                </TableRow>
              ),
            }))}
          />
        ) : (
          <PagedTable
            columns={[
              { label: "Item", sort: "text" },
              { label: "Category", sort: "text" },
              { label: "On hand", align: "right", sort: "number" },
              { label: "Unit", className: "pxl-datatable__unit" },
              { label: "Cost", align: "right", sort: "number" },
              { label: "Value", align: "right", sort: "number" },
            ]}
            rows={items.map((r) => ({
              key: r.id,
              sort: [r.name, r.category, r.on_hand, null, r.cost, r.cost != null && r.on_hand > 0 ? r.value : null],
              node: (
                <TableRow key={r.id}>
                  <TableCell>{r.name}</TableCell>
                  <TableCell>{r.category}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    <Qty value={r.on_hand} unit={r.unit} bare />
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{r.unit}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{r.cost != null ? `${formatCost(r.cost)}/${r.unit}` : "—"}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{r.cost != null && r.on_hand > 0 ? formatRp(r.value) : "—"}</TableCell>
                </TableRow>
              ),
            }))}
          />
        )}
      </DetailBody>
    </Page>
  );
}
