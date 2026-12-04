"use client";

import {
  Accordion,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  usePagedRows,
} from "@/pixel";
import { formatDateTime, formatWeekdayDate, updaterName } from "@/lib/format";
import type { ScheduleLog } from "@/app/actions/schedule";
import { CrewAvatarName } from "@/components/shared/crew-name";

const secondary = { color: "var(--mp-colors-text-secondary)" };

/**
 * Manual per-day schedule edits, newest first, folded under one Accordion
 * item (an h3) as a paged table: which day, whose, from → to, by whom, when.
 */
export function ScheduleChangelog({ logs }: { logs: ScheduleLog[] }) {
  const { pageRows, pagination } = usePagedRows(logs);
  return (
    <Accordion
      headingLevel={3}
      iconPosition="start"
      className="pxl-accordion--h3"
      items={[
        {
          value: "changelog",
          title: `Changelog (${logs.length})`,
          content:
            logs.length === 0 ? (
              <Text style={secondary}>No manual schedule edits yet.</Text>
            ) : (
              <div>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Schedule date</TableHeaderCell>
                      <TableHeaderCell>Crew</TableHeaderCell>
                      <TableHeaderCell>Change</TableHeaderCell>
                      <TableHeaderCell>Changed by</TableHeaderCell>
                      <TableHeaderCell>Changed at</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {pageRows.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="pxl-datatable__td--nowrap">{formatWeekdayDate(l.work_date)}</TableCell>
                        <TableCell className="pxl-datatable__td--nowrap">
                          {l.employeeName ? <CrewAvatarName id={l.employeeId} name={l.employeeName} photoUrl={l.employeePhoto} /> : "—"}
                        </TableCell>
                        <TableCell className="pxl-datatable__td--nowrap">
                          <span style={secondary}>{l.from_shift ?? "None"}</span> → {l.to_shift ?? "None"}
                        </TableCell>
                        <TableCell className="pxl-datatable__td--nowrap">{updaterName(l.actor)}</TableCell>
                        <TableCell className="pxl-datatable__td--nowrap">{formatDateTime(l.created_at)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {pagination}
              </div>
            ),
        },
      ]}
    />
  );
}
