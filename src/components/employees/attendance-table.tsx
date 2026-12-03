"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow, useLocalPagedRows } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { AttendanceTableRow } from "@/components/employees/attendance-table-row";
import type { AttendanceFormData } from "@/app/actions/attendance";
import type { AttendanceWithRelations } from "@/lib/supabase/types";
import type { AttendanceGrace } from "@/lib/attendance";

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
  const { pageRows, pagination } = useLocalPagedRows(list);

  return (
    <div>
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Crew</TableHeaderCell>
          {isVisible("date") && <TableHeaderCell>Date</TableHeaderCell>}
          {isVisible("shift") && <TableHeaderCell>Shift</TableHeaderCell>}
          {isVisible("clockIn") && <TableHeaderCell>Clock in</TableHeaderCell>}
          {isVisible("clockOut") && <TableHeaderCell>Clock out</TableHeaderCell>}
          {isVisible("breakDuration") && <TableHeaderCell align="right">Break</TableHeaderCell>}
          {isVisible("otClockIn") && <TableHeaderCell>Overtime clock in</TableHeaderCell>}
          {isVisible("otClockOut") && <TableHeaderCell>Overtime clock out</TableHeaderCell>}
          {isVisible("otBreak") && <TableHeaderCell align="right">Overtime break</TableHeaderCell>}
          {isVisible("duration") && <TableHeaderCell align="right">Duration</TableHeaderCell>}
          {isVisible("status") && <TableHeaderCell>Status</TableHeaderCell>}
          {isVisible("note") && <TableHeaderCell>Note</TableHeaderCell>}
          {isVisible("source") && <TableHeaderCell>Source</TableHeaderCell>}
          {isVisible("location") && <TableHeaderCell>Location (IP / GPS)</TableHeaderCell>}
          {isVisible("recordedBy") && <TableHeaderCell>Recorded by</TableHeaderCell>}
          {isVisible("lastUpdated") && <TableHeaderCell>Last updated</TableHeaderCell>}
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
