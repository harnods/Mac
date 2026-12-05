import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { formatDate, formatRp } from "@/lib/format";
import { addDays, changeNote, previousRange, reportRange } from "@/lib/reports";
import { loadEntries } from "@/lib/report-data";
import { PagedTable } from "@/components/shared/paged-table";
import { ReportDateFilter } from "@/components/reports/report-date-filter";
import { ReportFigures } from "@/components/reports/report-figures";
import { ReportDailyChart } from "@/components/reports/report-daily-chart";
import { Chart, DetailBody, DetailSection, EmptyState, Page, TableCell, TableRow } from "@/pixel";

export const dynamic = "force-dynamic";

const TITLE = "Sales trend";
const CRUMBS = [{ label: "Reports", href: "/reports" }];
// One measure, so one colour for every bar (the palette is for separate series).
const ONE_COLOR = "var(--mp-colors-chart-cat01-bold)";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

type Group = "day" | "week" | "month";

/** Monday = 0 … Sunday = 6. */
function weekday(iso: string): number {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}
function periodKey(iso: string, group: Group): string {
  if (group === "month") return iso.slice(0, 7);
  if (group === "week") return addDays(iso, -weekday(iso));
  return iso;
}
function periodLabel(key: string, group: Group): string {
  if (group === "month") {
    const [y, m] = key.split("-").map(Number);
    return `${MONTHS[m - 1]} ${y}`;
  }
  if (group === "week") return `Week of ${formatDate(key)}`;
  return formatDate(key);
}

/**
 * Sales over time: net sales per day, week or month against the period
 * before, and which days of the week sell best.
 */
export default async function SalesTrendPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; period?: string; group?: string }> }) {
  const profile = await getCurrentProfile();
  if (!can(profile, P.SALES_READ)) {
    return (
      <Page title={TITLE} breadcrumb={CRUMBS}>
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const sp = await searchParams;
  const range = reportRange(sp, "trend");
  const { from, to } = range;
  const group: Group = sp.group === "day" || sp.group === "month" ? sp.group : "week";
  const prev = previousRange(from, to);
  const supabase = await createClient();
  const [entries, prevEntries] = await Promise.all([loadEntries(supabase, from, to), loadEntries(supabase, prev.from, prev.to)]);

  const net = entries.reduce((s, e) => s + e.net_sales, 0);
  const netBefore = prevEntries.reduce((s, e) => s + e.net_sales, 0);

  // Per day first: several entries (shifts) can fall on one day.
  const byDay = new Map<string, { gross: number; discount: number; sc: number; tax: number; net: number }>();
  for (const e of entries) {
    const d = byDay.get(e.entry_date) ?? { gross: 0, discount: 0, sc: 0, tax: 0, net: 0 };
    d.gross += e.gross_sales;
    d.discount += e.total_discount;
    d.sc += e.service_charge;
    d.tax += e.tax_total;
    d.net += e.net_sales;
    byDay.set(e.entry_date, d);
  }
  const salesDays = byDay.size;
  const best = [...byDay.entries()].sort((a, b) => b[1].net - a[1].net)[0];

  const periods = new Map<string, { days: number; gross: number; discount: number; sc: number; tax: number; net: number }>();
  for (const [day, d] of byDay) {
    const k = periodKey(day, group);
    const p = periods.get(k) ?? { days: 0, gross: 0, discount: 0, sc: 0, tax: 0, net: 0 };
    p.days += 1;
    p.gross += d.gross;
    p.discount += d.discount;
    p.sc += d.sc;
    p.tax += d.tax;
    p.net += d.net;
    periods.set(k, p);
  }
  const periodList = [...periods.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  const dow = WEEKDAYS.map(() => ({ days: 0, net: 0 }));
  for (const [day, d] of byDay) {
    const w = dow[weekday(day)];
    w.days += 1;
    w.net += d.net;
  }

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
                  { value: "day", label: "Per day" },
                  { value: "week", label: "Per week" },
                  { value: "month", label: "Per month" },
                ],
              },
            ]}
          />
        </Suspense>

        <ReportFigures
          figures={[
            { label: "Net sales", value: formatRp(net), note: changeNote(net, netBefore) },
            { label: "Average per sales day", value: formatRp(salesDays ? net / salesDays : 0) },
            { label: "Sales days", value: String(salesDays) },
            { label: "Best day", value: best ? formatRp(best[1].net) : "—", note: best ? formatDate(best[0]) : undefined },
          ]}
        />

        {entries.length === 0 ? (
          <EmptyState inline title="No sales in this range" description="Try another date range." />
        ) : (
          <>
            {periodList.length > 1 && (
              <ReportDailyChart
                title={`Net sales ${group === "day" ? "by day" : group === "week" ? "by week" : "by month"}`}
                days={periodList.map(([k, p]) => ({ date: group === "month" ? `${k}-01` : k, value: p.net }))}
              />
            )}

            <DetailSection title={group === "day" ? "Days" : group === "week" ? "Weeks" : "Months"}>
              <PagedTable
                columns={[
                  { label: "Period", sort: "date" },
                  { label: "Sales days", align: "right", sort: "number" },
                  { label: "Gross sales", align: "right", sort: "number" },
                  { label: "Discount", align: "right", sort: "number" },
                  { label: "Service charge", align: "right", sort: "number" },
                  { label: "Tax", align: "right", sort: "number" },
                  { label: "Net sales", align: "right", sort: "number" },
                  { label: "Per day", align: "right", sort: "number" },
                ]}
                rows={[...periodList].reverse().map(([k, p]) => ({
                  key: k,
                  sort: [group === "month" ? `${k}-01` : k, p.days, p.gross, p.discount, p.sc, p.tax, p.net, p.days ? p.net / p.days : 0],
                  node: (
                    <TableRow key={k}>
                      <TableCell className="pxl-datatable__td--nowrap">{periodLabel(k, group)}</TableCell>
                      <TableCell align="right">{p.days}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(p.gross)}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{p.discount ? `−${formatRp(p.discount)}` : "—"}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(p.sc)}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(p.tax)}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(p.net)}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(p.days ? p.net / p.days : 0)}</TableCell>
                    </TableRow>
                  ),
                }))}
              />
            </DetailSection>

            <DetailSection title="By day of the week">
              <Chart title="Average net sales per day" data={WEEKDAYS.map((w, i) => ({ label: w.slice(0, 3), value: Math.round(dow[i].days ? dow[i].net / dow[i].days : 0), color: ONE_COLOR }))} />
              <PagedTable
                columns={[
                  { label: "Day", sort: "number" },
                  { label: "Sales days", align: "right", sort: "number" },
                  { label: "Net sales", align: "right", sort: "number" },
                  { label: "Average per day", align: "right", sort: "number" },
                ]}
                rows={WEEKDAYS.map((w, i) => ({
                  key: w,
                  // Day sorts by its place in the week (Monday first), not alphabetically.
                  sort: [i, dow[i].days, dow[i].net, dow[i].days ? dow[i].net / dow[i].days : 0],
                  node: (
                    <TableRow key={w}>
                      <TableCell>{w}</TableCell>
                      <TableCell align="right">{dow[i].days}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(dow[i].net)}</TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(dow[i].days ? dow[i].net / dow[i].days : 0)}</TableCell>
                    </TableRow>
                  ),
                }))}
              />
            </DetailSection>
          </>
        )}
      </DetailBody>
    </Page>
  );
}
