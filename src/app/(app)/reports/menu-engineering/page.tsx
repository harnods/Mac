import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, canViewCost, P } from "@/lib/permissions";
import { formatRp } from "@/lib/format";
import { formatCost, formatPct, reportRange } from "@/lib/reports";
import { loadCostBook, loadSaleLines } from "@/lib/report-data";
import { Qty } from "@/components/shared/qty";
import { PagedTable } from "@/components/shared/paged-table";
import { ReportDateFilter } from "@/components/reports/report-date-filter";
import { ReportFigures } from "@/components/reports/report-figures";
import { Badge, Banner, DetailBody, EmptyState, Page, TableCell, TableRow } from "@/pixel";

export const dynamic = "force-dynamic";

const TITLE = "Menu engineering";
const CRUMBS = [{ label: "Reports", href: "/reports" }];

type Klass = "Star" | "Plowhorse" | "Puzzle" | "Dog" | "No cost";
const CLASS_HELP: Record<Klass, string> = {
  Star: "Sells well, high margin: keep and feature",
  Plowhorse: "Sells well, low margin: review price or portion",
  Puzzle: "High margin, sells little: promote or reposition",
  Dog: "Sells little, low margin: rework or remove",
  "No cost": "No recipe or ingredient cost yet",
};
const CLASS_COLOR: Record<Klass, "completed" | "information" | "warning" | "critical" | "announcement"> = {
  Star: "completed",
  Plowhorse: "information",
  Puzzle: "warning",
  Dog: "critical",
  "No cost": "announcement",
};

/**
 * Each product's popularity and margin from its recipe cost, sorted into the
 * classic menu-engineering quadrants: a product sells well when its share of
 * items sold is at least 70% of an even share, and earns well when its margin
 * per item is at least the menu's average.
 */
