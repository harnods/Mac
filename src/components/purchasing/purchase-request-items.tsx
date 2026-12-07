"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Autocomplete,
  Badge,
  Banner,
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
import { formatNum, parseDecimal, unitOptionsForItem } from "@/lib/units";
import { formatNo } from "@/lib/format";
import { addPurchaseRequestItem, updatePurchaseRequestItem } from "@/app/actions/purchasing";
import { STATUS_LABEL, type ItemStatus, type RequestRowItem } from "@/lib/purchase-requests";

export type { RequestRowItem };

type Patch = { approved_qty?: number | null; supplier_id?: string | null; status?: ItemStatus };

/**
 * A request's items on its detail page, read only. The requested qty stays as
 * asked; approvers approve an item with the qty they approve (and its
 * supplier) in a dialog, or reject it, from its row menu. Sorts from the
 * headers and loads more rows as you scroll.
 */
export type AddableItem = {
  id: string;
  name: string;
  unit: string;
  purchase_unit?: string | null;
  item_unit_conversions?: { from_unit: string; factor: number; to_unit: string }[];
};

export function PurchaseRequestItems({
  items,
  canApprove,
  suppliers,
  orders,
}: {
  items: RequestRowItem[];
  canApprove: boolean;
  suppliers: { id: string; name: string }[];
  /** The purchase order each request item is on (not cancelled), by request item id. */
  orders: Record<string, { id: string; number: number }>;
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
          { label: "Approved", align: "right", sort: "number" },
          { label: "Unit", className: "pxl-datatable__unit" },
          { label: "Supplier", sort: "text" },
          { label: "Status", sort: "text" },
          { label: "Purchase order", sort: "number" },
          ...(canApprove ? [{ label: "", "aria-label": "Actions" }] : []),
        ]}
        rows={items.map((it) => {
          const name = it.item?.name ?? "Deleted item";
          return {
            key: it.id,
            sort: [name, Number(it.qty), it.approved_qty == null ? null : Number(it.approved_qty), null, supplierName(it.supplier_id), STATUS_LABEL[it.status], orders[it.id]?.number ?? null, null],
            node: (
              <TableRow key={it.id}>
                <TableCell>
                  {name}
                  {it.qty == null && it.status === "approved" && (
                    <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                      Added at approval
                    </Text>
                  )}
                </TableCell>
                <TableCell align="right">{it.qty ? formatNum(Number(it.qty)) : "—"}</TableCell>
                <TableCell align="right">{it.status === "approved" && it.approved_qty != null ? formatNum(Number(it.approved_qty)) : "—"}</TableCell>
                <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{it.unit}</TableCell>
                <TableCell>{supplierName(it.supplier_id) ?? "—"}</TableCell>
                <TableCell>
                  <Badge color={badgeColor(it.status)}>{STATUS_LABEL[it.status]}</Badge>
                </TableCell>
                <TableCell className="pxl-datatable__td--nowrap">
                  {orders[it.id] ? (
                    <Button variant="textLink" href={`/purchasing/purchases/${orders[it.id].id}`}>
                      {formatNo(orders[it.id].number)}
                    </Button>
                  ) : (
                    "—"
                  )}
                </TableCell>
                {canApprove && (
                  <TableCell align="right">
                    {/* An item on a purchase order is settled: change the order instead. */}
                    {!orders[it.id] && <RowActions
                      label={`Actions for ${name}`}
                      groups={[
                        [
                          { label: "Approve", onClick: () => setEditing(it), hidden: it.status === "approved" },
                          { label: "Edit approval", onClick: () => setEditing(it), hidden: it.status !== "approved" },
                          { label: "Reject", onClick: () => save(it.id, { status: "rejected" }, "Item rejected"), hidden: it.status === "rejected" },
                        ],
                      ]}
                    />}
                  </TableCell>
                )}
              </TableRow>
            ),
          };
        })}
      />
      {editing && (
        <ApproveItemModal
          key={editing.id}
          item={editing}
          suppliers={suppliers}
          onClose={() => setEditing(null)}
          onSave={async (patch) => {
            if (await save(editing.id, { ...patch, status: "approved" }, editing.status === "approved" ? "Approval updated" : "Item approved")) setEditing(null);
          }}
        />
      )}
    </>
  );
}

