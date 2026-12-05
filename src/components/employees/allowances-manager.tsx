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
  Tag,
  Text,
  TextLink,
  badgeColor,
  toast,
  usePagedRows,
  useTableSort,
} from "@/pixel";
import { PayrollComponentDrawer, type ComponentPrefill } from "@/components/employees/payroll-component-drawer";
import { deleteAllowance } from "@/app/actions/employees";
import { activeVersion, FORMULA_BASIS_LABEL } from "@/lib/payroll-component";
import { formatDate, formatRp } from "@/lib/format";
import type { Allowance, PayrollComponentVersion } from "@/lib/supabase/types";

export type ComponentRow = { component: Allowance; versions: PayrollComponentVersion[] };

/**
 * Payroll components as a Pixel Table. The whole row opens the component;
 * the row menu has View details, Edit (drawer) and Delete (confirm first,
 * not for default components).
 */
export function AllowancesManager({
  items,
  canEdit,
  canDelete,
  today,
}: {
  items: ComponentRow[];
  canEdit: boolean;
  canDelete: boolean;
  today: string;
}) {
  const { rows: sorted, sortHead } = useTableSort(items, {
    name: { type: "text", value: (r) => r.component.name },
    type: { type: "text", value: (r) => (r.component.type === "earning" ? "Earning" : "Deduction") },
    formula: {
      type: "text",
      value: (r) => {
        const v = activeVersion(r.versions, today);
        return v?.formula_basis ? FORMULA_BASIS_LABEL[v.formula_basis] : "Fixed amount";
      },
    },
    effective: { type: "date", value: (r) => activeVersion(r.versions, today)?.effective_date },
  });
  const { pageRows, pagination } = usePagedRows(sorted);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ComponentPrefill | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<Allowance | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function openEdit(row: ComponentRow) {
    const v = activeVersion(row.versions, today);
    setEditing({
      id: row.component.id,
      name: row.component.name,
      type: row.component.type,
      effective_date: v?.effective_date ?? today,
      formula_basis: v?.formula_basis ?? null,
      formula_rate: v?.formula_rate ?? null,
    });
    setDrawerOpen(true);
  }

  function handleDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    start(async () => {
      const res = await deleteAllowance(target.id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      toast.success("Payroll component deleted");
      setDeleteTarget(null);
      router.refresh();
    });
  }

  return (
    <>
      <div>
        <Table packed="beforeLast">
          <TableHead>
            <TableRow>
              <TableHeaderCell>{sortHead("name", "Name")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("type", "Type")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("formula", "Formula")}</TableHeaderCell>
              <TableHeaderCell>{sortHead("effective", "Effective date")}</TableHeaderCell>
              <TableHeaderCell aria-label="Actions" />
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((row) => {
              const v = activeVersion(row.versions, today);
              const href = `/hr/allowances/${row.component.id}`;
              return (
                <TableRow key={row.component.id} interactive onClick={() => router.push(href)}>
                  <TableCell>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                      <TextLink
                        href={href}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                          e.preventDefault();
                          router.push(href);
                        }}
                      >
                        {row.component.name}
                      </TextLink>
                      {row.component.is_default && <Badge color={badgeColor("default")}>Default</Badge>}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Tag>{row.component.type === "earning" ? "Earning" : "Deduction"}</Tag>
                  </TableCell>
                  <TableCell>
                    {v?.formula_basis ? (
                      `${formatRp(v.formula_rate ?? 0)} × ${FORMULA_BASIS_LABEL[v.formula_basis]}`
                    ) : (
                      <Text as="span" style={{ color: "var(--mp-colors-text-secondary)" }}>
                        Fixed amount
                      </Text>
                    )}
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{v ? formatDate(v.effective_date) : "—"}</TableCell>
                  <TableCell align="right">
                    <RowActions
                      label={`Actions for ${row.component.name}`}
                      groups={[
                        [
                          { label: "View details", href },
                          { label: "Edit", hidden: !canEdit, onClick: () => openEdit(row) },
                        ],
                        [
                          {
                            label: "Delete",
                            hidden: !canDelete || row.component.is_default,
                            onClick: () => {
                              setDeleteError(null);
                              setDeleteTarget(row.component);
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

      <PayrollComponentDrawer open={drawerOpen} onOpenChange={setDrawerOpen} prefill={editing} today={today} />

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isLoading={pending}
        object={deleteTarget?.name ?? "payroll component"}
        confirmLabel="Delete component"
        description={
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {deleteError && <Banner variant="danger">{deleteError}</Banner>}
            <Text>This removes the component and its history. Deleted components cannot be restored.</Text>
          </div>
        }
      />
    </>
  );
}