export default async function MenuEngineeringPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; period?: string; category?: string; class?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!can(profile, P.SALES_READ) || !canViewCost(profile)) {
    return (
      <Page title={TITLE} breadcrumb={CRUMBS}>
        <EmptyState title="No access" description="This report shows costs. Ask an admin for access." />
      </Page>
    );
  }
  const sp = await searchParams;
  const range = reportRange(sp, "sales");
  const { from, to } = range;
  const supabase = await createClient();
  const [all, book] = await Promise.all([loadSaleLines(supabase, from, to), loadCostBook(supabase)]);
  const menu = all.filter((l) => !l.product.is_addon);

  const categories = [...new Set(menu.map((l) => l.product.category))].sort((a, b) => a.localeCompare(b));
  const category = sp.category && categories.includes(sp.category) ? sp.category : "";
  const lines = category ? menu.filter((l) => l.product.category === category) : menu;

  const per = new Map<string, { id: string; name: string; category: string; unit: string; qty: number; revenue: number; cost: number; costed: number; incomplete: boolean }>();
  for (const l of lines) {
    const cur = per.get(l.product.id) ?? { id: l.product.id, name: l.product.name, category: l.product.category, unit: l.product.unit, qty: 0, revenue: 0, cost: 0, costed: 0, incomplete: false };
    cur.qty += l.qty;
    cur.revenue += l.revenue;
    const c = book.productCost(l.product.id, l.variantId);
    if (c) {
      cur.cost += c.cost * l.qty;
      cur.costed += l.qty;
      if (c.incomplete) cur.incomplete = true;
    }
    per.set(l.product.id, cur);
  }
  const list = [...per.values()];
  const withCost = list.filter((p) => p.costed > 0);
  const totalQty = withCost.reduce((s, p) => s + p.qty, 0);
  const totalMargin = withCost.reduce((s, p) => s + (p.revenue - p.cost * (p.qty / p.costed)), 0);
  const avgMargin = totalQty ? totalMargin / totalQty : 0;
  const popularAt = withCost.length ? (1 / withCost.length) * 0.7 : 0;

  const rows = list
    .map((p) => {
      const cost = p.costed ? p.cost * (p.qty / p.costed) : null;
      const unitPrice = p.qty ? p.revenue / p.qty : 0;
      const unitCost = cost != null && p.qty ? cost / p.qty : null;
      const unitMargin = unitCost != null ? unitPrice - unitCost : null;
      let klass: Klass = "No cost";
      if (unitMargin != null && totalQty) {
        const popular = p.qty / totalQty >= popularAt;
        const profitable = unitMargin >= avgMargin;
        klass = popular ? (profitable ? "Star" : "Plowhorse") : profitable ? "Puzzle" : "Dog";
      }
      return { ...p, unitPrice, unitCost, unitMargin, totalMargin: unitMargin != null ? unitMargin * p.qty : null, foodCost: unitCost != null && unitPrice ? (unitCost / unitPrice) * 100 : null, klass };
    })
    .sort((a, b) => (b.totalMargin ?? -Infinity) - (a.totalMargin ?? -Infinity) || b.revenue - a.revenue);

  const klassFilter = (["Star", "Plowhorse", "Puzzle", "Dog", "No cost"] as Klass[]).find((k) => k === sp.class) ?? "";
  const shown = klassFilter ? rows.filter((r) => r.klass === klassFilter) : rows;
  const revenueCosted = withCost.reduce((s, p) => s + p.revenue, 0);
  const costTotal = withCost.reduce((s, p) => s + p.cost * (p.qty / p.costed), 0);
  const count = (k: Klass) => rows.filter((r) => r.klass === k).length;

  return (
    <Page title={TITLE} breadcrumb={CRUMBS}>
      <DetailBody>
        <Suspense fallback={null}>
          <ReportDateFilter range={range}
            selects={[
              {
                param: "category",
                label: "Category",
                value: category || "all",
                options: [{ value: "all", label: "All categories" }, ...categories.map((c) => ({ value: c, label: c }))],
              },
              {
                param: "class",
                label: "Class",
                value: klassFilter || "all",
                options: [
                  { value: "all", label: "All classes" },
                  ...(["Star", "Plowhorse", "Puzzle", "Dog", "No cost"] as Klass[]).map((k) => ({ value: k, label: `${k} (${count(k)})` })),
                ],
              },
            ]}
          />
        </Suspense>

        <ReportFigures
          figures={[
            { label: "Food cost", value: formatPct(revenueCosted ? (costTotal / revenueCosted) * 100 : null), note: "Recipe cost ÷ revenue, products with a cost" },
            { label: "Gross margin", value: formatRp(totalMargin) },
            { label: "Average margin per item", value: formatRp(avgMargin) },
            { label: "Stars", value: String(count("Star")), note: `${count("Plowhorse")} plowhorse · ${count("Puzzle")} puzzle · ${count("Dog")} dog` },
          ]}
        />

        {count("No cost") > 0 && (
          <Banner variant="info" title={`${count("No cost")} product(s) have no cost`}>
            They have no recipe, or their ingredients have no purchase cost yet, so they are left out of food cost and the classes.
          </Banner>
        )}

        {shown.length === 0 ? (
          <EmptyState inline title="No sales in this range" description="Try another date range or filter." />
        ) : (
          <PagedTable
            columns={[
              { label: "Product", sort: "text" },
              { label: "Class", sort: "text" },
              { label: "Qty", align: "right", sort: "number" },
              { label: "Unit", className: "pxl-datatable__unit" },
              { label: "Avg price", align: "right", sort: "number" },
              { label: "Cost", align: "right", sort: "number" },
              { label: "Food cost", align: "right", sort: "number" },
              { label: "Margin", align: "right", sort: "number" },
              { label: "Total margin", align: "right", sort: "number" },
            ]}
            rows={shown.map((r) => ({
              key: r.id,
              sort: [r.name, r.klass, r.qty, null, r.unitPrice, r.unitCost, r.foodCost, r.unitMargin, r.totalMargin],
              node: (
                <TableRow key={r.id}>
                  <TableCell>
                    {r.name}
                    <span className="pxl-datatable__sub" style={{ display: "block" }}>{r.category}</span>
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">
                    <span title={CLASS_HELP[r.klass]}>
                      <Badge color={CLASS_COLOR[r.klass]}>{r.klass}</Badge>
                    </span>
                  </TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    <Qty value={r.qty} unit={r.unit} bare />
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{r.unit}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(r.unitPrice)}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {r.unitCost != null ? `${formatCost(r.unitCost)}${r.incomplete ? "*" : ""}` : "—"}
                  </TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatPct(r.foodCost)}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{r.unitMargin != null ? formatRp(r.unitMargin) : "—"}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{r.totalMargin != null ? formatRp(r.totalMargin) : "—"}</TableCell>
                </TableRow>
              ),
            }))}
          />
        )}
      </DetailBody>
    </Page>
  );
}
