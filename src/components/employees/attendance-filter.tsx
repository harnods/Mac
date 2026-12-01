"use client";

import { ColumnsMenu, FilterBar, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { ATTENDANCE_COLUMNS } from "@/components/employees/attendance-table";

/** The attendance list's filter bar: column settings and crew search (?q=). */
export function AttendanceFilter() {
  const { isVisible, toggle } = useColumnVisibility("attendance", ATTENDANCE_COLUMNS);

  return (
    <FilterBar
      right={
        <>
          <ColumnsMenu columns={ATTENDANCE_COLUMNS} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label="Search crew" />
        </>
      }
    />
  );
}
