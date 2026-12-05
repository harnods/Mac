import { Suspense } from "react";
import { PagedTable } from "@/components/shared/paged-table";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P, canViewCost } from "@/lib/permissions";
import { convert } from "@/lib/units";
import { effectiveUnitCost } from "@/lib/cogs";
import { formatRp } from "@/lib/format";
import { Qty } from "@/components/shared/qty";
import {
  Accordion,
  Banner,
  DetailBody,
  DetailSection,
  EmptyState,
  Page,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/pixel";
import { ReportDateFilter } from "@/components/reports/report-date-filter";
import { ReportFigures } from "@/components/reports/report-figures";
import { ReportDailyChart } from "@/components/reports/report-daily-chart";
import { getVariantNames } from "@/lib/product-variants-server";

export const dynamic = "force-dynamic";

const TITLE = "Sales report";
const CRUMBS = [{ label: "Reports", href: "/reports" }];

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}
function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

type Recipe = {
  product_id: string;
  variant_id?: string | null;
  yield_qty: number;
  recipe_type: string;
  recipe_items: {
    item_id: string;
    quantity: number;
    unit: string;
    item: {
      id: string; name: string; unit: string; type: string;
      avg_purchase_cost: number | null; last_purchase_cost: number | null;
      default_purchase_cost: number | null; default_purchase_cost_unit: string | null;
      purchase_unit: string | null; purchase_unit_qty: number | null;
    } | null;
  }[];
};

