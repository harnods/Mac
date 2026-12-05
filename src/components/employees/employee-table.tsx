"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow, UrlSortHead } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { EmployeeTableRow } from "@/components/employees/employee-table-row";
import type { EmployeeWithRelations } from "@/lib/supabase/types";

export const EMPLOYEE_COLUMNS: ColumnDef[] = [
  { key: "activeStatus", label: "Status" },
  { key: "department", label: "Department" },
  { key: "jobPosition", label: "Job position" },
  { key: "jobLevel", label: "Job level" },
  { key: "status", label: "Employment status" },
  { key: "joinDate", label: "Join date" },
  { key: "lastUpdated", label: "Last updated", defaultHidden: true },
];

/** The crew list as a Pixel Table; the whole row opens the crew. */
export function EmployeeTable({
  list,
  canEdit,
  canDelete,
  showLastDay = false,
}: {
  list: EmployeeWithRelations[];
  canEdit: boolean;
  canDelete: boolean;
  showLastDay?: boolean;
}) {
  const { isVisible } = useColumnVisibility("employees", EMPLOYEE_COLUMNS);

  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell><UrlSortHead colKey="name" type="text">Name</UrlSortHead></TableHeaderCell>
          {isVisible("activeStatus") && <TableHeaderCell>Status</TableHeaderCell>}
          {isVisible("department") && <TableHeaderCell>Department</TableHeaderCell>}
          {isVisible("jobPosition") && <TableHeaderCell>Job position</TableHeaderCell>}
          {isVisible("jobLevel") && <TableHeaderCell>Job level</TableHeaderCell>}
          {isVisible("status") && <TableHeaderCell>Employment status</TableHeaderCell>}
          {isVisible("joinDate") && <TableHeaderCell><UrlSortHead colKey="join_date" type="date">Join date</UrlSortHead></TableHeaderCell>}
          {showLastDay && <TableHeaderCell><UrlSortHead colKey="last_day" type="date">Last day</UrlSortHead></TableHeaderCell>}
          {isVisible("lastUpdated") && <TableHeaderCell><UrlSortHead colKey="updated_at" type="date">Last updated</UrlSortHead></TableHeaderCell>}
          <TableHeaderCell aria-label="Actions" />
        </TableRow>
      </TableHead>
      <TableBody>
        {list.map((emp) => (
          <EmployeeTableRow
            key={emp.id}
            employee={emp}
            canEdit={canEdit}
            canDelete={canDelete}
            showActiveStatus={isVisible("activeStatus")}
            showDepartment={isVisible("department")}
            showJobPosition={isVisible("jobPosition")}
            showJobLevel={isVisible("jobLevel")}
            showStatus={isVisible("status")}
            showJoinDate={isVisible("joinDate")}
            showLastDay={showLastDay}
            showLastUpdated={isVisible("lastUpdated")}
          />
        ))}
      </TableBody>
    </Table>
  );
}
