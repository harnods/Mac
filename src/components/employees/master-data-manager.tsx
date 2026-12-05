"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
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
  badgeColor,
  toast,
  usePagedRows,
  useTableSort,
} from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { MasterDataFormModal } from "@/components/employees/add-master-data-button";
import { formatDate, updaterName } from "@/lib/format";
import type { Updater } from "@/lib/supabase/types";
import type { ActionResult } from "@/app/actions/employees";

export function masterDataTableId(title: string) {
  return `master-data-${title.toLowerCase().replace(/\s+/g, "-")}`;
}

export function getMasterDataColumns(showSortOrder: boolean): ColumnDef[] {
  return [
    ...(showSortOrder ? [{ key: "sortOrder", label: "Sort order" }] : []),
    { key: "lastUpdated", label: "Last updated", defaultHidden: true },
  ];
}

type Item = {
  id: string;
  name: string;
  sort_order?: number;
  crew_count?: number;
  department_id?: string | null;
  departments?: { id: string; name: string } | null;
  updated_at?: string;
  updater?: Updater | null;
};

type Props = {
  title: string;
  items: Item[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  showSortOrder?: boolean;
  defaultNames?: string[];
  departmentOptions?: { id: string; name: string }[];
  onCreateDepartment?: (input: unknown) => Promise<ActionResult>;
  onUpdate: (id: string, input: unknown) => Promise<ActionResult>;
  onDelete: (id: string) => Promise<ActionResult>;
};

/**
 * A master-data list (departments, job levels, job positions, employment
 * types) as a Pixel Table. Rows are static (there is no detail page); the row
 * menu edits in a Modal and deletes after a DeleteConfirmModal. Default and
 * "Uncategorized" records are locked.
 */
export function MasterDataManager({
  title,
  items,
  canCreate,
  canEdit,
  canDelete,
  showSortOrder = false,
  defaultNames = [],
  departmentOptions,
  onCreateDepartment,
  onUpdate,
  onDelete,
}: Props) {
  const { rows: sorted, sortHead } = useTableSort(items, {
    name: { type: "text", value: (r) => r.name },
    department: { type: "text", value: (r) => r.departments?.name },
    crew: { type: "number", value: (r) => r.crew_count ?? 0 },
    sortOrder: { type: "number", value: (r) => r.sort_order ?? 0 },
    lastUpdated: { type: "date", value: (r) => r.updated_at },
  });
  const { pageRows, pagination } = usePagedRows(sorted);
  const defaultSet = new Set(defaultNames);
  const isLocked = (name: string) => name === "Uncategorized" || defaultSet.has(name);
  const showDepartment = !!departmentOptions;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const columns = getMasterDataColumns(showSortOrder);
  const { isVisible } = useColumnVisibility(masterDataTableId(title), columns);
  const noun = title.toLowerCase();
  const hasActions = canEdit || canDelete;

  function handleDelete() {
    if (!deleting) return;
    const target = deleting;
    start(async () => {
      const res = await onDelete(target.id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      toast.success(`${title} deleted`);
      setDeleting(null);
      router.refresh();
    });
  }

  return (
    <>
      <div>
        <Table packed={hasActions ? "beforeLast" : true}>
          <TableHead>
            <TableRow>
              <TableHeaderCell>{sortHead("name", "Name")}</TableHeaderCell>
              {showDepartment && <TableHeaderCell>{sortHead("department", "Department")}</TableHeaderCell>}
              <TableHeaderCell align="right">{sortHead("crew", "Crew")}</TableHeaderCell>
              {showSortOrder && isVisible("sortOrder") && <TableHeaderCell align="right">{sortHead("sortOrder", "Sort order")}</TableHeaderCell>}
              {isVisible("lastUpdated") && <TableHeaderCell>{sortHead("lastUpdated", "Last updated")}</TableHeaderCell>}
              {hasActions && <TableHeaderCell aria-label="Actions" />}
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                    {item.name}
                    {defaultSet.has(item.name) && <Badge color={badgeColor("default")}>Default</Badge>}
                  </span>
                </TableCell>
                {showDepartment && <TableCell>{item.departments?.name ?? "—"}</TableCell>}
                <TableCell align="right">{item.crew_count ?? 0}</TableCell>
                {showSortOrder && isVisible("sortOrder") && <TableCell align="right">{item.sort_order ?? 0}</TableCell>}
                {isVisible("lastUpdated") && (
                  <TableCell className="pxl-datatable__td--nowrap">
                    {item.updated_at ? (
                      <>
                        <Text as="span">{formatDate(item.updated_at)}</Text>
                        <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                          {updaterName(item.updater ?? null)}
                        </Text>
                      </>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                )}
                {hasActions && (
                  <TableCell align="right">
                    {!isLocked(item.name) && (
                      <RowActions
                        label={`Actions for ${item.name}`}
                        groups={[
                          canEdit ? [{ label: "Edit", onClick: () => setEditing(item) }] : [],
                          canDelete
                            ? [
                                {
                                  label: "Delete",
                                  onClick: () => {
                                    setDeleteError(null);
                                    setDeleting(item);
                                  },
                                },
                              ]
                            : [],
                        ].filter((g) => g.length > 0)}
                      />
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {pagination}
      </div>

      {editing && (
        <MasterDataFormModal
          key={editing.id}
          isOpen
          onClose={() => setEditing(null)}
          mode="edit"
          initial={{
            name: editing.name,
            sortOrder: editing.sort_order ?? 0,
            departmentId: editing.department_id ?? null,
          }}
          title={title}
          showSortOrder={showSortOrder}
          departmentOptions={departmentOptions}
          onCreateDepartment={canCreate ? onCreateDepartment : undefined}
          onSubmit={(input) => onUpdate(editing.id, input)}
        />
      )}

      <DeleteConfirmModal
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        isLoading={pending}
        object={deleting?.name ?? noun}
        confirmLabel={`Delete ${noun}`}
        description={
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {deleteError && <Banner variant="danger">{deleteError}</Banner>}
            <Text>
              Any crew assigned to this {noun} will be moved to Uncategorized. Deleted {noun}s cannot be restored.
            </Text>
          </div>
        }
      />
    </>
  );
}
