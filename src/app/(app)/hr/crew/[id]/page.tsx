import { notFound, redirect } from "next/navigation";
import { getTimeOffAdjustments, getTimeOffPolicies } from "@/app/actions/time-off";
import type { CrewTimeOffRow } from "@/components/employees/crew-time-off-panel";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { hasModule } from "@/lib/modules";
import { can, modulePerms, P } from "@/lib/permissions";
import { Avatar, Badge, DetailBody, DetailSection, InfoList, Page, Tag, Text, TextLink, badgeColor } from "@/pixel";
import { formatDate, formatDateTime, formatRp, updaterName, yearsSince, durationSince } from "@/lib/format";
import { EmployeeDetailActions } from "@/components/employees/employee-detail-actions";
import { CrewLoginButton } from "@/components/employees/crew-login-button";
import { CompensationSection } from "@/components/employees/compensation-section";
import { EmployeeDetailTabs } from "@/components/employees/employee-detail-tabs";
import { CrewSwitcher } from "@/components/employees/crew-switcher";
import { crewStatus } from "@/lib/crew-status";
import { getPayrollSettings } from "@/app/actions/payroll";
import { getAttendanceSettings } from "@/app/actions/attendance";
import { getCrewPayslips } from "@/app/actions/payroll-run";
import { waLink } from "@/lib/phone";
import type { EmployeeWithRelations } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

const GENDER_LABEL: Record<string, string> = {
  male: "Male",
  female: "Female",
};

const secondary = { color: "var(--mp-colors-text-secondary)" };

/** Masked salary for viewers without the compensation permission. */
const COMP_DOTS = (
  <Text as="span" style={{ ...secondary, letterSpacing: "0.2em" }}>
    ••••••
  </Text>
);

