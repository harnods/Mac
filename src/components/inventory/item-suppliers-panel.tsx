"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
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
  toast,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { AddSupplierDialog, type SupplierOption } from "@/components/purchasing/add-supplier-dialog";
import { removeItemSupplier, setPrimaryItemSupplier } from "@/app/actions/item-suppliers";
import { formatDate } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { DetailTableEmpty, DetailTableStack, DetailTableToolbar } from "./detail-table-parts";

export type ItemSupplierRow = {
  supplierId: string;
  name: string;
  isPrimary: boolean;
  pic: { name: string; whatsapp: string | null } | null;
  updatedAt: string;
  updaterLabel: string | null;
};

/** "Suppliers" tab on the ingredient detail page. */
export function ItemSuppliersPanel({
  itemId,
  rows,
  suppliers,
  canEdit,
}: {
  itemId: string;
  rows: ItemSupplierRow[];
  /** All suppliers, for the "Add supplier" picker. */
  suppliers: SupplierOption[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [removing, setRemoving] = useState<ItemSupplierRow | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const filtered = rows.filter((r) => r.name.toLowerCase().includes(q.trim().toLowerCase()));

  const { rows: sorted, sortHead } = useTableSort(filtered, {
    supplier: { type: "text", value: (r) => r.name },
    pic: { type: "text", value: (r) => r.pic?.name },
    updated: { type: "date", value: (r) => r.updatedAt },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  function makePrimary(row: ItemSupplierRow) {
    start(async () => {
      const res = await setPrimaryItemSupplier(itemId, row.supplierId);
      if (!res.ok) {
        // A menu action has no field to show the failure next to.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success(`${row.name} is now the primary supplier`);
      router.refresh();
    });
  }

  function closeRemove() {
    setRemoving(null);
    setRemoveError(null);
  }

  function remove() {
    if (!removing) return;
    const row = removing;
    start(async () => {
      const res = await removeItemSupplier(itemId, row.supplierId);
      if (!res.ok) {
        setRemoveError(res.error);
        return;
      }
      toast.success(`${row.name} removed`);
      closeRemove();
      router.refresh();
    });
  }

  return (
    <DetailTableStack>
      <DetailTableToolbar
        query={q}
        onQuery={setQ}
        label="Search suppliers"
        actions={
          canEdit ? (
            <Button variant="tertiary" onClick={() => setAddOpen(true)}>
              Add supplier
            </Button>
          ) : undefined
        }
      />

      {rows.length === 0 ? (
        <DetailTableEmpty>No suppliers yet.</DetailTableEmpty>
      ) : filtered.length === 0 ? (
        <DetailTableEmpty>No suppliers match your search.</DetailTableEmpty>
      ) : (
        <div>
          <Table packed="beforeLast">
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("supplier", "Supplier")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("pic", "PIC")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("updated", "Last updated")}</TableHeaderCell>
                <TableHeaderCell aria-label="Actions" />
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((r) => {
                const href = `/purchasing/suppliers/${r.supplierId}`;
                return (
                  <TableRow key={r.supplierId} interactive onClick={() => router.push(href)}>
                    <TableCell>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                        <Button variant="textLink" href={href} onClick={(e: React.MouseEvent) => e.stopPropagation()}>
                          {r.name}
                        </Button>
                        {r.isPrimary && <Tag size="sm">Primary</Tag>}
                      </span>
                    </TableCell>
                    <TableCell>
                      {r.pic ? (
                        <>
                          <Text as="span" size="body" style={{ display: "block" }}>
                            {r.pic.name}
                          </Text>
                          {r.pic.whatsapp && (
                            <TextLink
                              className="pxl-datatable__sub"
                              href={waLink(r.pic.whatsapp)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {r.pic.whatsapp}
                            </TextLink>
                          )}
                        </>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">
                      <Text as="span" size="body" style={{ display: "block" }}>
                        {formatDate(r.updatedAt)}
                      </Text>
                      {r.updaterLabel && (
                        <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                          {r.updaterLabel}
                        </Text>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <RowActions
                        label={`Actions for ${r.name}`}
                        groups={[
                          [
                            { label: "View details", href },
                            {
                              label: "Set as primary",
                              onClick: () => makePrimary(r),
                              hidden: !canEdit || r.isPrimary || pending,
                            },
                          ],
                          [{ label: "Remove", onClick: () => setRemoving(r), hidden: !canEdit }],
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
      )}

      {canEdit && (
        <AddSupplierDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          itemIds={[itemId]}
          suppliers={suppliers}
          excludeSupplierIds={rows.map((r) => r.supplierId)}
          allowPrimary={rows.length > 0}
        />
      )}

      <DeleteConfirmModal
        isOpen={!!removing}
        onClose={closeRemove}
        onConfirm={remove}
        isLoading={pending}
        object={removing?.name ?? "supplier"}
        title={<>Remove {removing?.name}?</>}
        confirmLabel="Remove"
        description={
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
            {removeError && <Banner variant="danger">{removeError}</Banner>}
            {removing?.isPrimary && rows.length > 1
              ? "This is the primary supplier. The next supplier will become primary."
              : "This ingredient will no longer be linked to this supplier."}
          </div>
        }
      />
    </DetailTableStack>
  );
}
