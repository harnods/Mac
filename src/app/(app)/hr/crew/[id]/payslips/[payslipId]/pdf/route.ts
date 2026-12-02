import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { buildPayslipPdf } from "@/lib/payslip-pdf";
import type { Payslip, PayslipLine, PayrollRun } from "@/lib/supabase/types";

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Row = Payslip & {
  run: PayrollRun;
  lines: PayslipLine[];
  employee: {
    name: string;
    bank_name: string | null;
    bank_account_no: string | null;
    job_position: { name: string } | null;
    department: { name: string } | null;
  } | null;
};

/**
 * A crew's payslip for one period as a PDF download. Same access as the crew
 * detail's Payroll tab: the compensation permission (or the owner), and only
 * finalized runs.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string; payslipId: string }> }) {
  const { id, payslipId } = await ctx.params;
  const profile = await getCurrentProfile();
  if (!profile) return new Response("Not authenticated", { status: 401 });
  if (!(profile.is_owner || can(profile, P.EMPLOYEES_COMPENSATION))) return new Response("No permission", { status: 403 });

  const supabase = await createClient();
  const { data } = await supabase
    .from("payslips")
    .select(
      "*, run:payroll_runs(*), lines:payslip_lines(*), employee:employees(name,bank_name,bank_account_no,job_position:job_positions(name),department:departments(name))",
    )
    .eq("id", payslipId)
    .eq("employee_id", id)
    .maybeSingle();
  const slip = data as unknown as Row | null;
  if (!slip || slip.run?.status !== "finalized") return new Response("Payslip not found", { status: 404 });

  const lines = [...(slip.lines ?? [])].sort((a, b) => a.sort - b.sort);
  const pick = (kind: string) =>
    lines.filter((l) => l.kind === kind).map((l) => ({ label: l.label, detail: l.detail, amount: Number(l.amount) }));
  const e = slip.employee;
  const periodLabel = `${MONTH[slip.run.anchor_month]} ${slip.run.anchor_year}`;

  const bytes = await buildPayslipPdf({
    company: "Machimoto Cafe",
    periodLabel,
    periodStart: slip.run.period_start,
    periodEnd: slip.run.period_end,
    payday: slip.run.payday,
    crew: {
      name: e?.name ?? "-",
      position: e?.job_position?.name ?? null,
      department: e?.department?.name ?? null,
      bank: e?.bank_account_no ? [e.bank_name, e.bank_account_no].filter(Boolean).join(" ") : null,
    },
    presentDays: slip.present_days,
    workingDays: slip.working_days,
    dayOffDays: slip.day_off_days,
    overtimeHours: Number(slip.overtime_hours),
    earnings: pick("earning"),
    deductions: pick("deduction"),
    earningsTotal: Number(slip.earnings_total),
    deductionsTotal: Number(slip.deductions_total),
    thp: Number(slip.thp),
  });

  const file = `Payslip ${e?.name ?? "crew"} ${periodLabel}.pdf`.replace(/[^\w .-]/g, "");
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${file}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
