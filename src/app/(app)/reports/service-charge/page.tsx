import { Suspense } from "react";
import { PagedTable } from "@/components/shared/paged-table";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import {
  DetailBody,
  DetailSection,
  EmptyState,
  Page,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/pixel";
import { formatRp, formatDate } from "@/lib/format";
import { ReportDateFilter } from "@/components/reports/report-date-filter";
import { ReportFigures } from "@/components/reports/report-figures";
import { ReportDailyChart } from "@/components/reports/report-daily-chart";

export const dynamic = "force-dynamic";

const TITLE = "Service charge report";
const CRUMBS = [{ label: "Reports", href: "/reports" }];

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}
function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default async function ServiceChargeReportPage({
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

  const sp = await searchParams;
  const from = sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from) ? sp.from : isoDaysAgo(29);
  const to = sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to) ? sp.to : todayIso();

  const supabase = await createClient();
  const { data } = await supabase
    .from("sales_entries")
    .select("entry_date, service_charge, net_sales")
    .gte("entry_date", from)
    .lte("entry_date", to)
    .order("entry_date");
  const entries = (data ?? []) as { entry_date: string; service_charge: number; net_sales: number }[];

  // Group by day.
  const byDay = new Map<string, { sc: number; entries: number }>();
  let totalSc = 0;
  for (const e of entries) {
    totalSc += Number(e.service_charge);
    const cur = byDay.get(e.entry_date) ?? { sc: 0, entries: 0 };
    cur.sc += Number(e.service_charge);
    cur.entries += 1;
    byDay.set(e.entry_date, cur);
  }
  const days = [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  return (
    <Page title={TITLE} breadcrumb={CRUMBS}>
      <DetailBody>
        <Suspense fallback={null}>
          <ReportDateFilter from={from} to={to} />
        </Suspense>

        <ReportFigures
          figures={[
            { label: "Total service charge", value: formatRp(totalSc) },
            { label: "Days with sales", value: String(byDay.size) },
            { label: "Entries", value: String(entries.length) },
          ]}
        />

        {days.length > 1 && (
          <ReportDailyChart
            title="Service charge by day"
            days={[...days].reverse().map(([date, d]) => ({ date, value: d.sc }))}
          />
        )}

        <DetailSection title="By day">
          {days.length === 0 ? (
            <EmptyState inline title="No sales in this range" description="Try another date range." />
          ) : (
            <PagedTable
              packed
              head={
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Date</TableHeaderCell>
                    <TableHeaderCell align="right">Entries</TableHeaderCell>
                    <TableHeaderCell align="right">Service charge</TableHeaderCell>
                  </TableRow>
                </TableHead>
              }
              rows={days.map(([date, d]) => (
                  <TableRow key={date}>
                    <TableCell className="pxl-datatable__td--nowrap">{formatDate(date)}</TableCell>
                    <TableCell align="right">{d.entries}</TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(d.sc)}</TableCell>
                  </TableRow>
                ))}
            />
          )}
        </DetailSection>
      </DetailBody>
    </Page>
  );
}