/** Approve an item: the qty approved (the requested qty to start with) and its supplier. */
function ApproveItemModal({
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
  const initialQty = item.approved_qty ?? item.qty;
  const [qty, setQty] = useState(initialQty != null ? String(initialQty) : "");
  const [supplierId, setSupplierId] = useState<string | null>(item.supplier_id);
  const [qtyError, setQtyError] = useState<string | null>(null);
  const [supplierError, setSupplierError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    const parsed = qty.trim() ? parseDecimal(qty) : null;
    if (parsed == null || parsed <= 0) setQtyError("Qty must be more than 0");
    // The supplier decides which purchase order the item goes on.
    if (!supplierId) setSupplierError("Choose a supplier");
    if (parsed == null || parsed <= 0 || !supplierId) return;
    setSaving(true);
    await onSave({ approved_qty: parsed, supplier_id: supplierId });
    setSaving(false);
  }

  return (
    <Modal isOpen onClose={onClose} size="sm">
      <ModalContent>
        <ModalHeader>
          {item.status === "approved" ? "Edit approval" : "Approve"} {item.item?.name ?? "item"}
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            <FormControl
              label="Approved qty"
              htmlFor="request-item-qty"
              isRequired
              isInvalid={!!qtyError}
              errorMessage={qtyError}
              helpText={`${item.qty != null ? `Requested ${formatNum(Number(item.qty))} ${item.unit}. ` : ""}In stock when requested: ${formatNum(Number(item.available_snapshot ?? 0))} ${item.available_unit ?? item.item?.unit ?? ""}.`}
            >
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
            <FormControl label="Supplier" isRequired isInvalid={!!supplierError} errorMessage={supplierError}>
              <SupplierAutocomplete
                aria-label="Supplier"
                suppliers={suppliers}
                value={supplierId}
                onChange={(v) => {
                  setSupplierId(v);
                  setSupplierError(null);
                }}
                isClearable
              />
            </FormControl>
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} isLoading={saving}>
              {item.status === "approved" ? "Save" : "Approve"}
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/** "Add item" on a request's Items section: an approver adds an item the requester didn't ask for, approved. */
export function AddRequestItem({ requestId, items, suppliers, taken }: { requestId: string; items: AddableItem[]; suppliers: { id: string; name: string }[]; taken: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [itemId, setItemId] = useState<string | null>(null);
  const [unit, setUnit] = useState<string | null>(null);
  const [qty, setQty] = useState("");
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const item = items.find((i) => i.id === itemId);
  const units = item ? unitOptionsForItem(item) : [];

  function close() {
    setOpen(false);
    setItemId(null);
    setUnit(null);
    setQty("");
    setSupplierId(null);
    setErrors({});
    setServerError(null);
  }

  async function submit() {
    const parsed = qty.trim() ? parseDecimal(qty) : null;
    const next: Record<string, string> = {};
    if (!itemId) next.item = "Choose an item";
    if (parsed == null || parsed <= 0) next.qty = "Qty must be more than 0";
    if (!unit) next.unit = "Choose a unit";
    if (!supplierId) next.supplier = "Choose a supplier";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    const res = await addPurchaseRequestItem(requestId, { item_id: itemId, qty: parsed, unit, supplier_id: supplierId });
    setSaving(false);
    if (!res.ok) {
      setServerError(res.error);
      return;
    }
    toast.success("Item added");
    close();
    router.refresh();
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Add item
      </Button>
      <Modal isOpen={open} onClose={close} size="sm">
        <ModalContent>
          <ModalHeader>
            Add item
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormControl label="Item" isRequired isInvalid={!!errors.item} errorMessage={errors.item}>
                <Autocomplete
                  aria-label="Item"
                  isFullWidth
                  isInvalid={!!errors.item}
                  value={itemId}
                  onChange={(v) => {
                    setItemId(v);
                    setUnit(items.find((i) => i.id === v)?.unit ?? null);
                    setErrors((e) => ({ ...e, item: "" }));
                  }}
                  options={items.filter((i) => !taken.includes(i.id)).map((i) => ({ value: i.id, label: i.name }))}
                />
              </FormControl>
              <div style={{ display: "flex", gap: "var(--mp-spacing-3)", alignItems: "flex-start" }}>
                <div style={{ flex: 1 }}>
                  <FormControl label="Approved qty" htmlFor="add-item-qty" isRequired isInvalid={!!errors.qty} errorMessage={errors.qty}>
                    <Input
                      id="add-item-qty"
                      inputMode="decimal"
                      isFullWidth
                      value={qty}
                      isInvalid={!!errors.qty}
                      onChange={(e) => {
                        setQty(cleanDecimal(e.target.value));
                        setErrors((x) => ({ ...x, qty: "" }));
                      }}
                    />
                  </FormControl>
                </div>
                <div style={{ flex: 1 }}>
                  <FormControl label="Unit" isRequired isInvalid={!!errors.unit} errorMessage={errors.unit}>
                    <Autocomplete
                      aria-label="Unit"
                      isFullWidth
                      isSearchable={false}
                      isDisabled={!item}
                      value={unit}
                      onChange={(v) => setUnit(v)}
                      options={units.map((u) => ({ value: u, label: u }))}
                    />
                  </FormControl>
                </div>
              </div>
              <FormControl label="Supplier" isRequired isInvalid={!!errors.supplier} errorMessage={errors.supplier}>
                <SupplierAutocomplete
                  aria-label="Supplier"
                  suppliers={suppliers}
                  value={supplierId}
                  onChange={(v) => {
                    setSupplierId(v);
                    setErrors((x) => ({ ...x, supplier: "" }));
                  }}
                  isClearable
                />
              </FormControl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button onClick={submit} isLoading={saving}>
                Add item
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
