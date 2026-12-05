import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { formatRp } from "@/lib/format";
import { changePct, formatPct, previousRange, reportRange } from "@/lib/reports";
import { loadProducts, loadSaleLines } from "@/lib/report-data";
import { PagedTable } from "@/components/shared/paged-table";
import { ReportDateFilter } from "@/components/reports/report-date-filter";
import { ReportFigures } from "@/components/reports/report-figures";
import { Chart, DetailBody, EmptyState, Page, TableCell, TableRow } from "@/pixel";

export const dynamic = "force-dynamic";

const TITLE = "Sales by category";
const CRUMBS = [{ label: "Reports", href: "/reports" }];
// The chart palette has 8 colours: the top 7 categories each get their own,
// the rest are one "Other" bar, so every legend colour names one bar.
const CHART_BARS = 7;

/** Revenue per menu category, its share, and how it moved against the period before. */
export default async function CategorySalesPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; period?: string }> }) {
  const profile = await getCurrentProfile();
  if (!can(profile, P.SALES_READ)) {
    return (
      <Page title={TITLE} breadcrumb={CRUMBS}>
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const range = reportRange(await searchParams, "sales");
  const { from, to } = range;
  const prev = previousRange(from, to);
  const supabase = await createClient();
  const products = await loadProducts(supabase);
  const [lines, prevLines] = await Promise.all([loadSaleLines(supabase, from, to, products), loadSaleLines(supabase, prev.from, prev.to, products)]);

  const sum = (ls: typeof lines) => {
    const m = new Map<string, { qty: number; revenue: number; products: Set<string> }>();
    for (const l of ls) {
      const cur = m.get(l.product.category) ?? { qty: 0, revenue: 0, products: new Set<string>() };
      cur.qty += l.qty;
      cur.revenue += l.revenue;
      cur.products.add(l.product.id);
      m.set(l.product.category, cur);
    }
    return m;
  };
  const now = sum(lines);
  const before = sum(prevLines);
  const total = [...now.values()].reduce((s, c) => s + c.revenue, 0);
  const totalBefore = [...before.values()].reduce((s, c) => s + c.revenue, 0);
  const list = [...now.entries()]
    .map(([name, c]) => ({ name, ...c, before: before.get(name)?.revenue ?? 0 }))
    .sort((a, b) => b.revenue - a.revenue);
  const change = changePct(total, totalBefore);

  return (
    <Page title={TITLE} breadcrumb={CRUMBS}>
      <DetailBody>
        <Suspense fallback={null}>
          <ReportDateFilter range={range} />
        </Suspense>

        <ReportFigures
          figures={[
            {
              label: "Revenue",
              value: formatRp(total),
              note: change != null ? `${change > 0 ? "+" : ""}${formatPct(change)} vs previous period` : undefined,
            },
            { label: "Categories sold", value: String(list.length) },
            { label: "Top category", value: list[0]?.name ?? "—", note: list[0] ? formatPct((list[0].revenue / (total || 1)) * 100) + " of revenue" : undefined },
          ]}
        />

        {list.length === 0 ? (
          <EmptyState inline title="No sales in this range" description="Try another date range." />
        ) : (
          <>
            <Chart
              title="Revenue by category"
              data={[
                ...list.slice(0, CHART_BARS).map((c) => ({ label: c.name, value: Math.round(c.revenue) })),
                ...(list.length > CHART_BARS
                  ? [{ label: `Other (${list.length - CHART_BARS})`, value: Math.round(list.slice(CHART_BARS).reduce((sum, c) => sum + c.revenue, 0)) }]
                  : []),
              ]}
            />
            <PagedTable
              columns={[
                { label: "Category", sort: "text" },
                { label: "Products", align: "right", sort: "number" },
                { label: "Items sold", align: "right", sort: "number" },
                { label: "Revenue", align: "right", sort: "number" },
                { label: "Share", align: "right", sort: "number" },
                { label: "Previous period", align: "right", sort: "number" },
                { label: "Change", align: "right", sort: "number" },
              ]}
              rows={list.map((c) => {
                const pct = changePct(c.revenue, c.before);
                return {
                  key: c.name,
                  sort: [c.name, c.products.size, c.qty, c.revenue, c.revenue, c.before, pct],
                  node: (
                    <TableRow key={c.name}>
                      <TableCell>{c.name}</TableCell>
                      <TableCell align="right">{c.products.size}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{c.qty.toLocaleString("id-ID")}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(c.revenue)}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{formatPct(total ? (c.revenue / total) * 100 : 0)}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{c.before ? formatRp(c.before) : "—"}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">
                        {pct == null ? "New" : `${pct > 0 ? "+" : ""}${formatPct(pct)}`}
                      </TableCell>
                    </TableRow>
                  ),
                };
              })}
            />
          </>
        )}
      </DetailBody>
    </Page>
  );
}
