import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Banner, EmptyState, FilterBar, Page, Text } from "@/pixel";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { getPayrollSettingsVersions } from "@/app/actions/payroll";
import { activeSettingsVersion } from "@/lib/payroll-settings";
import { getRunByAnchor } from "@/app/actions/payroll-run";
import { payrollPeriod, currentPeriodAnchor } from "@/lib/payroll";
import { formatRp, formatDate } from "@/lib/format";
import { PayrollMonthSelect, PayrollRunActions } from "@/components/employees/payroll-run-bar";
import { ExcludedCrewTable, PayrollTable, type PayrollRow } from "@/components/employees/payroll-table";

export const dynamic = "force-dynamic";

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");

export default async function PayrollPage({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const { ym: ymParam } = await searchParams;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

  const settings = activeSettingsVersion(await getPayrollSettingsVersions(), today);
  const cutoffStart = settings?.cutoff_start_day ?? 21;
  const cutoffEnd = settings?.cutoff_end_day ?? 20;

  // Anchor (end-month) from ?ym=YYYY-MM, else the current period.
  const [ty, tm, td] = today.split("-").map(Number);
  const def = currentPeriodAnchor(new Date(ty, tm - 1, td), cutoffStart, cutoffEnd);
  let anchorYear = def.year;
  let anchorMonth = def.month;
  if (ymParam && /^\d{4}-\d{2}$/.test(ymParam)) {
    const [y, m] = ymParam.split("-").map(Number);
    anchorYear = y;
    anchorMonth = m - 1;
  }
  const ym = `${anchorYear}-${pad(anchorMonth + 1)}`;

  const period = payrollPeriod(anchorYear, anchorMonth, cutoffStart, cutoffEnd);

  // Month options: 14 months back through current period.
  const monthOptions = Array.from({ length: 15 }, (_, i) => {
    const d = new Date(def.year, def.month - 14 + i, 1);
    return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: `${MONTH[d.getMonth()]} ${d.getFullYear()}` };
  }).reverse();

  const run = await getRunByAnchor(anchorYear, anchorMonth);

  const runActions =
    perms.create || perms.edit ? (
      <PayrollRunActions
        anchorYear={anchorYear}
        anchorMonth={anchorMonth}
        runId={run?.id ?? null}
        status={run?.status ?? null}
        sentAt={run?.sent_at ?? null}
        canCreate={perms.create}
        canEdit={perms.edit}
      />
    ) : undefined;

  // Add without View: no payroll figures, just the way to run payroll.
  if (!perms.view) {
    return (
      <Page title="Payroll" actions={runActions}>
        <NoViewState />
      </Page>
    );
  }

  const supabase = await createClient();

  const crewQ = supabase
    .from("employees")
    .select("id,name,photo_url,basic_salary,salary_unit,daily_allowance,allowances,join_date,termination_date,last_day,employment_statuses(name),job_positions(name),departments(name)")
    .is("deleted_at", null)
    .order("name");

  const [{ data: crewData }, { data: compData }, { data: fverData }, { data: adjData }, { data: attData }, { data: exData }] = await Promise.all([
    crewQ,
    supabase.from("allowances").select("id,name,type"),
    supabase.from("payroll_component_versions").select("component_id").not("formula_basis", "is", null),
    supabase.from("payroll_adjustments").select("id,employee_id,label,type,amount,allowance_id,rate_unit,per_attendance").eq("anchor_year", anchorYear).eq("anchor_month", anchorMonth).order("created_at"),
    supabase.from("attendance").select("employee_id,work_date,clock_in").gte("work_date", period.start).lte("work_date", period.end).not("clock_in", "is", null),
    supabase.from("payroll_exclusions").select("employee_id").eq("anchor_year", anchorYear).eq("anchor_month", anchorMonth),
  ]);
  const excludedIds = new Set(((exData ?? []) as { employee_id: string }[]).map((e) => e.employee_id));

  const compMeta = new Map((((compData ?? []) as { id: string; name: string; type: "earning" | "deduction" }[]).map((c) => [c.id, c])));
  const formulaSet = new Set(((fverData ?? []) as { component_id: string }[]).map((v) => v.component_id));
  const presentByEmp = new Map<string, Set<string>>();
  for (const a of (attData ?? []) as { employee_id: string; work_date: string }[]) {
    (presentByEmp.get(a.employee_id) ?? presentByEmp.set(a.employee_id, new Set()).get(a.employee_id)!).add(a.work_date);
  }
  const adjByEmp = new Map<string, PayrollRow["adjustments"]>();
  for (const a of (adjData ?? []) as { id: string; employee_id: string; label: string; type: "earning" | "deduction"; amount: number; allowance_id: string | null; rate_unit: "day" | "week" | "month" | null; per_attendance: boolean | null }[]) {
    (adjByEmp.get(a.employee_id) ?? adjByEmp.set(a.employee_id, []).get(a.employee_id)!).push({
      id: a.id, label: a.label, type: a.type, amount: Number(a.amount),
      rateUnit: a.rate_unit ?? "month", perAttendance: !!a.per_attendance,
      isFormula: a.allowance_id ? formulaSet.has(a.allowance_id) : false,
    });
  }

  // Assignable components for the accordion's one-time "Add component" picker.
  const componentOptions = ((compData ?? []) as { id: string; name: string; type: "earning" | "deduction" }[])
    .map((c) => ({ id: c.id, name: c.name, type: c.type, isFormula: formulaSet.has(c.id) }));

  // Payslips for this run (with line items), keyed by employee.
  const payslipByEmp = new Map<string, PayrollRow["payslip"]>();
  if (run) {
    const { data: psData } = await supabase
      .from("payslips")
      .select("employee_id,present_days,working_days,day_off_days,absent_days,overtime_hours,earnings_total,deductions_total,thp,lines:payslip_lines(kind,label,detail,amount,sort)")
      .eq("run_id", run.id);
    for (const p of (psData ?? []) as unknown as (NonNullable<PayrollRow["payslip"]> & { employee_id: string; lines: (NonNullable<PayrollRow["payslip"]>["lines"][number] & { sort: number })[] })[]) {
      const lines = [...(p.lines ?? [])].sort((a, b) => a.sort - b.sort);
      payslipByEmp.set(p.employee_id, { ...p, lines });
    }
  }

  type CrewRaw = {
    id: string; name: string; photo_url: string | null; basic_salary: number | null; salary_unit: "day" | "month" | null;
    daily_allowance: number | null;
    allowances: { allowance_id: string; amount: number; rate_unit?: "day" | "week" | "month"; per_attendance?: boolean }[] | null;
    join_date: string | null; termination_date: string | null; last_day: string | null;
    employment_statuses: { name: string } | null;
    job_positions: { name: string } | null;
    departments: { name: string } | null;
  };

  const allRows: PayrollRow[] = ((crewData ?? []) as unknown as CrewRaw[])
    .filter((c) => (!c.join_date || c.join_date <= period.end) && (!c.termination_date || (c.last_day ?? c.termination_date) >= period.start))
    .map((c) => {
      const isPT = (c.employment_statuses?.name ?? "").toLowerCase().includes("part");
      const presentDays = presentByEmp.get(c.id)?.size ?? 0;
      const fixed: PayrollRow["fixed"] = [];
      const formula: PayrollRow["formula"] = [];
      for (const a of c.allowances ?? []) {
        const m = compMeta.get(a.allowance_id);
        if (!m) continue;
        if (formulaSet.has(a.allowance_id)) formula.push({ name: m.name, type: m.type });
        else if (a.amount) fixed.push({ name: m.name, type: m.type, amount: Number(a.amount), rateUnit: a.rate_unit ?? "month", perAttendance: !!a.per_attendance });
      }
      return {
        id: c.id, name: c.name, photoUrl: c.photo_url,
        // Under the name: job position · department.
        role: [c.job_positions?.name, c.departments?.name].filter(Boolean).join(" · ") || null, baseSalary: c.basic_salary, salaryUnit: c.salary_unit,
        fixed, formula,
        adjustments: adjByEmp.get(c.id) ?? [],
        payslip: payslipByEmp.get(c.id) ?? null,
        presentDays, isPartTime: isPT,
      };
    })
    // Part-timers only appear if they actually attended in the period.
    .filter((r) => !r.isPartTime || r.presentDays > 0 || r.payslip);
  // Crew removed from this period's payroll are listed apart, to add back.
  const rows = allRows.filter((r) => !excludedIds.has(r.id));
  const excludedRows = allRows.filter((r) => excludedIds.has(r.id));
  const canExclude = perms.edit && run?.status !== "finalized";

  const totalThp = rows.reduce((s, r) => s + (r.payslip?.thp ?? 0), 0);

  return (
    <Page
      title="Payroll"
      actions={runActions}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        <FilterBar
          left={
            <>
              <Suspense fallback={null}>
                <PayrollMonthSelect ym={ym} monthOptions={monthOptions} />
              </Suspense>
              <Text as="span" style={{ color: "var(--mp-colors-text-secondary)" }}>
                Period{" "}
                <Text as="span">
                  {formatDate(period.start)} – {formatDate(period.end)}
                </Text>
                {run && (
                  <>
                    {" "}· Payday <Text as="span">{formatDate(run.payday)}</Text>
                  </>
                )}
              </Text>
            </>
          }
        />

        {run?.status === "draft" && (
          <Banner variant="warning" title="Preview">
            Review the figures below, then Confirm payroll. Payslips aren&rsquo;t shared with crew until confirmed.
          </Banner>
        )}
        {run?.status === "finalized" && (
          <Banner variant="success" title="Confirmed">
            {run.sent_at
              ? `Payslips sent ${formatDate(run.sent_at)}.`
              : "Payslips are visible on each crew’s profile. You can send them now."}
          </Banner>
        )}
        {!run && (
          <Banner variant="info">
            Preview below. Review each crew&rsquo;s components and add any one-time items, then Run payroll to compute.
          </Banner>
        )}

        {rows.length === 0 ? (
          <EmptyState
            inline
            title="No crew in this period"
            description={excludedRows.length ? "Every crew is removed from this payroll." : "Pick another month."}
          />
        ) : (
          <PayrollTable
            rows={rows}
            components={componentOptions}
            anchorYear={anchorYear}
            anchorMonth={anchorMonth}
            // A confirmed payroll is final: no components added or removed.
            canEdit={canExclude}
            canExclude={canExclude}
          />
        )}


        {run && rows.length > 0 && (
          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "baseline", gap: "var(--mp-spacing-2)" }}>
            <Text as="span" style={{ color: "var(--mp-colors-text-secondary)" }}>
              Total take home pay
            </Text>
            <Text as="span" size="h3" weight="semiBold">
              {formatRp(totalThp)}
            </Text>
          </div>
        )}

        {excludedRows.length > 0 && (
          <ExcludedCrewTable
            rows={excludedRows}
            anchorYear={anchorYear}
            anchorMonth={anchorMonth}
            canEdit={canExclude}
          />
        )}
      </div>
    </Page>
  );
}
