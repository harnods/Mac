import { createClient } from "@/lib/supabase/server";
import { PagedTable } from "@/components/shared/paged-table";
import { Suspense } from "react";
import {
  ContentList,
  DetailBody,
  DetailSection,
  EmptyState,
  FilterBar,
  Page,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
} from "@/pixel";
import { ReportYearFilter } from "@/components/employees/report-year-filter";
import { TurnoverTrendChart } from "@/components/employees/turnover-trend-chart";
import { turnoverForYear, leaversInYear, formatPercent, type TurnoverEmployee } from "@/lib/turnover";
import { formatDate, durationSince } from "@/lib/format";
import { CrewAvatarName } from "@/components/shared/crew-name";

export const dynamic = "force-dynamic";

/** A summary figure: label, the number, and a small secondary note. */
function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <ContentList label={label}>
      <Text as="span" size="h2" weight="semiBold" style={{ display: "block" }}>
        {value}
      </Text>
      {hint && (
        <Text as="span" size="body-small" style={{ display: "block", color: "var(--mp-colors-text-secondary)" }}>
          {hint}
        </Text>
      )}
    </ContentList>
  );
}

export default async function TurnoverReportPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const { year: rawYear } = await searchParams;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const currentYear = Number(today.slice(0, 4));

  const supabase = await createClient();
  const empQuery = supabase
    .from("employees")
    .select("id,name,photo_url,join_date,termination_date,last_day,active,departments(name)")
    .is("deleted_at", null);
  const { data } = await empQuery;

  const emps: TurnoverEmployee[] = (data ?? []).map((e) => {
    const r = e as unknown as {
      id: string; name: string; photo_url: string | null; join_date: string | null;
      termination_date: string | null; last_day: string | null; active: boolean;
      departments: { name: string } | null;
    };
    return {
      id: r.id,
      name: r.name,
      photo_url: r.photo_url,
      department: r.departments?.name ?? null,
      join_date: r.join_date,
      leave_date: r.last_day ?? r.termination_date ?? null,
      active: r.active,
    };
  });

  // Years present in the data (join or leave), plus the current year.
  const yearsSet = new Set<number>([currentYear]);
  for (const e of emps) {
    if (e.join_date) yearsSet.add(Number(e.join_date.slice(0, 4)));
    if (e.leave_date) yearsSet.add(Number(e.leave_date.slice(0, 4)));
  }
  const years = [...yearsSet].sort((a, b) => b - a);
  const year = rawYear && years.includes(Number(rawYear)) ? Number(rawYear) : currentYear;

  const summary = turnoverForYear(emps, year, today);
  const leavers = leaversInYear(emps, year);

  return (
    <Page title="Turnover report">
      <DetailBody>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
          <FilterBar
            left={
              <Suspense fallback={null}>
                <ReportYearFilter years={years} value={year} />
              </Suspense>
            }
          />
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(var(--mp-spacing-40), 1fr))",
              gap: "var(--mp-spacing-6)",
            }}
          >
            <Stat label="Active crew" value={summary.activeNow} hint="As of today" />
            <Stat label="Joined" value={summary.joined} hint={`In ${year}`} />
            <Stat label="Left" value={summary.left} hint={`In ${year}`} />
            <Stat label="Turnover rate" value={formatPercent(summary.turnover)} hint={`${year}, of avg headcount`} />
          </div>
        </div>

        <DetailSection title="Monthly breakdown">
          {summary.months.length === 0 ? (
            <EmptyState inline title={`No data for ${year} yet`} description="Pick another year." />
          ) : (
            <>
              <TurnoverTrendChart data={summary.months.map((m) => ({ label: m.label, end: m.end }))} />
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Month</TableHeaderCell>
                    <TableHeaderCell align="right">Start</TableHeaderCell>
                    <TableHeaderCell align="right">Joined</TableHeaderCell>
                    <TableHeaderCell align="right">Left</TableHeaderCell>
                    <TableHeaderCell align="right">End</TableHeaderCell>
                    <TableHeaderCell align="right">Turnover</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {summary.months.map((m) => (
                    <TableRow key={m.label}>
                      <TableCell>{m.label}</TableCell>
                      <TableCell align="right">{m.start}</TableCell>
                      <TableCell align="right">
                        {m.joined ? (
                          <Text as="span" style={{ color: "var(--mp-colors-text-success)" }}>
                            +{m.joined}
                          </Text>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell align="right">
                        {m.left ? (
                          <Text as="span" style={{ color: "var(--mp-colors-text-danger)" }}>
                            −{m.left}
                          </Text>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell align="right">{m.end}</TableCell>
                      <TableCell align="right">{formatPercent(m.turnover)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </>
          )}
        </DetailSection>

        <DetailSection title={`Leavers in ${year}`}>
          {leavers.length === 0 ? (
            <EmptyState inline title={`No leavers in ${year}`} />
          ) : (
            <PagedTable
              head={
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Name</TableHeaderCell>
                    <TableHeaderCell>Department</TableHeaderCell>
                    <TableHeaderCell>Join date</TableHeaderCell>
                    <TableHeaderCell>Last day</TableHeaderCell>
                    <TableHeaderCell>Tenure</TableHeaderCell>
                  </TableRow>
                </TableHead>
              }
              rows={leavers.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="pxl-datatable__td--nowrap">
                      <CrewAvatarName id={e.id} name={e.name} photoUrl={e.photo_url} />
                    </TableCell>
                    <TableCell>{e.department ?? "—"}</TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">
                      {e.join_date ? formatDate(e.join_date) : "—"}
                    </TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">
                      {e.leave_date ? formatDate(e.leave_date) : "—"}
                    </TableCell>
                    <TableCell>{e.join_date && e.leave_date ? durationSince(e.join_date, e.leave_date) : "—"}</TableCell>
                  </TableRow>
                ))}
            />
          )}
        </DetailSection>
      </DetailBody>
    </Page>
  );
}
