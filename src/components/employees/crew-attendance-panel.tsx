"use client";

import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import {
  Badge,
  Button,
  Icon,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Tooltip,
  badgeColor,
} from "@/pixel";
import { Pencil } from "@/pixel/icons";
import { ShiftEditDialog } from "@/components/employees/shift-edit-dialog";
import { getEmployeeAttendance, assignAttendanceShift } from "@/app/actions/attendance";
import { payrollPeriod, currentPeriodAnchor } from "@/lib/payroll";
import { ordinal } from "@/lib/payroll-settings";
import { attendanceStatuses, workDurationMinutes, formatMinutes, formatTime } from "@/lib/attendance";
import { formatWeekdayDate } from "@/lib/format";
import type { AttendanceWithRelations } from "@/lib/supabase/types";

const STATUS_LABEL: Record<string, string> = {
  present: "Present",
  late: "Late",
  "early-leave": "Early leave",
};

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Mandatory days off every crew gets per payroll period (subtracted from the
 *  calendar days to get working days). */
const MANDATORY_DAYS_OFF = 4;

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function parseISO(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return { y, m: m - 1, d };
}
function toISO(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** Every calendar day from start to end (inclusive), as YYYY-MM-DD. */
function eachDay(startISO: string, endISO: string) {
  const s = parseISO(startISO);
  const e = parseISO(endISO);
  const cur = new Date(s.y, s.m, s.d);
  const end = new Date(e.y, e.m, e.d);
  const out: string[] = [];
  while (cur <= end) {
    out.push(toISO(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

export function CrewAttendancePanel({
  employeeId,
  joinDate = null,
  stopDate = null,
  cutoffStartDay,
  cutoffEndDay,
  lateGraceMinutes = 0,
  lateToleranceDirection = "after",
  earlyLeaveGraceMinutes = 0,
  today,
  shifts = [],
  canEdit = false,
}: {
  employeeId: string;
  joinDate?: string | null;
  stopDate?: string | null;
  cutoffStartDay: number;
  cutoffEndDay: number;
  lateGraceMinutes?: number;
  lateToleranceDirection?: "before" | "after";
  earlyLeaveGraceMinutes?: number;
  today: string;
  shifts?: { id: string; name: string; start_time: string | null; end_time: string | null }[];
  canEdit?: boolean;
}) {
  const [reloadKey, setReloadKey] = useState(0);
  const [editState, setEditState] = useState<{ day: string; shiftId: string | null } | null>(null);
  const current = useMemo(() => {
    const t = parseISO(today);
    return currentPeriodAnchor(new Date(t.y, t.m, t.d), cutoffStartDay, cutoffEndDay);
  }, [today, cutoffStartDay, cutoffEndDay]);

  const [anchorKey, setAnchorKey] = useState(`${current.year}-${pad(current.month + 1)}`);
  const [rows, setRows] = useState<AttendanceWithRelations[]>([]);
  const [pending, start] = useTransition();

  const [aY, aM] = anchorKey.split("-").map(Number);
  const period = payrollPeriod(aY, aM - 1, cutoffStartDay, cutoffEndDay);

  // Month options: 12 months back through 1 month ahead of the current period.
  const monthOptions = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const d = new Date(current.year, current.month - 12 + i, 1);
        return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: `${MONTH[d.getMonth()]} ${d.getFullYear()}` };
      }).reverse(),
    [current],
  );

  useEffect(() => {
    start(async () => {
      const data = await getEmployeeAttendance(employeeId, period.start, period.end);
      setRows(data);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId, period.start, period.end, reloadKey]);

  // Payroll-period stats shown above the table. Working days = calendar days in
  // the 21st–20th window minus the 4 mandatory days off each crew gets. The
  // rest are counted per distinct day from the actual records.
  const stats = useMemo(() => {
    const periodDays = eachDay(period.start, period.end).length;
    const workingDays = Math.max(0, periodDays - MANDATORY_DAYS_OFF);
    const present = new Set<string>();
    const dayOff = new Set<string>();
    const late = new Set<string>();
    const early = new Set<string>();
    const onTime = new Set<string>();
    const byDate = new Map<string, AttendanceWithRelations[]>();
    for (const r of rows) {
      byDate.set(r.work_date, [...(byDate.get(r.work_date) ?? []), r]);
      // Only the mandatory "Day off" shift counts as a (paid) day off. Other
      // no-times shifts like "Unpaid" are treated as absent/unpaid below.
      if (r.shifts?.name === "Day off") dayOff.add(r.work_date);
      if (r.clock_in) {
        present.add(r.work_date);
        const st = attendanceStatuses(r, { lateGraceMinutes, lateToleranceDirection, earlyLeaveGraceMinutes });
        if (st.includes("late")) late.add(r.work_date);
        else onTime.add(r.work_date);
        if (st.includes("early-leave")) early.add(r.work_date);
      }
    }

    // Unpaid = a FULL absence: a past day with NEITHER a clock-in nor a
    // clock-out that isn't excused. A day with just one punch is "incomplete",
    // not absent. "Day off" (paid) and "No schedule" (not rostered) are excused.
    const EXCUSED = new Set(["Day off", "No schedule"]);
    let absent = 0;
    let incomplete = 0;
    for (const day of eachDay(period.start, period.end)) {
      if (day >= today) continue; // don't count today or future days
      if (joinDate && day < joinDate) continue; // not employed yet
      if (stopDate && day > stopDate) continue; // no longer working
      const recs = byDate.get(day);
      if (!recs?.length) continue; // no scheduled record → not counted
      const isExcused = recs.every((r) => EXCUSED.has(r.shifts?.name ?? ""));
      if (isExcused) continue;
      const hasClockIn = recs.some((r) => r.clock_in);
      const hasClockOut = recs.some((r) => r.clock_out);
      if (!hasClockIn && !hasClockOut) absent++; // neither punch → unpaid
      else if (hasClockIn !== hasClockOut) incomplete++; // exactly one → incomplete
    }

    return {
      workingDays,
      present: present.size,
      dayOff: dayOff.size,
      late: late.size,
      early: early.size,
      onTime: onTime.size,
      absent,
      incomplete,
    };
  }, [rows, period.start, period.end, today, joinDate, stopDate, lateGraceMinutes, lateToleranceDirection, earlyLeaveGraceMinutes]);

  // One row per calendar day in the period; days with attendance show it,
  // days without stay blank (crew simply didn't clock in).
  const displayRows = useMemo(() => {
    type DisplayRow = { day: string; rec: AttendanceWithRelations | null; key: string; showDate: boolean };
    const byDate = new Map<string, AttendanceWithRelations[]>();
    for (const r of rows) {
      const list = byDate.get(r.work_date) ?? [];
      list.push(r);
      byDate.set(r.work_date, list);
    }
    return eachDay(period.start, period.end).flatMap((day): DisplayRow[] => {
      const recs = byDate.get(day);
      if (recs && recs.length) return recs.map((rec, i): DisplayRow => ({ day, rec, key: rec.id, showDate: i === 0 }));
      return [{ day, rec: null, key: day, showDate: true }];
    });
  }, [rows, period.start, period.end]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <div style={{ width: "var(--mp-sizes-56)" }}>
        <Select
          aria-label="Payroll period"
          value={anchorKey}
          onChange={(e) => setAnchorKey(e.target.value)}
          options={monthOptions.map((o) => ({ value: o.key, label: o.label }))}
          isFullWidth
        />
      </div>

      {/* All the figures on one line: each box is as wide as its share of the
          eight stats (1, 4, 3). */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 4fr) minmax(0, 3fr)",
          gap: "var(--mp-spacing-5)",
          opacity: pending ? 0.6 : 1,
        }}
      >
        {/* Group 1: working days */}
        <StatBox>
          <Stat label="Working days" value={stats.workingDays} caption={`${ordinal(cutoffStartDay)}–${ordinal(cutoffEndDay)} − ${MANDATORY_DAYS_OFF} days off`} />
        </StatBox>

        {/* Group 2: attendance breakdown */}
        <StatBox columns={4}>
          <Stat label="Present" value={stats.present} />
          <Stat label="Day offs" value={stats.dayOff} />
          <Stat label="Unpaid" value={stats.absent} />
          <Stat label="Incomplete" value={stats.incomplete} />
        </StatBox>

        {/* Group 3: punctuality */}
        <StatBox columns={3} last>
          <Stat label="On time" value={stats.onTime} />
          <Stat label="Late" value={stats.late} />
          <Stat label="Early leave" value={stats.early} />
        </StatBox>
      </div>

      <div style={{ opacity: pending ? 0.6 : 1 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Date</TableHeaderCell>
              <TableHeaderCell>Shift</TableHeaderCell>
              <TableHeaderCell>Clock in</TableHeaderCell>
              <TableHeaderCell>Clock out</TableHeaderCell>
              <TableHeaderCell align="right">Break</TableHeaderCell>
              <TableHeaderCell align="right">Duration</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell>Note</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {displayRows.map(({ day, rec, key, showDate }) => {
              const statuses = rec ? attendanceStatuses(rec, { lateGraceMinutes, lateToleranceDirection, earlyLeaveGraceMinutes }) : [];
              const duration = rec ? workDurationMinutes(rec) : null;
              const isDayOff = !!rec?.shifts && !rec.shifts.start_time && !rec.shifts.end_time;
              const beforeJoin = !!joinDate && day < joinDate;
              const afterStop = !!stopDate && day > stopDate;
              const outside = beforeJoin || afterStop;
              const danger = isDayOff ? { color: "var(--mp-colors-text-danger)" } : undefined;
              return (
                <TableRow key={key} style={outside ? { opacity: 0.5 } : undefined}>
                  <TableCell className="pxl-datatable__td--nowrap" style={danger}>
                    {showDate ? formatWeekdayDate(day) : ""}
                  </TableCell>
                  <TableCell>
                    {outside ? (
                      <Text size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
                        {beforeJoin ? "Before join date" : "No longer active"}
                      </Text>
                    ) : (
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "var(--mp-spacing-2)" }}>
                        <div>
                          {rec?.shifts ? (
                            <>
                              <Text as="span" style={{ display: "block", ...danger }}>
                                {rec.shifts.name}
                              </Text>
                              {rec.shifts.start_time && rec.shifts.end_time && (
                                <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                                  {formatTime(rec.shifts.start_time)}–{formatTime(rec.shifts.end_time)}
                                </Text>
                              )}
                            </>
                          ) : (
                            "—"
                          )}
                        </div>
                        {canEdit && (
                          <Tooltip content="Change shift">
                            <Button
                              variant="ghost"
                              iconOnly
                              aria-label={`Change shift for ${formatWeekdayDate(day)}`}
                              onClick={() => setEditState({ day, shiftId: rec?.shifts?.id ?? null })}
                            >
                              <Icon size="sm">
                                <Pencil />
                              </Icon>
                            </Button>
                          </Tooltip>
                        )}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{formatTime(rec?.clock_in) || "—"}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{formatTime(rec?.clock_out) || "—"}</TableCell>
                  <TableCell align="right">{rec?.clock_in ? `${rec.break_minutes}m` : "—"}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {duration != null ? formatMinutes(duration) : "—"}
                  </TableCell>
                  <TableCell>
                    {statuses.length === 0 ? (
                      "—"
                    ) : (
                      <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "var(--mp-spacing-1)" }}>
                        {statuses.map((s) => (
                          <Badge key={s} color={badgeColor(s)}>
                            {STATUS_LABEL[s] ?? s}
                          </Badge>
                        ))}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{rec?.note || "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {canEdit && (
        <ShiftEditDialog
          shifts={shifts}
          currentShiftId={editState?.shiftId ?? null}
          contextLabel={editState ? formatWeekdayDate(editState.day) : undefined}
          open={!!editState}
          onOpenChange={(o) => { if (!o) setEditState(null); }}
          onSave={(sid) => assignAttendanceShift(employeeId, editState!.day, sid)}
          onSaved={() => { setEditState(null); setReloadKey((k) => k + 1); }}
        />
      )}
    </div>
  );
}

/** One bordered stats box; its figures sit in `columns` columns. */
/** A group of stats: no box, just a line on its right (none after the last group). */
function StatBox({ columns = 1, last = false, children }: { columns?: number; last?: boolean; children: ReactNode }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        alignContent: "start",
        gap: "var(--mp-spacing-3)",
        paddingRight: last ? undefined : "var(--mp-spacing-5)",
        borderRight: last ? undefined : "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
      }}
    >
      {children}
    </div>
  );
}

/** A labelled figure: 12px label, the number at the h2 size, optional caption. */
function Stat({ label, value, caption }: { label: string; value: number; caption?: string }) {
  return (
    <div>
      <Text as="span" size="body-small" style={{ display: "block", color: "var(--mp-colors-text-secondary)" }}>
        {label}
      </Text>
      <Text as="span" size="h2" weight="semiBold" style={{ display: "block" }}>
        {value}
      </Text>
      {caption && (
        <Text as="span" size="body-small" style={{ display: "block", color: "var(--mp-colors-text-secondary)" }}>
          {caption}
        </Text>
      )}
    </div>
  );
}
