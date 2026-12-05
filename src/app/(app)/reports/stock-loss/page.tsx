import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, canViewCost, P } from "@/lib/permissions";
import { formatDate, formatRp } from "@/lib/format";
import { convertToItemUnit } from "@/lib/units";
import { fetchAll, formatPct, reportRange } from "@/lib/reports";
import { loadCostBook } from "@/lib/report-data";
import type { UnitCode } from "@/lib/supabase/types";
import { Qty } from "@/components/shared/qty";
import { PagedTable } from "@/components/shared/paged-table";
import { ReportDateFilter } from "@/components/reports/report-date-filter";
import { ReportFigures } from "@/components/reports/report-figures";
import { DetailBody, DetailSection, EmptyState, Page, TableCell, TableRow } from "@/pixel";

export const dynamic = "force-dynamic";

const TITLE = "Waste and stock variance";
const CRUMBS = [{ label: "Reports", href: "/reports" }];
// Stock taken out for these reasons is a loss; the rest (corrections) isn't.
const LOSS = new Set(["Wastage / spoilage", "Expired", "Sample / testing", "Other"]);

/**
 * Where stock went missing: stock taken out by reason (waste, expired,
 * testing), and the difference between the system and what was counted in
 * completed stock counts, both valued at cost.
 */
export default async function StockLossPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; period?: string; view?: string }> }) {
  const profile = await getCurrentProfile();
  const allowed = (can(profile, P.STOCK_ADJUSTMENTS_READ) || can(profile, P.STOCK_COUNTS_READ)) && canViewCost(profile);
  if (!allowed) {
    return (
      <Page title={TITLE} breadcrumb={CRUMBS}>
        <EmptyState title="No access" description="This report shows costs. Ask an admin for access." />
      </Page>
    );
  }
  const sp = await searchParams;
  const range = reportRange(sp, "spend");
  const { from, to } = range;
  const view = sp.view === "count" ? "count" : "reason";
  const supabase = await createClient();
  const book = await loadCostBook(supabase);

  type Adj = { item_id: string; qty: number; unit: UnitCode; reason: string | null; adjustment_date: string };
  type CountLine = { item_id: string; qty_system: number | null; qty_counted: number | null; unit: UnitCode; count: { count_date: string; status: string } };
  const [adjs, counts] = await Promise.all([
    fetchAll<Adj>((a, b) =>
      supabase
        .from("stock_adjustments")
        .select("item_id, qty, unit, reason, adjustment_date")
        .eq("direction", "out")
        .gte("adjustment_date", from)
        .lte("adjustment_date", to)
        .order("id")
        .range(a, b),
    ),
    fetchAll<CountLine>((a, b) =>
      supabase
        .from("stock_count_items")
        .select("item_id, qty_system, qty_counted, unit, count:stock_counts!inner(count_date, status)")
        .eq("count.status", "completed")
        .gte("count.count_date", from)
        .lte("count.count_date", to)
        .order("id")
        .range(a, b),
    ),
  ]);

  // Quantity in the item's own unit, and its value at cost.
  const valued = (itemId: string, qty: number, unit: UnitCode) => {
    const it = book.items.get(itemId);
    if (!it) return { qty, unit: unit as string, value: null as number | null, name: "Deleted item", category: "" };
    const base = convertToItemUnit(qty, unit, it);
    const cost = book.itemCost(itemId);
    return { qty: base, unit: it.unit as string, value: cost != null ? base * cost : null, name: it.name, category: it.category };
  };

  const reasons = new Map<string, { count: number; value: number; missing: number }>();
  const lossItems = new Map<string, { name: string; category: string; unit: string; qty: number; value: number; missing: boolean; reasons: Set<string> }>();
  for (const a of adjs) {
    const reason = a.reason ?? "Other";
    const v = valued(a.item_id, Number(a.qty), a.unit);
    const r = reasons.get(reason) ?? { count: 0, value: 0, missing: 0 };
    r.count += 1;
    r.value += v.value ?? 0;
    if (v.value == null) r.missing += 1;
    reasons.set(reason, r);
    if (!LOSS.has(reason)) continue;
    const it = lossItems.get(a.item_id) ?? { name: v.name, category: v.category, unit: v.unit, qty: 0, value: 0, missing: false, reasons: new Set<string>() };
    it.qty += v.qty;
    it.value += v.value ?? 0;
    if (v.value == null) it.missing = true;
    it.reasons.add(reason);
    lossItems.set(a.item_id, it);
  }
  const reasonList = [...reasons.entries()].map(([name, r]) => ({ name, ...r, loss: LOSS.has(name) })).sort((a, b) => b.value - a.value);
  const lossValue = reasonList.filter((r) => r.loss).reduce((s, r) => s + r.value, 0);
  const lossList = [...lossItems.values()].sort((a, b) => b.value - a.value);

  const variance = new Map<string, { name: string; category: string; unit: string; system: number; counted: number; value: number; missing: boolean; counts: number; last: string }>();
  for (const c of counts) {
    if (c.qty_counted == null || c.qty_system == null) continue;
    const sys = valued(c.item_id, Number(c.qty_system), c.unit);
    const got = valued(c.item_id, Number(c.qty_counted), c.unit);
    const v = variance.get(c.item_id) ?? { name: sys.name, category: sys.category, unit: sys.unit, system: 0, counted: 0, value: 0, missing: false, counts: 0, last: "" };
    v.system += sys.qty;
    v.counted += got.qty;
    if (sys.value == null || got.value == null) v.missing = true;
    else v.value += got.value - sys.value;
    v.counts += 1;
    if (c.count.count_date > v.last) v.last = c.count.count_date;
    variance.set(c.item_id, v);
  }
  const varianceList = [...variance.values()].filter((v) => Math.abs(v.counted - v.system) > 1e-9).sort((a, b) => a.value - b.value);
  const short = varianceList.filter((v) => v.value < 0).reduce((s, v) => s + v.value, 0);
  const over = varianceList.filter((v) => v.value > 0).reduce((s, v) => s + v.value, 0);

  return (
    <Page title={TITLE} breadcrumb={CRUMBS}>
      <DetailBody>
        <Suspense fallback={null}>
          <ReportDateFilter range={range}
            selects={[
              {
                param: "view",
                label: "Show",
                value: view,
                options: [
                  { value: "reason", label: "Stock out by reason" },
                  { value: "count", label: "Stock count variance" },
                ],
              },
            ]}
          />
        </Suspense>

        <ReportFigures
          figures={[
            { label: "Waste and loss", value: formatRp(lossValue), note: "Stock out for waste, expiry, testing, other" },
            { label: "Short in counts", value: formatRp(Math.abs(short)), note: "Counted less than the system" },
            { label: "Over in counts", value: formatRp(over), note: "Counted more than the system" },
            { label: "Net count variance", value: formatRp(short + over) },
          ]}
        />

        {view === "reason" ? (
          adjs.length === 0 ? (
            <EmptyState inline title="No stock taken out" description="No stock adjustments out in this range." />
          ) : (
            <>
              <DetailSection title="By reason">
                <PagedTable
                  columns={[
                    { label: "Reason", sort: "text" },
                    { label: "Adjustments", align: "right", sort: "number" },
                    { label: "Value", align: "right", sort: "number" },
                    { label: "Share of loss", align: "right", sort: "number" },
                  ]}
                  rows={reasonList.map((r) => ({
                    key: r.name,
                    sort: [r.name, r.count, r.value, r.loss ? r.value : null],
                    node: (
                      <TableRow key={r.name}>
                        <TableCell>
                          {r.name}
                          {!r.loss && <span className="pxl-datatable__sub" style={{ display: "block" }}>Correction, not counted as loss</span>}
                        </TableCell>
                        <TableCell align="right">{r.count}</TableCell>
                        <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(r.value)}{r.missing ? "*" : ""}</TableCell>
                        <TableCell align="right" className="pxl-datatable__td--nowrap">{r.loss ? formatPct(lossValue ? (r.value / lossValue) * 100 : 0) : "—"}</TableCell>
                      </TableRow>
                    ),
                  }))}
                />
              </DetailSection>
              <DetailSection title="Items lost">
                {lossList.length === 0 ? (
                  <EmptyState inline title="No loss" description="Stock taken out in this range was corrections only." />
                ) : (
                  <PagedTable
                    columns={[
                      { label: "Item", sort: "text" },
                      { label: "Reason", sort: "text" },
                      { label: "Qty", align: "right", sort: "number" },
                      { label: "Unit", className: "pxl-datatable__unit" },
                      { label: "Value", align: "right", sort: "number" },
                    ]}
                    rows={lossList.map((it) => ({
                      key: it.name,
                      sort: [it.name, [...it.reasons].join(", "), it.qty, null, it.missing && !it.value ? null : it.value],
                      node: (
                        <TableRow key={it.name}>
                          <TableCell>
                            {it.name}
                            <span className="pxl-datatable__sub" style={{ display: "block" }}>{it.category}</span>
                          </TableCell>
                          <TableCell>{[...it.reasons].join(", ")}</TableCell>
                          <TableCell align="right" className="pxl-datatable__td--nowrap">
                            <Qty value={it.qty} unit={it.unit} bare />
                          </TableCell>
                          <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{it.unit}</TableCell>
                          <TableCell align="right" className="pxl-datatable__td--nowrap">{it.missing && !it.value ? "—" : `${formatRp(it.value)}${it.missing ? "*" : ""}`}</TableCell>
                        </TableRow>
                      ),
                    }))}
                  />
                )}
              </DetailSection>
            </>
          )
        ) : varianceList.length === 0 ? (
          <EmptyState inline title="No variance" description="No completed stock count with a difference in this range." />
        ) : (
          <PagedTable
            columns={[
              { label: "Item", sort: "text" },
              { label: "System", align: "right", sort: "number" },
              { label: "Counted", align: "right", sort: "number" },
              { label: "Difference", align: "right", sort: "number" },
              { label: "Unit", className: "pxl-datatable__unit" },
              { label: "Value", align: "right", sort: "number" },
              { label: "Last counted", sort: "date" },
            ]}
            rows={varianceList.map((v) => ({
              key: v.name,
              sort: [v.name, v.system, v.counted, v.counted - v.system, null, v.missing ? null : v.value, v.last],
              node: (
                <TableRow key={v.name}>
                  <TableCell>
                    {v.name}
                    <span className="pxl-datatable__sub" style={{ display: "block" }}>{v.category}</span>
                  </TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap"><Qty value={v.system} unit={v.unit} bare /></TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap"><Qty value={v.counted} unit={v.unit} bare /></TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap"><Qty value={v.counted - v.system} unit={v.unit} bare /></TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{v.unit}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{v.missing ? "—" : formatRp(v.value)}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{formatDate(v.last)}</TableCell>
                </TableRow>
              ),
            }))}
          />
        )}
      </DetailBody>
    </Page>
  );
}
