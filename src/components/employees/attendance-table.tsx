"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow, useLocalPagedRows, useTableSort } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { AttendanceTableRow } from "@/components/employees/attendance-table-row";
import type { AttendanceFormData } from "@/app/actions/attendance";
import type { AttendanceWithRelations } from "@/lib/supabase/types";
import { attendanceStatuses, workDurationMinutes, type AttendanceGrace } from "@/lib/attendance";
import { updaterName } from "@/lib/format";

export type OvertimeSummary = { clock_in: string | null; clock_out: string | null; break_minutes: number; hours: number };

export const ATTENDANCE_COLUMNS: ColumnDef[] = [
  { key: "date", label: "Date", defaultHidden: true },
  { key: "shift", label: "Shift" },
  { key: "clockIn", label: "Clock in" },
  { key: "clockOut", label: "Clock out" },
  { key: "breakDuration", label: "Break" },
  { key: "otClockIn", label: "Overtime clock in" },
  { key: "otClockOut", label: "Overtime clock out" },
  { key: "otBreak", label: "Overtime break" },
  { key: "duration", label: "Duration" },
  { key: "status", label: "Status" },
  { key: "note", label: "Note" },
  { key: "source", label: "Source" },
  { key: "location", label: "Location (IP / GPS)", defaultHidden: true },
  { key: "recordedBy", label: "Recorded by" },
  { key: "lastUpdated", label: "Last updated" },
];

/** One day's attendance as a Pixel Table. */
export function AttendanceTable({
  list,
  overtimeByEmp = {},
  canEdit,
  canDelete,
  formData,
  grace,
}: {
  list: AttendanceWithRelations[];
  overtimeByEmp?: Record<string, OvertimeSummary>;
  canEdit: boolean;
  canDelete: boolean;
  formData: AttendanceFormData;
  grace?: AttendanceGrace;
}) {
  const { isVisible } = useColumnVisibility("attendance", ATTENDANCE_COLUMNS);
  const ot = (r: AttendanceWithRelations) => overtimeByEmp[r.employee_id] ?? null;
  const { rows: sorted, sortHead } = useTableSort(list, {
    crew: { type: "text", value: (r) => r.employees?.name },
    date: { type: "date", value: (r) => r.work_date },
    shift: { type: "text", value: (r) => r.shifts?.name },
    clockIn: { type: "date", value: (r) => r.clock_in },
    clockOut: { type: "date", value: (r) => r.clock_out },
    breakDuration: { type: "number", value: (r) => (r.clock_in ? r.break_minutes : null) },
    otClockIn: { type: "date", value: (r) => ot(r)?.clock_in },
    otClockOut: { type: "date", value: (r) => ot(r)?.clock_out },
    otBreak: {
      type: "number",
      value: (r) => {
        const o = ot(r);
        return o?.clock_in ? o.break_minutes : null;
      },
    },
    // Shift worked plus overtime, as the row shows it.
    duration: {
      type: "number",
      value: (r) => {
        const shift = workDurationMinutes(r);
        const otMin = Math.round((ot(r)?.hours || 0) * 60);
        return shift == null && otMin === 0 ? null : (shift ?? 0) + otMin;
      },
    },
    status: { type: "text", value: (r) => attendanceStatuses(r, grace).join(" ") },
    note: { type: "text", value: (r) => r.note },
    source: { type: "text", value: (r) => (r.source === "mobile" ? "Mobile" : "Web") },
    location: { type: "text", value: (r) => r.clock_in_ip },
    recordedBy: { type: "text", value: (r) => updaterName(r.creator) },
    lastUpdated: { type: "date", value: (r) => r.updated_at },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  return (
    <div>
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>{sortHead("crew", "Crew")}</TableHeaderCell>
          {isVisible("date") && <TableHeaderCell>{sortHead("date", "Date")}</TableHeaderCell>}
          {isVisible("shift") && <TableHeaderCell>{sortHead("shift", "Shift")}</TableHeaderCell>}
          {isVisible("clockIn") && <TableHeaderCell>{sortHead("clockIn", "Clock in")}</TableHeaderCell>}
          {isVisible("clockOut") && <TableHeaderCell>{sortHead("clockOut", "Clock out")}</TableHeaderCell>}
          {isVisible("breakDuration") && <TableHeaderCell align="right">{sortHead("breakDuration", "Break")}</TableHeaderCell>}
          {isVisible("otClockIn") && <TableHeaderCell>{sortHead("otClockIn", "Overtime clock in")}</TableHeaderCell>}
          {isVisible("otClockOut") && <TableHeaderCell>{sortHead("otClockOut", "Overtime clock out")}</TableHeaderCell>}
          {isVisible("otBreak") && <TableHeaderCell align="right">{sortHead("otBreak", "Overtime break")}</TableHeaderCell>}
          {isVisible("duration") && <TableHeaderCell align="right">{sortHead("duration", "Duration")}</TableHeaderCell>}
          {isVisible("status") && <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>}
          {isVisible("note") && <TableHeaderCell>{sortHead("note", "Note")}</TableHeaderCell>}
          {isVisible("source") && <TableHeaderCell>{sortHead("source", "Source")}</TableHeaderCell>}
          {isVisible("location") && <TableHeaderCell>{sortHead("location", "Location (IP / GPS)")}</TableHeaderCell>}
          {isVisible("recordedBy") && <TableHeaderCell>{sortHead("recordedBy", "Recorded by")}</TableHeaderCell>}
          {isVisible("lastUpdated") && <TableHeaderCell>{sortHead("lastUpdated", "Last updated")}</TableHeaderCell>}
          {(canEdit || canDelete) && <TableHeaderCell aria-label="Actions" />}
        </TableRow>
      </TableHead>
      <TableBody>
        {pageRows.map((record) => (
          <AttendanceTableRow
            key={record.id}
            record={record}
            overtime={overtimeByEmp[record.employee_id] ?? null}
            canEdit={canEdit}
            canDelete={canDelete}
            formData={formData}
            grace={grace}
            showDate={isVisible("date")}
            showShift={isVisible("shift")}
            showClockIn={isVisible("clockIn")}
            showClockOut={isVisible("clockOut")}
            showBreak={isVisible("breakDuration")}
            showOtClockIn={isVisible("otClockIn")}
            showOtClockOut={isVisible("otClockOut")}
            showOtBreak={isVisible("otBreak")}
            showDuration={isVisible("duration")}
            showStatus={isVisible("status")}
            showNote={isVisible("note")}
            showSource={isVisible("source")}
            showLocation={isVisible("location")}
            showRecordedBy={isVisible("recordedBy")}
            showLastUpdated={isVisible("lastUpdated")}
          />
        ))}
      </TableBody>
    </Table>
    {pagination}
    </div>
  );
}
