"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Autocomplete, ColumnsMenu, FilterBar, UrlFilterSelect, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { EMPLOYEE_COLUMNS } from "@/components/employees/employee-table";

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "resigned", label: "Resigned" },
];

/**
 * The crew list's filter bar (docs/patterns/ErpFilterBar.md): Department and
 * Status quick filters on the left; column settings and search on the right.
 * State lives in the URL (?dept=, ?status=, ?q=) so the server page filters.
 *
 * Status keeps its old URL contract: no `?status` means Active (the default
 * view), so the field shows Active then; clearing it shows every status
 * (`?status=all`) and the placeholder reads "Status".
 */
export function EmployeesFilter({ departments }: { departments: { id: string; name: string }[] }) {
  const { isVisible, toggle } = useColumnVisibility("employees", EMPLOYEE_COLUMNS);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();

  const raw = params.get("status") ?? "active";
  const status = STATUS_OPTIONS.some((o) => o.value === raw) ? raw : null;

  function setStatus(next: string | null) {
    const sp = new URLSearchParams(params.toString());
    if (next === "active") sp.delete("status");
    else sp.set("status", next ?? "all");
    sp.delete("page");
    const qs = sp.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  return (
    <FilterBar
      left={
        <>
          {departments.length > 0 && (
            <UrlFilterSelect
              param="dept"
              placeholder="Department"
              options={departments.map((d) => ({ value: d.id, label: d.name }))}
            />
          )}
          <Autocomplete
            placeholder="Status"
            value={status}
            onChange={setStatus}
            isSearchable={false}
            isClearable
            options={STATUS_OPTIONS}
          />
        </>
      }
      right={
        <>
          <ColumnsMenu columns={EMPLOYEE_COLUMNS} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label="Search crew" />
        </>
      }
    />
  );
}