export default async function SalesReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!can(profile, P.SALES_READ)) {
    return (
      <Page title={TITLE} breadcrumb={CRUMBS}>
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const viewCost = canViewCost(profile);

  const sp = await searchParams;
  const from = sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from) ? sp.from : isoDaysAgo(29);
  const to = sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to) ? sp.to : todayIso();

  const supabase = await createClient();

  const { data: entriesData } = await supabase
    .from("sales_entries")
    .select("id, entry_date, gross_sales, total_discount, service_charge, tax_total, net_sales")
    .gte("entry_date", from)
    .lte("entry_date", to)
    .order("entry_date");
  const entries = (entriesData ?? []) as { id: string; entry_date: string; gross_sales: number; total_discount: number; service_charge: number; tax_total: number; net_sales: number }[];
  const entryIds = entries.map((e) => e.id);

  const summary = entries.reduce(
    (acc, e) => ({
      gross: acc.gross + Number(e.gross_sales),
      discount: acc.discount + Number(e.total_discount),
      sc: acc.sc + Number(e.service_charge),
      tax: acc.tax + Number(e.tax_total),
      net: acc.net + Number(e.net_sales),
    }),
    { gross: 0, discount: 0, sc: 0, tax: 0, net: 0 },
  );
  const daysWithSales = new Set(entries.map((e) => e.entry_date)).size;

  // Payment reconciliation: total collected per payment method.
  const { data: payRows } = entryIds.length
    ? await supabase.from("sales_entry_payments").select("method, amount").in("entry_id", entryIds)
    : { data: [] };
  const byMethod = new Map<string, number>();
  for (const p of (payRows ?? []) as { method: string; amount: number }[]) {
    byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + Number(p.amount));
  }
  const reconciliation = [...byMethod.entries()].map(([method, amount]) => ({ method, amount })).sort((a, b) => b.amount - a.amount);
  const reconciledTotal = reconciliation.reduce((s, r) => s + r.amount, 0);

  // Line items across all entries in range
  const { data: itemRows } = entryIds.length
    ? await supabase.from("sales_entry_items").select("product_id, variant_id, qty, unit, unit_price").in("entry_id", entryIds)
    : { data: [] };
  const lines = (itemRows ?? []) as { product_id: string; variant_id: string | null; qty: number; unit: string; unit_price: number | null }[];
  const productIds = [...new Set(lines.map((l) => l.product_id))];
  const variantIds = [...new Set(lines.map((l) => l.variant_id).filter((id): id is string => Boolean(id)))];

  const { data: productRows } = productIds.length
    ? await supabase.from("items").select("id, name, unit, sell_price, variant_price_each").in("id", productIds)
    : { data: [] };
  type ProductRow = { id: string; name: string; unit: string; sell_price: number | null; variant_price_each: boolean };
  const products = new Map(((productRows ?? []) as ProductRow[]).map((p) => [p.id, p]));
  const { data: variantRows } = variantIds.length
    ? await supabase.from("product_variants").select("id, price").in("id", variantIds)
    : { data: [] };
  const variantPrices = new Map(((variantRows ?? []) as { id: string; price: number | null }[]).map((v) => [v.id, v.price]));
  const variantNames = await getVariantNames(supabase, variantIds);
  // The price a line sold at; older lines (before prices were kept per line)
  // fall back to today's price of the product or its variant.
  const linePrice = (l: (typeof lines)[number], p: ProductRow) => {
    if (l.unit_price != null) return Number(l.unit_price);
    const own = l.variant_id ? variantPrices.get(l.variant_id) : null;
    return p.variant_price_each && own != null ? Number(own) : Number(p.sell_price ?? 0);
  };

  const { data: recipeRows } = productIds.length
    ? await supabase
        .from("recipes")
        .select("product_id, yield_qty, recipe_type, recipe_items(item_id, quantity, unit, item:items(id, name, unit, type, avg_purchase_cost, last_purchase_cost, default_purchase_cost, default_purchase_cost_unit, purchase_unit, purchase_unit_qty))")
        .in("product_id", productIds)
        .is("variant_id", null)
    : { data: [] };
  const recipeMap = new Map<string, Recipe>();
  for (const r of (recipeRows ?? []) as unknown as Recipe[]) recipeMap.set(r.product_id, r);
  // A variant with its own recipe uses it for the ingredient usage.
  const { data: variantRecipeRows } = variantIds.length
    ? await supabase
        .from("recipes")
        .select("product_id, variant_id, yield_qty, recipe_type, recipe_items(item_id, quantity, unit, item:items(id, name, unit, type, avg_purchase_cost, last_purchase_cost, default_purchase_cost, default_purchase_cost_unit, purchase_unit, purchase_unit_qty))")
        .in("variant_id", variantIds)
    : { data: [] };
  const variantRecipeMap = new Map<string, Recipe>();
  for (const r of (variantRecipeRows ?? []) as unknown as Recipe[]) if (r.variant_id) variantRecipeMap.set(r.variant_id, r);

  // Top products (qty + revenue), one row per product or per variant sold.
  const perProduct = new Map<string, { key: string; name: string; unit: string; qty: number; revenue: number }>();
  for (const l of lines) {
    const p = products.get(l.product_id);
    if (!p) continue;
    const key = l.variant_id ? `${l.product_id}:${l.variant_id}` : l.product_id;
    const variantName = l.variant_id ? variantNames.get(l.variant_id) : null;
    const name = variantName ? `${p.name} - ${variantName}` : p.name;
    const cur = perProduct.get(key) ?? { key, name, unit: p.unit, qty: 0, revenue: 0 };
    cur.qty += Number(l.qty);
    cur.revenue += Number(l.qty) * linePrice(l, p);
    perProduct.set(key, cur);
  }
  const topProducts = [...perProduct.values()].sort((a, b) => b.revenue - a.revenue);

  // Ingredient usage from recipes (mirrors the sales-consumption logic)
  // Cost per the item's base unit — effectiveUnitCost converts a default cost
  // that's denominated in another unit (e.g. Rp350.000/kg for a gram-based item).
  const unitCost = (it: Recipe["recipe_items"][number]["item"]) =>
    it ? (effectiveUnitCost(it)?.value ?? null) : null;
  const usage = new Map<string, { name: string; unit: string; qty: number; cost: number | null }>();
  const addUsage = (id: string, name: string, unit: string, qtyBase: number, cost: number | null) => {
    const cur = usage.get(id) ?? { name, unit, qty: 0, cost: cost != null ? 0 : null };
    cur.qty += qtyBase;
    if (cost != null && cur.cost != null) cur.cost += qtyBase * cost;
    else if (cost == null) cur.cost = null; // incomplete cost data
    usage.set(id, cur);
  };
  for (const l of lines) {
    const recipe = (l.variant_id ? variantRecipeMap.get(l.variant_id) : undefined) ?? recipeMap.get(l.product_id);
    const product = products.get(l.product_id);
    if (!recipe || !recipe.yield_qty || !product) continue;
    const qtyInProductBase = convert(Number(l.qty), l.unit, product.unit) ?? Number(l.qty);
    if (recipe.recipe_type === "wip") {
      // Selling a prep item draws down the already-prepped stock directly.
      addUsage(l.product_id, product.name, product.unit, qtyInProductBase, null);
      continue;
    }
    for (const ri of recipe.recipe_items) {
      if (!ri.item) continue;
      const recipeQtyInBase = convert(Number(ri.quantity), ri.unit, ri.item.unit) ?? Number(ri.quantity);
      const neededBase = (recipeQtyInBase / recipe.yield_qty) * qtyInProductBase;
      addUsage(ri.item.id, ri.item.name, ri.item.unit, neededBase, unitCost(ri.item));
    }
  }
  const ingredientUsage = [...usage.values()].sort((a, b) => a.name.localeCompare(b.name));
  const totalCogs = ingredientUsage.reduce((s, u) => s + (u.cost ?? 0), 0);
  const cogsComplete = ingredientUsage.every((u) => u.cost != null);
  const margin = summary.net > 0 ? ((summary.net - totalCogs) / summary.net) * 100 : null;

  // Net sales per day, oldest first, for the chart.
  const netByDay = new Map<string, number>();
  for (const e of entries) netByDay.set(e.entry_date, (netByDay.get(e.entry_date) ?? 0) + Number(e.net_sales));
  const dailyNet = [...netByDay.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, value]) => ({ date, value }));

  const ingredientTable =
    ingredientUsage.length === 0 ? (
      <EmptyState inline title="No sales in this range" description="Try another date range." />
    ) : (
      <PagedTable
        head={
          <TableHead>
            <TableRow>
              <TableHeaderCell>Ingredient / prep item</TableHeaderCell>
              <TableHeaderCell align="right">Qty used</TableHeaderCell>
              <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
              {viewCost && <TableHeaderCell align="right">Est. cost</TableHeaderCell>}
            </TableRow>
          </TableHead>
        }
        rows={ingredientUsage.map((u) => (
            <TableRow key={u.name}>
              <TableCell>{u.name}</TableCell>
              <TableCell align="right" className="pxl-datatable__td--nowrap">
                <Qty value={u.qty} unit={u.unit} bare />
              </TableCell>
              <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{u.unit}</TableCell>
              {viewCost && (
                <TableCell align="right" className="pxl-datatable__td--nowrap">
                  {u.cost != null ? formatRp(u.cost) : "—"}
                </TableCell>
              )}
            </TableRow>
          ))}
      />
    );

  return (
    <Page title={TITLE} breadcrumb={CRUMBS}>
      <DetailBody>
        <Suspense fallback={null}>
          <ReportDateFilter from={from} to={to} />
        </Suspense>

        <ReportFigures
          figures={[
            { label: "Net sales", value: formatRp(summary.net) },
            { label: "Gross sales", value: formatRp(summary.gross) },
            { label: "Discount", value: formatRp(summary.discount) },
            { label: "Service charge", value: formatRp(summary.sc) },
            { label: "Tax (PB1)", value: formatRp(summary.tax) },
            { label: "Entries", value: String(entries.length), note: `${daysWithSales} day(s)` },
            {
              label: "Est. COGS",
              value: cogsComplete ? formatRp(totalCogs) : `${formatRp(totalCogs)}*`,
              note: cogsComplete ? undefined : "*some ingredients missing cost",
              hidden: !viewCost,
            },
            { label: "Est. gross profit", value: formatRp(summary.net - totalCogs), hidden: !viewCost },
            { label: "Est. margin", value: margin != null ? `${margin.toFixed(1)}%` : "—", hidden: !viewCost },
          ]}
        />

        {dailyNet.length > 1 && <ReportDailyChart title="Net sales by day" days={dailyNet} />}

        <DetailSection title="Payment reconciliation">
          {reconciliation.length === 0 ? (
            <EmptyState inline title="No payment splits" description="No payment splits recorded in this range." />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Payment method</TableHeaderCell>
                  <TableHeaderCell align="right">Amount</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {reconciliation.map((r) => (
                  <TableRow key={r.method}>
                    <TableCell>{r.method}</TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(r.amount)}</TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell>Total collected</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(reconciledTotal)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
          {reconciliation.length > 0 && Math.round(reconciledTotal) !== Math.round(summary.net) && (
            <Banner variant="warning">
              Collected {formatRp(reconciledTotal)} vs net sales {formatRp(summary.net)} —{" "}
              {formatRp(Math.abs(reconciledTotal - summary.net))} unreconciled (some entries may have no payment split).
            </Banner>
          )}
        </DetailSection>

        <Accordion
          headingLevel={2}
          items={[{ value: "usage", title: "Ingredient usage (from recipes)", content: ingredientTable }]}
        />

        <DetailSection title="Top products">
          {topProducts.length === 0 ? (
            <EmptyState inline title="No products sold" description="No products sold in this range." />
          ) : (
            <PagedTable
              head={
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Product</TableHeaderCell>
                    <TableHeaderCell align="right">Qty</TableHeaderCell>
                    <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
                    <TableHeaderCell align="right">Revenue</TableHeaderCell>
                  </TableRow>
                </TableHead>
              }
              rows={topProducts.map((p) => (
                <TableRow key={p.key}>
                  <TableCell>{p.name}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    <Qty value={p.qty} unit={p.unit} bare />
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{p.unit}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(p.revenue)}</TableCell>
                </TableRow>
              ))}
            />
          )}
        </DetailSection>
      </DetailBody>
    </Page>
  );
}
