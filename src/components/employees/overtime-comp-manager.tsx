"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  DeleteConfirmModal,
  RowActions,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  TextLink,
  toast,
  usePagedRows,
  useTableSort,
} from "@/pixel";
import { OvertimeCompDrawer, type OvertimePrefill } from "@/components/employees/overtime-comp-drawer";
import { deleteOvertimeCompensation } from "@/app/actions/overtime";
import { activeOvertimeVersion, overtimeCapLabel, type OvertimeCriteriaOptions } from "@/lib/overtime";
import { formatRp } from "@/lib/format";
import type { OvertimeCompensation, OvertimeCompensationVersion } from "@/lib/supabase/types";

export type OvertimeRow = {
  compensation: OvertimeCompensation;
  versions: OvertimeCompensationVersion[];
  /** Who it applies to, e.g. "Marketing · Staff · Full-time" or "All crew". */
  appliesTo: string;
  /** Current crew who get this setting (after the most-specific-wins rule). */
  crewCount: number;
};

/**
 * Overtime compensations as a Pixel Table. The whole row opens the record;
 * the row menu has View details, Edit (drawer) and Delete (confirm first).
 */
export function OvertimeCompManager({
  items,
  options,
  canEdit,
  canDelete,
  usedIds = [],
  today,
}: {
  items: OvertimeRow[];
  options: OvertimeCriteriaOptions;
  canEdit: boolean;
  canDelete: boolean;
  /** Settings a payroll run has used: they can't be deleted. */
  usedIds?: string[];
  today: string;
}) {
  const { rows: sorted, sortHead } = useTableSort(items, {
    name: { type: "text", value: (r) => r.compensation.name },
    appliesTo: { type: "text", value: (r) => r.appliesTo },
    crew: { type: "number", value: (r) => r.crewCount },
    amount: { type: "number", value: (r) => activeOvertimeVersion(r.versions, today)?.amount_per_hour },
    // Hours per day when capped; no cap sorts last.
    maxOvertime: {
      type: "number",
      value: (r) => {
        const v = activeOvertimeVersion(r.versions, today);
        return v?.cap_hours ? v.max_hours_per_day : null;
      },
    },
  });
  const { pageRows, pagination } = usePagedRows(sorted);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<OvertimePrefill | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<OvertimeCompensation | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function openEdit(row: OvertimeRow) {
    const v = activeOvertimeVersion(row.versions, today);
    setEditing({
      id: row.compensation.id,
      name: row.compensation.name,
      department_id: row.compensation.department_id,
      job_position_id: row.compensation.job_position_id,
      job_level_id: row.compensation.job_level_id,
      employment_status_id: row.compensation.employment_status_id,
      amount_per_hour: v?.amount_per_hour ?? 0,
      cap_hours: v?.cap_hours ?? true,
      max_hours_per_day: v?.max_hours_per_day ?? 4.5,
      effective_date: v?.effective_date ?? today,
    });
    setDrawerOpen(true);
  }

  function handleDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    start(async () => {
      const res = await deleteOvertimeCompensation(target.id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      toast.success("Overtime compensation deleted");
      setDeleteTarget(null);
      router.refresh();
    });
  }

  return (
    <>
      <div>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>{sortHead("name", "Name")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("appliesTo", "Applies to")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("crew", "Crew")}</TableHeaderCell>
              <TableHeaderCell align="right">{sortHead("amount", "Amount")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("maxOvertime", "Max overtime")}</TableHeaderCell>
              <TableHeaderCell aria-label="Actions" />
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((row) => {
              const v = activeOvertimeVersion(row.versions, today);
              const href = `/hr/overtime-settings/${row.compensation.id}`;
              return (
                <TableRow key={row.compensation.id} interactive onClick={() => router.push(href)}>
                  <TableCell>
                    <TextLink
                      href={href}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                        e.preventDefault();
                        router.push(href);
                      }}
                    >
                      {row.compensation.name}
                    </TextLink>
                  </TableCell>
                  <TableCell>{row.appliesTo}</TableCell>
                  <TableCell align="right">{row.crewCount}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {v ? (
                      <>
                        {formatRp(v.amount_per_hour)}{" "}
                        <Text as="span" style={{ color: "var(--mp-colors-text-secondary)" }}>
                          /hour
                        </Text>
                      </>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>{v ? overtimeCapLabel(v) : "—"}</TableCell>
                  <TableCell align="right">
                    <RowActions
                      label={`Actions for ${row.compensation.name}`}
                      groups={[
                        [
                          { label: "View details", href },
                          { label: "Edit", hidden: !canEdit, onClick: () => openEdit(row) },
                        ],
                        [
                          {
                            label: "Delete",
                            hidden: !canDelete || usedIds.includes(row.compensation.id),
                            onClick: () => {
                              setDeleteError(null);
                              setDeleteTarget(row.compensation);
                            },
                          },
                        ],
                      ]}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {pagination}
      </div>

      <OvertimeCompDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        options={options}
        prefill={editing}
        today={today}
      />

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isLoading={pending}
        object={deleteTarget?.name ?? "overtime compensation"}
        confirmLabel="Delete overtime"
        description={
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {deleteError && <Banner variant="danger">{deleteError}</Banner>}
            <Text>
              This removes the overtime compensation and its history. Deleted overtime compensation cannot be restored.
            </Text>
          </div>
        }
      />
    </>
  );
}
