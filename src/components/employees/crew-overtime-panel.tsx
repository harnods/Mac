"use client";

import {
  Badge,
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  badgeColor,
  useLocalPagedRows,
} from "@/pixel";
import { formatWeekdayDate } from "@/lib/format";
import { formatTime, formatMinutes } from "@/lib/attendance";

export type CrewOvertimeRow = {
  id: string;
  work_date: string;
  clock_in: string | null;
  clock_out: string | null;
  break_minutes: number;
  hours: number;
  reason_in: string | null;
  reason_out: string | null;
  reason: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled";
};

export const OVERTIME_STATUS_LABEL: Record<CrewOvertimeRow["status"], string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

/** "In: …" / "Out: …" reason lines for an overtime row. */
export function OvertimeReasons({ reasonIn, reasonOut }: { reasonIn: string | null; reasonOut: string | null }) {
  if (!reasonIn && !reasonOut) return <>—</>;
  return (
    <>
      {reasonIn && (
        <Text as="span" style={{ display: "block" }}>
          In: {reasonIn}
        </Text>
      )}
      {reasonOut && (
        <Text as="span" style={{ display: "block" }}>
          Out: {reasonOut}
        </Text>
      )}
    </>
  );
}

/** The crew detail's Overtime tab: this crew's overtime requests, newest first. */
export function CrewOvertimePanel({ overtime }: { overtime: CrewOvertimeRow[] }) {
  const { pageRows, pagination } = useLocalPagedRows(overtime);
  if (overtime.length === 0) {
    return <EmptyState title="No overtime" description="Overtime will appear here." />;
  }

  return (
    <div>
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Date</TableHeaderCell>
          <TableHeaderCell>Clock in</TableHeaderCell>
          <TableHeaderCell>Clock out</TableHeaderCell>
          <TableHeaderCell align="right">Break</TableHeaderCell>
          <TableHeaderCell align="right">Duration</TableHeaderCell>
          <TableHeaderCell>Reason</TableHeaderCell>
          <TableHeaderCell>Status</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {pageRows.map((r) => (
          <TableRow key={r.id}>
            <TableCell className="pxl-datatable__td--nowrap">{formatWeekdayDate(r.work_date)}</TableCell>
            <TableCell className="pxl-datatable__td--nowrap">{formatTime(r.clock_in) || "—"}</TableCell>
            <TableCell className="pxl-datatable__td--nowrap">{formatTime(r.clock_out) || "—"}</TableCell>
            <TableCell align="right">{r.clock_in ? `${r.break_minutes}m` : "—"}</TableCell>
            <TableCell align="right" className="pxl-datatable__td--nowrap">
              {r.hours ? formatMinutes(Math.round(r.hours * 60)) : "—"}
            </TableCell>
            <TableCell>
              <OvertimeReasons reasonIn={r.reason_in ?? r.reason} reasonOut={r.reason_out} />
            </TableCell>
            <TableCell>
              <Badge color={badgeColor(r.status)}>{OVERTIME_STATUS_LABEL[r.status]}</Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    {pagination}
    </div>
  );
}
