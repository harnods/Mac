"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Button,
  ButtonGroup,
  FormControl,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  RowActions,
  TableCell,
  TableRow,
  Text,
  badgeColor,
  toast,
} from "@/pixel";
import { PagedTable } from "@/components/shared/paged-table";
import { SupplierAutocomplete } from "./supplier-autocomplete";
import { cleanDecimal } from "@/components/shared/decimal";
import { formatNum, parseDecimal } from "@/lib/units";
import { updatePurchaseRequestItem } from "@/app/actions/purchasing";
import { STATUS_LABEL, type ItemStatus, type RequestRowItem } from "@/lib/purchase-requests";

export type { RequestRowItem };

type Patch = { qty?: number | null; supplier_id?: string | null; status?: ItemStatus };

/**
 * A request's items on its detail page, read only. Approvers approve, reject
 * or edit an item (qty and supplier, in a dialog) from its row menu. Sorts
 * from the headers and loads more rows as you scroll.
 */
export function PurchaseRequestItems({
  items,
  canApprove,
  suppliers,
}: {
  items: RequestRowItem[];
  canApprove: boolean;
  suppliers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [editing, setEditing] = useState<RequestRowItem | null>(null);
  const supplierName = (id: string | null) => suppliers.find((s) => s.id === id)?.name ?? null;

  function save(id: string, patch: Patch, okMsg: string) {
    return new Promise<boolean>((resolve) =>
      start(async () => {
        const res = await updatePurchaseRequestItem(id, patch);
        if (!res.ok) {
          // A workflow step failing on the server: no field to sit under.
          toast.error(res.error); // pixel-police-allow-toast-error
          resolve(false);
          return;
        }
        toast.success(okMsg);
        router.refresh();
        resolve(true);
      }),
    );
  }

  if (items.length === 0) return <Text style={{ color: "var(--mp-colors-text-secondary)" }}>No items.</Text>;
  return (
    <>
      <PagedTable
        progressive={{ noun: "items" }}
        columns={[
          { label: "Item", sort: "text" },
          { label: "Requested", align: "right", sort: "number" },
          { label: "Unit", className: "pxl-datatable__unit" },
          { label: "Available at request", align: "right", sort: "number" },
          { label: "Supplier", sort: "text" },
          { label: "Status", sort: "text" },
          ...(canApprove ? [{ label: "", "aria-label": "Actions" }] : []),
        ]}
        rows={items.map((it) => {
          const name = it.item?.name ?? "Deleted item";
          const available = `${formatNum(Number(it.available_snapshot ?? 0))} ${it.available_unit ?? it.item?.unit ?? ""}`.trim();
          return {
            key: it.id,
            sort: [name, Number(it.qty), null, Number(it.available_snapshot ?? 0), supplierName(it.supplier_id), STATUS_LABEL[it.status], null],
            node: (
              <TableRow key={it.id}>
                <TableCell>{name}</TableCell>
                <TableCell align="right">{it.qty ? formatNum(Number(it.qty)) : "—"}</TableCell>
                <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{it.unit}</TableCell>
                <TableCell align="right" className="pxl-datatable__td--nowrap">
                  {available}
                </TableCell>
                <TableCell>{supplierName(it.supplier_id) ?? "—"}</TableCell>
                <TableCell>
                  <Badge color={badgeColor(it.status)}>{STATUS_LABEL[it.status]}</Badge>
                </TableCell>
                {canApprove && (
                  <TableCell align="right">
                    <RowActions
                      label={`Actions for ${name}`}
                      groups={[
                        [
                          { label: "Approve", onClick: () => save(it.id, { status: "approved" }, "Item approved"), hidden: it.status === "approved" },
                          { label: "Reject", onClick: () => save(it.id, { status: "rejected" }, "Item rejected"), hidden: it.status === "rejected" },
                        ],
                        [{ label: "Edit item", onClick: () => setEditing(it) }],
                      ]}
                    />
                  </TableCell>
                )}
              </TableRow>
            ),
          };
        })}
      />
      {editing && (
        <EditItemModal
          key={editing.id}
          item={editing}
          suppliers={suppliers}
          onClose={() => setEditing(null)}
          onSave={async (patch) => {
            if (await save(editing.id, patch, "Item updated")) setEditing(null);
          }}
        />
      )}
    </>
  );
}

/** Change an item's requested qty and its supplier. */
function EditItemModal({
  item,
  suppliers,
  onClose,
  onSave,
}: {
  item: RequestRowItem;
  suppliers: { id: string; name: string }[];
  onClose: () => void;
  onSave: (patch: Patch) => Promise<void>;
}) {
  const [qty, setQty] = useState(item.qty != null ? String(item.qty) : "");
  const [supplierId, setSupplierId] = useState<string | null>(item.supplier_id);
  const [qtyError, setQtyError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    const parsed = qty.trim() ? parseDecimal(qty) : null;
    if (parsed == null || parsed <= 0) {
      setQtyError("Qty must be more than 0");
      return;
    }
    setSaving(true);
    await onSave({ qty: parsed, supplier_id: supplierId });
    setSaving(false);
  }

  return (
    <Modal isOpen onClose={onClose} size="sm">
      <ModalContent>
        <ModalHeader>
          Edit {item.item?.name ?? "item"}
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            <FormControl label="Requested qty" htmlFor="request-item-qty" isRequired isInvalid={!!qtyError} errorMessage={qtyError}>
              <Input
                id="request-item-qty"
                inputMode="decimal"
                value={qty}
                suffix={item.unit}
                isInvalid={!!qtyError}
                onChange={(e) => {
                  setQty(cleanDecimal(e.target.value));
                  setQtyError(null);
                }}
              />
            </FormControl>
            <FormControl label="Supplier">
              <SupplierAutocomplete aria-label="Supplier" suppliers={suppliers} value={supplierId} onChange={setSupplierId} isClearable />
            </FormControl>
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} isLoading={saving}>
              Save
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
