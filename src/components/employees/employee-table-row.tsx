"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Avatar, Badge, RowActions, TableCell, TableRow, Text, TextLink, badgeColor, toast } from "@/pixel";
import { setEmployeeActive } from "@/app/actions/employees";
import { EmployeeInactivateDialog } from "@/components/employees/employee-inactivate-dialog";
import { EmployeeDeleteDialog } from "@/components/employees/employee-delete-dialog";
import { formatDate, updaterName } from "@/lib/format";
import type { EmployeeWithRelations } from "@/lib/supabase/types";

const stop = (e: MouseEvent) => e.stopPropagation();

/** Active / Inactive / Resigned, read from the employee record. */
export function crewStatus(e: { termination_date?: string | null; active?: boolean | null }) {
  if (e.termination_date) return { key: "resigned", label: "Resigned" } as const;
  if (e.active === false) return { key: "inactive", label: "Inactive" } as const;
  return { key: "active", label: "Active" } as const;
}

export function EmployeeTableRow({
  employee,
  canWrite,
  showActiveStatus = true,
  showDepartment = true,
  showJobPosition = true,
  showJobLevel = true,
  showStatus = true,
  showJoinDate = true,
  showLastDay = false,
  showLastUpdated = true,
}: {
  employee: EmployeeWithRelations;
  canWrite: boolean;
  showActiveStatus?: boolean;
  showDepartment?: boolean;
  showJobPosition?: boolean;
  showJobLevel?: boolean;
  showStatus?: boolean;
  showJoinDate?: boolean;
  showLastDay?: boolean;
  showLastUpdated?: boolean;
}) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [inactivateOpen, setInactivateOpen] = useState(false);
  const [, start] = useTransition();
  const isResigned = !!employee.termination_date;
  const isOwner = !!employee.mac_user?.is_owner;
  const href = `/hr/crew/${employee.id}`;
  const status = crewStatus(employee);

  function handleActiveToggle() {
    if (employee.active !== false) {
      setInactivateOpen(true); // deactivating: capture the effective date
      return;
    }
    start(async () => {
      const res = await setEmployeeActive(employee.id, true);
      if (!res.ok) {
        // No field to show it next to: a system failure (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(`${employee.name} marked active`);
      router.refresh();
    });
  }

  return (
    <>
      {/* The whole row opens the crew; cells with their own controls stop the click. */}
      <TableRow interactive onClick={() => router.push(href)}>
        <TableCell>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-3)" }}>
            <Avatar src={employee.photo_url ?? undefined} alt={employee.name} fallback={employee.name} size="md" />
            <TextLink
              href={href}
              onClick={(e) => {
                e.stopPropagation();
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                router.push(href);
              }}
            >
              {employee.name}
            </TextLink>
          </span>
        </TableCell>
        {showActiveStatus && (
          <TableCell>
            <Badge color={badgeColor(status.key)}>{status.label}</Badge>
          </TableCell>
        )}
        {showDepartment && <TableCell>{employee.departments?.name ?? "—"}</TableCell>}
        {showJobPosition && <TableCell>{employee.job_positions?.name ?? "—"}</TableCell>}
        {showJobLevel && <TableCell>{employee.job_levels?.name ?? "—"}</TableCell>}
        {showStatus && <TableCell>{employee.employment_statuses?.name ?? "—"}</TableCell>}
        {showJoinDate && (
          <TableCell className="pxl-datatable__td--nowrap">
            {employee.join_date ? formatDate(employee.join_date) : "—"}
          </TableCell>
        )}
        {showLastDay && (
          <TableCell className="pxl-datatable__td--nowrap">
            {employee.last_day ? formatDate(employee.last_day) : "—"}
          </TableCell>
        )}
        {showLastUpdated && (
          <TableCell className="pxl-datatable__td--nowrap">
            <Text as="span">{formatDate(employee.updated_at)}</Text>
            <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
              {updaterName(employee.updater)}
            </Text>
          </TableCell>
        )}
        <TableCell align="right" onClick={stop}>
          <RowActions
            label={`Actions for ${employee.name}`}
            groups={[
              [
                { label: "View details", href },
                { label: "Edit", href: `${href}/edit`, hidden: !canWrite },
                {
                  label: employee.active === false ? "Mark as active" : "Mark as inactive",
                  onClick: handleActiveToggle,
                  hidden: !canWrite || isResigned,
                },
              ],
              [{ label: "Delete", onClick: () => setDeleteOpen(true), hidden: !canWrite || isOwner }],
            ]}
          />
        </TableCell>
      </TableRow>

      {canWrite && (
        <EmployeeInactivateDialog
          id={employee.id}
          name={employee.name}
          open={inactivateOpen}
          onOpenChange={setInactivateOpen}
        />
      )}
      {canWrite && !isOwner && (
        <EmployeeDeleteDialog id={employee.id} name={employee.name} open={deleteOpen} onOpenChange={setDeleteOpen} />
      )}
    </>
  );
}
