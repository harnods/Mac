"use client";

import { useState, type ReactNode } from "react";
import { PageTabs, Tabs } from "@/pixel";
import { CrewAttendancePanel } from "@/components/employees/crew-attendance-panel";
import { CrewPayslipPanel } from "@/components/employees/crew-payslip-panel";
import { CrewOvertimePanel, type CrewOvertimeRow } from "@/components/employees/crew-overtime-panel";
import { CrewTimeOffPanel, type CrewTimeOffRow } from "@/components/employees/crew-time-off-panel";
import type { Payslip, PayslipLine, PayrollRun, TimeOffAdjustment, TimeOffPolicy } from "@/lib/supabase/types";

type PayslipWithDetail = Payslip & { run: PayrollRun; lines: PayslipLine[] };

type Tab = "profile" | "attendance" | "overtime" | "time-off" | "payroll";

const TABS: { value: Tab; label: string }[] = [
  { value: "profile", label: "Crew profile" },
  { value: "attendance", label: "Attendance" },
  { value: "overtime", label: "Overtime" },
  { value: "time-off", label: "Time off" },
  { value: "payroll", label: "Payroll" },
];

/** The crew detail's tabs (details-page-format.md § C): the profile, then the related records. */
export function EmployeeDetailTabs({
  children,
  employeeId,
  joinDate = null,
  stopDate = null,
  cutoffStartDay,
  cutoffEndDay,
  lateGraceMinutes,
  lateToleranceDirection,
  earlyLeaveGraceMinutes,
  today,
  shifts = [],
  canEdit = false,
  payslips = [],
  overtime = [],
  timeOff = [],
  timeOffPolicies = [],
  timeOffAdjustments = [],
  timeOffEnabled = false,
}: {
  children: ReactNode;
  employeeId: string;
  joinDate?: string | null;
  stopDate?: string | null;
  cutoffStartDay: number;
  cutoffEndDay: number;
  lateGraceMinutes: number;
  lateToleranceDirection: "before" | "after";
  earlyLeaveGraceMinutes: number;
  today: string;
  shifts?: { id: string; name: string; start_time: string | null; end_time: string | null }[];
  canEdit?: boolean;
  payslips?: PayslipWithDetail[];
  overtime?: CrewOvertimeRow[];
  timeOff?: CrewTimeOffRow[];
  timeOffPolicies?: TimeOffPolicy[];
  timeOffAdjustments?: TimeOffAdjustment[];
  /** The business has the Time off module on. */
  timeOffEnabled?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("profile");

  return (
    <div>
      <PageTabs>
        <Tabs hasBorder={false} items={timeOffEnabled ? TABS : TABS.filter((t) => t.value !== "time-off")} value={tab} onChange={(v) => setTab(v as Tab)} />
      </PageTabs>

      {tab === "profile" ? (
        children
      ) : tab === "attendance" ? (
        <CrewAttendancePanel
          employeeId={employeeId}
          joinDate={joinDate}
          stopDate={stopDate}
          cutoffStartDay={cutoffStartDay}
          cutoffEndDay={cutoffEndDay}
          lateGraceMinutes={lateGraceMinutes}
          lateToleranceDirection={lateToleranceDirection}
          earlyLeaveGraceMinutes={earlyLeaveGraceMinutes}
          today={today}
          shifts={shifts}
          canEdit={canEdit}
        />
      ) : tab === "overtime" ? (
        <CrewOvertimePanel overtime={overtime} />
      ) : tab === "payroll" ? (
        <CrewPayslipPanel employeeId={employeeId} payslips={payslips} />
      ) : (
        <CrewTimeOffPanel
          timeOff={timeOff}
          adjustments={timeOffAdjustments}
          policies={timeOffPolicies}
          crew={{ id: employeeId, join_date: joinDate }}
          today={today}
        />
      )}
    </div>
  );
}