/** A value followed by a secondary note, e.g. "12 Jan 1998 · 27 years old". */
function WithNote({ value, note }: { value: string; note: string }) {
  return (
    <Text as="span">
      {value} <span style={secondary}>· {note}</span>
    </Text>
  );
}

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  // Add without View: no crew details, back to the list (and its Add button).
  if (!perms.view && perms.create) redirect("/hr/crew");
  const supabase = await createClient();
  // Compensation is sensitive: only the account owner (super admin), or a role
  // explicitly granted the permission, may see the real figures. Others get dots.
  const canViewCompensation = !!profile?.is_owner || can(profile, P.EMPLOYEES_COMPENSATION);
  const [payroll, attendanceSettings] = await Promise.all([getPayrollSettings(), getAttendanceSettings()]);
  const cutoffStartDay = payroll?.cutoff_start_day ?? 21;
  const cutoffEndDay = payroll?.cutoff_end_day ?? 20;
  const lateGraceMinutes = attendanceSettings?.late_grace_minutes ?? 0;
  const lateToleranceDirection = attendanceSettings?.late_tolerance_direction ?? "after";
  const earlyLeaveGraceMinutes = attendanceSettings?.early_leave_grace_minutes ?? 0;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

  const { data: shiftRows } = await supabase
    .from("shifts")
    .select("id,name,start_time,end_time")
    .order("start_time", { nullsFirst: true });
  const shifts = (shiftRows ?? []) as { id: string; name: string; start_time: string | null; end_time: string | null }[];

  const [{ data: allowancesData }, { data: formulaVers }] = await Promise.all([
    supabase.from("allowances").select("id,name,type"),
    supabase.from("payroll_component_versions").select("component_id").not("formula_basis", "is", null),
  ]);
  const allowanceMeta = (aid: string) =>
    (allowancesData ?? []).find((a) => a.id === aid) as { id: string; name: string; type: "earning" | "deduction" } | undefined;
  const formulaIds = new Set(((formulaVers ?? []) as { component_id: string }[]).map((v) => v.component_id));
  const UNIT_LABEL: Record<string, string> = { day: "/day", week: "/week", month: "/month" };

  const { data, error } = await supabase
    .from("employees")
    .select(
      "*, departments(id,name), job_positions(id,name), job_levels(id,name), employment_statuses(id,name), updater:profiles!updated_by(full_name,email), mac_user:profiles!user_id(id,email,role,is_owner)"
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !data) notFound();
  const emp = data as EmployeeWithRelations;
  const isResigned = !!emp.termination_date;
  const salaryUnit = emp.salary_unit === "day" ? "per day" : "per month";
  const payslips = canViewCompensation ? await getCrewPayslips(id) : [];

  // Crew list for the title switcher. Default view shows active;
  // searching in the dropdown spans inactive/resigned too.
  const switcherQ = supabase
    .from("employees")
    .select("id,name,active,termination_date,last_day")
    .is("deleted_at", null)
    .order("name");
  const { data: switcherData } = await switcherQ;
  const crewOptions = ((switcherData ?? []) as { id: string; name: string; active: boolean | null; termination_date: string | null; last_day: string | null }[]).map((c) => ({
    id: c.id,
    name: c.name,
    status: (c.termination_date || c.last_day ? "resigned" : c.active === false ? "inactive" : "active") as "active" | "inactive" | "resigned",
  }));
  const { data: overtimeData } = await supabase
    .from("overtime_requests")
    .select("id,work_date,clock_in,clock_out,break_minutes,hours,reason_in,reason_out,reason,status")
    .eq("employee_id", id)
    .order("work_date", { ascending: false });
  const overtime = (overtimeData ?? []).map((o) => ({ ...o, hours: Number(o.hours) || 0 })) as {
    id: string; work_date: string; clock_in: string | null; clock_out: string | null;
    break_minutes: number; hours: number; reason_in: string | null; reason_out: string | null;
    reason: string | null; status: "pending" | "approved" | "rejected";
  }[];
  const timeOffEnabled = hasModule(profile?.modules, "time_off");
  const [{ data: timeOffData }, timeOffPolicies, timeOffAdjustments] = timeOffEnabled
    ? await Promise.all([
        supabase
          .from("time_off_requests")
          .select("id,policy_id,start_date,end_date,days,half_day,reason,status")
          .eq("employee_id", id)
          .order("start_date", { ascending: false }),
        getTimeOffPolicies(),
        getTimeOffAdjustments({ employeeId: id }),
      ])
    : [{ data: [] }, [], []];
  const timeOff = (timeOffData ?? []).map((r) => ({ ...r, days: Number(r.days) || 0 })) as CrewTimeOffRow[];
  const status = crewStatus(emp);

  return (
    <Page
      title={emp.name}
      breadcrumb={[{ label: "Crew", href: "/hr/crew" }]}
      leading={<Avatar src={emp.photo_url ?? undefined} alt={emp.name} fallback={emp.name} size="lg" />}
      titleAdornment={
        // No badge in the page title (owner): the status is in Employment info.
        <CrewSwitcher currentId={id} crew={crewOptions} />
      }
      actions={
        perms.edit || perms.delete ? (
          <EmployeeDetailActions
            id={id}
            name={emp.name}
            canEdit={perms.edit}
            canDelete={perms.delete}
            active={emp.active}
            terminationDate={emp.termination_date}
            lastDay={emp.last_day}
          />
        ) : undefined
      }
    >
      {/* Tabs — Crew profile holds the detail content; the rest are related records */}
      <EmployeeDetailTabs
        employeeId={id}
        joinDate={emp.join_date}
        stopDate={[emp.inactive_date, emp.last_day, emp.termination_date].filter(Boolean).sort()[0] ?? null}
        cutoffStartDay={cutoffStartDay}
        cutoffEndDay={cutoffEndDay}
        lateGraceMinutes={lateGraceMinutes}
        lateToleranceDirection={lateToleranceDirection}
        earlyLeaveGraceMinutes={earlyLeaveGraceMinutes}
        today={today}
        shifts={shifts}
        canEdit={perms.edit}
        payslips={payslips}
        overtime={overtime}
        timeOff={timeOff}
        timeOffPolicies={timeOffPolicies}
        timeOffAdjustments={timeOffAdjustments}
        timeOffEnabled={timeOffEnabled}
      >
        <div style={{ maxWidth: "var(--form-max-width)" }}>
          <DetailBody>
            <DetailSection title="Employee info">
              <InfoList
                rows={[
                  { label: "Name", value: emp.name },
                  { label: "Email", value: emp.email },
                  {
                    label: "WhatsApp no",
                    value: emp.phone ? (
                      <TextLink
                        href={waLink(emp.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {emp.phone}
                      </TextLink>
                    ) : null,
                  },
                  {
                    label: "Birthdate",
                    value: emp.birthdate ? (
                      <WithNote value={formatDate(emp.birthdate)} note={`${yearsSince(emp.birthdate)} years old`} />
                    ) : null,
                  },
                  { label: "NIK", value: emp.nik },
                  { label: "Gender", value: emp.gender ? GENDER_LABEL[emp.gender] : null },
                  {
                    label: "Address",
                    value: emp.address ? <span style={{ whiteSpace: "pre-wrap" }}>{emp.address}</span> : null,
                  },
                ]}
              />
            </DetailSection>

            <DetailSection title="Employment info">
              <InfoList
                rows={[
                  { label: "Status", value: <Badge color={badgeColor(status.key)}>{status.label}</Badge> },
                  {
                    label: "Join date",
                    value: emp.join_date ? (
                      <WithNote
                        value={formatDate(emp.join_date)}
                        note={durationSince(emp.join_date, emp.last_day ?? emp.termination_date)}
                      />
                    ) : null,
                  },
                  {
                    label: "Termination date",
                    value: emp.termination_date ? formatDate(emp.termination_date) : null,
                    hidden: !isResigned,
                  },
                  { label: "Last day", value: emp.last_day ? formatDate(emp.last_day) : null, hidden: !isResigned },
                  { label: "Department", value: emp.departments?.name },
                  { label: "Job position", value: emp.job_positions?.name },
                  { label: "Job level", value: emp.job_levels?.name },
                  { label: "Employment status", value: emp.employment_statuses?.name },
                ]}
              />
            </DetailSection>

            <DetailSection title="Crew login">
              <InfoList
                rows={[
                  {
                    label: "Login email",
                    value:
                      perms.edit && !emp.mac_user?.is_owner ? (
                        // The email, then the link to change it right under it.
                        <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "var(--mp-spacing-1)" }}>
                          <span>{emp.mac_user?.email ?? "—"}</span>
                          <CrewLoginButton employeeId={id} currentEmail={emp.mac_user?.email ?? null} />
                        </span>
                      ) : (
                        emp.mac_user?.email ?? null
                      ),
                  },
                ]}
              />
            </DetailSection>

            <DetailSection title="Bank info">
              <InfoList
                rows={[
                  { label: "Bank name", value: emp.bank_name },
                  { label: "Bank account number", value: emp.bank_account_no },
                  { label: "Account holder name", value: emp.account_holder_name },
                ]}
              />
            </DetailSection>

            {/* Compensation — sensitive; masked behind an eye toggle, and only for authorized viewers */}
            {canViewCompensation ? (
              <CompensationSection
                basicSalary={emp.basic_salary != null ? `${formatRp(emp.basic_salary)} ${salaryUnit}` : null}
                allowances={(emp.allowances ?? []).map((a) => {
                  const meta = allowanceMeta(a.allowance_id);
                  const name = meta?.name ?? "Component";
                  const isDeduction = meta?.type === "deduction";
                  if (formulaIds.has(a.allowance_id)) {
                    return { name, amount: "Auto (formula)", deduction: isDeduction };
                  }
                  const unit = a.rate_unit ?? "month";
                  const perAtt = unit === "day" && a.per_attendance ? " · per attendance" : "";
                  return { name, amount: `${formatRp(a.amount)} ${UNIT_LABEL[unit] ?? "/month"}${perAtt}`, deduction: isDeduction };
                })}
              />
            ) : (
              <DetailSection title="Compensation" actions={<Tag>Restricted</Tag>}>
                <InfoList
                  rows={[
                    { label: "Basic salary", value: COMP_DOTS },
                    { label: "Payroll components", value: COMP_DOTS },
                  ]}
                />
              </DetailSection>
            )}

            <Text size="body-small" style={secondary}>
              Last updated by {updaterName(emp.updater)} at {formatDateTime(emp.updated_at)}
            </Text>
          </DetailBody>
        </div>
      </EmployeeDetailTabs>
    </Page>
  );
}
