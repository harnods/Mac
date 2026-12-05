import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { formatRp } from "@/lib/format";
import { formatPct, reportRange } from "@/lib/reports";
import { lineName, loadSaleLines } from "@/lib/report-data";
import { Qty } from "@/components/shared/qty";
import { PagedTable } from "@/components/shared/paged-table";
import { ReportDateFilter } from "@/components/reports/report-date-filter";
import { ReportFigures } from "@/components/reports/report-figures";
import { DetailBody, EmptyState, Page, TableCell, TableRow } from "@/pixel";

export const dynamic = "force-dynamic";

const TITLE = "Sales by product";
const CRUMBS = [{ label: "Reports", href: "/reports" }];

/**
 * The menu mix: what sold, how many and for how much, per product or per
 * variant, with each one's share of revenue. Add-ons are listed too.
 */
export default async function ProductSalesPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; period?: string; group?: string; category?: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!can(profile, P.SALES_READ)) {
    return (
      <Page title={TITLE} breadcrumb={CRUMBS}>
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const sp = await searchParams;
  const range = reportRange(sp, "sales");
  const { from, to } = range;
  const group = sp.group === "variant" ? "variant" : "product";
  const supabase = await createClient();
  const all = await loadSaleLines(supabase, from, to);

  const categories = [...new Set(all.map((l) => l.product.category))].sort((a, b) => a.localeCompare(b));
  const category = sp.category && categories.includes(sp.category) ? sp.category : "";
  // "all" (not ""): an empty value shows the Select's placeholder.
  const lines = category ? all.filter((l) => l.product.category === category) : all;

  const rows = new Map<string, { key: string; name: string; category: string; unit: string; qty: number; revenue: number; archived: boolean }>();
  for (const l of lines) {
    const byVariant = group === "variant" && l.variantId;
    const key = byVariant ? `${l.product.id}:${l.variantId}` : l.product.id;
    const cur = rows.get(key) ?? {
      key,
      name: byVariant ? lineName(l) : l.product.name,
      category: l.product.category,
      unit: l.product.unit,
      qty: 0,
      revenue: 0,
      archived: l.product.status === "archived",
    };
    cur.qty += l.qty;
    cur.revenue += l.revenue;
    rows.set(key, cur);
  }
  const list = [...rows.values()].sort((a, b) => b.revenue - a.revenue || b.qty - a.qty);
  const revenue = list.reduce((s, r) => s + r.revenue, 0);
  const qty = list.reduce((s, r) => s + r.qty, 0);
  const top = list[0];

  return (
    <Page title={TITLE} breadcrumb={CRUMBS}>
      <DetailBody>
        <Suspense fallback={null}>
          <ReportDateFilter range={range}
            selects={[
              {
                param: "group",
                label: "Group by",
                value: group,
                options: [
                  { value: "product", label: "Per product" },
                  { value: "variant", label: "Per variant" },
                ],
              },
              {
                param: "category",
                label: "Category",
                value: category || "all",
                options: [{ value: "all", label: "All categories" }, ...categories.map((c) => ({ value: c, label: c }))],
              },
            ]}
          />
        </Suspense>

        <ReportFigures
          figures={[
            { label: "Revenue", value: formatRp(revenue), note: "Before discount, service charge and tax" },
            { label: "Items sold", value: qty.toLocaleString("id-ID") },
            { label: group === "variant" ? "Products and variants sold" : "Products sold", value: String(list.length) },
            { label: "Best seller", value: top ? top.name : "—", note: top ? `${formatRp(top.revenue)} · ${formatPct((top.revenue / (revenue || 1)) * 100)}` : undefined },
          ]}
        />

        {list.length === 0 ? (
          <EmptyState inline title="No sales in this range" description="Try another date range." />
        ) : (
          <PagedTable
            columns={[
              { label: "#", align: "right", className: "pxl-datatable__index" },
              { label: "Product", sort: "text" },
              { label: "Category", sort: "text" },
              { label: "Qty", align: "right", sort: "number" },
              { label: "Unit", className: "pxl-datatable__unit" },
              { label: "Avg price", align: "right", sort: "number" },
              { label: "Revenue", align: "right", sort: "number" },
              { label: "Share", align: "right", sort: "number" },
            ]}
            rows={list.map((r, i) => ({
              key: r.key,
              sort: [null, r.name, r.category, r.qty, null, r.qty ? r.revenue / r.qty : 0, r.revenue, r.revenue],
              node: (
                <TableRow key={r.key}>
                  <TableCell align="right" className="pxl-datatable__index">{i + 1}</TableCell>
                  <TableCell>
                    {r.name}
                    {r.archived && <span className="pxl-datatable__sub" style={{ display: "block" }}>Archived</span>}
                  </TableCell>
                  <TableCell>{r.category}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    <Qty value={r.qty} unit={r.unit} bare />
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{r.unit}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(r.qty ? r.revenue / r.qty : 0)}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(r.revenue)}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{formatPct(revenue ? (r.revenue / revenue) * 100 : 0)}</TableCell>
                </TableRow>
              ),
            }))}
          />
        )}
      </DetailBody>
    </Page>
  );
}
