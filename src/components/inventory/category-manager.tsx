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
  toast,
  usePagedRows,
  useTableSort,
} from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { NameModal } from "./name-modal";
import { updateCategory, deleteCategory } from "@/app/actions/inventory";
import { formatDate, updaterName } from "@/lib/format";
import type { CategoryWithUpdater } from "@/lib/supabase/types";

export const CATEGORY_COLUMNS: ColumnDef[] = [{ key: "lastUpdated", label: "Last updated", defaultHidden: true }];

/**
 * The category list (Pixel Table): Edit (needs `canEdit`) / Delete (needs
 * `canDelete`) per non-default row.
 */
export function CategoryManager({
  categories,
  canEdit,
  canDelete,
  itemCounts = {},
}: {
  categories: CategoryWithUpdater[];
  canEdit: boolean;
  canDelete: boolean;
  itemCounts?: Record<string, number>;
}) {
  const { rows: sorted, sortHead } = useTableSort(categories, {
    name: { type: "text", value: (c) => c.name },
    items: { type: "number", value: (c) => itemCounts[c.id] ?? 0 },
    updated: { type: "date", value: (c) => (c.is_default ? null : c.updated_at) },
  });
  const { pageRows, pagination } = usePagedRows(sorted);
  const hasActions = canEdit || canDelete;
  const router = useRouter();
  const [pending, start] = useTransition();
  const { isVisible } = useColumnVisibility("categories", CATEGORY_COLUMNS);
  const [editing, setEditing] = useState<CategoryWithUpdater | null>(null);
  const [deleting, setDeleting] = useState<CategoryWithUpdater | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function closeDelete() {
    setDeleting(null);
    setDeleteError(null);
  }

  function handleDelete() {
    if (!deleting) return;
    start(async () => {
      const res = await deleteCategory(deleting.id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      toast.success("Category deleted");
      closeDelete();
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
              <TableHeaderCell align="right">{sortHead("items", "Items")}</TableHeaderCell>
              {isVisible("lastUpdated") && <TableHeaderCell>{sortHead("updated", "Last updated")}</TableHeaderCell>}
              {hasActions && <TableHeaderCell aria-label="Actions" />}
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((c) => (
              <TableRow key={c.id}>
                <TableCell>{c.name}</TableCell>
                <TableCell align="right">{itemCounts[c.id] ?? 0}</TableCell>
                {isVisible("lastUpdated") && (
                  <TableCell className="pxl-datatable__td--nowrap">
                    {c.is_default ? (
                      "—"
                    ) : (
                      <>
                        <Text as="span">{formatDate(c.updated_at)}</Text>
                        <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                          {updaterName(c.updater)}
                        </Text>
                      </>
                    )}
                  </TableCell>
                )}
                {hasActions && (
                  <TableCell align="right">
                    {!c.is_default && (
                      <RowActions
                        label={`Actions for ${c.name}`}
                        groups={[
                          [{ label: "Edit", onClick: () => setEditing(c), hidden: !canEdit }],
                          [{ label: "Delete", onClick: () => setDeleting(c), hidden: !canDelete }],
                        ]}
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

      <NameModal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        title="Edit category"
        label="Name"
        initialValue={editing?.name ?? ""}
        maxLength={80}
        submitLabel="Save changes"
        onSubmit={async (name) => {
          const res = await updateCategory(editing!.id, { name });
          if (res.ok) {
            toast.success("Category updated");
            router.refresh();
          }
          return res;
        }}
      />

      <DeleteConfirmModal
        isOpen={!!deleting}
        onClose={closeDelete}
        onConfirm={handleDelete}
        isLoading={pending}
        object={deleting?.name ?? "category"}
        description={
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {deleteError && <Banner variant="danger">{deleteError}</Banner>}
            <Text>Items in this category will become uncategorized.</Text>
          </div>
        }
      />
    </>
  );
}
