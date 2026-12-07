"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, FormControl, Input, TableCell, TableRow, Text, badgeColor, toast } from "@/pixel";
import { PagedTable } from "@/components/shared/paged-table";
import { SupplierAutocomplete } from "./supplier-autocomplete";
import { cleanDecimal } from "@/components/shared/decimal";
import { formatNum, parseDecimal } from "@/lib/units";
import { updatePurchaseRequestItem } from "@/app/actions/purchasing";
import { STATUS_LABEL, type ItemStatus, type RequestRowItem } from "@/lib/purchase-requests";

export type { RequestRowItem };

/**
 * A request's items on its detail page: approvers change the qty and the
 * supplier in place and approve or reject each item. Sorts from the headers
 * and loads more rows as you scroll.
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
  if (items.length === 0) return <Text style={{ color: "var(--mp-colors-text-secondary)" }}>No items.</Text>;
  return (
    <PagedTable
      progressive={{ noun: "items" }}
      columns={[
        { label: "Item", sort: "text" },
        { label: "Requested", align: "right", sort: "number" },
        { label: "Available at request", align: "right", sort: "number" },
        { label: "Supplier", sort: "text" },
        { label: "Status", align: "right", sort: "text" },
      ]}
      rows={items.map((it) => ({
        key: it.id,
        sort: [it.item?.name ?? null, Number(it.qty), Number(it.available_snapshot ?? 0), suppliers.find((s) => s.id === it.supplier_id)?.name ?? null, STATUS_LABEL[it.status]],
        node: <RequestItemRow key={it.id} item={it} canApprove={canApprove} suppliers={suppliers} />,
      }))}
    />
  );
}

function RequestItemRow({
  item,
  canApprove,
  suppliers,
}: {
  item: RequestRowItem;
  canApprove: boolean;
  suppliers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [deciding, setDeciding] = useState<ItemStatus | null>(null);
  const [qty, setQty] = useState(item.qty != null ? String(item.qty) : "");
  const [qtyError, setQtyError] = useState<string | null>(null);

  const available = item.available_snapshot ?? 0;
  const availableLabel = `${formatNum(Number(available))} ${item.available_unit ?? item.item?.unit ?? ""}`.trim();
  const supplierName = suppliers.find((s) => s.id === item.supplier_id)?.name ?? "—";
  const itemName = item.item?.name ?? "item";

  function save(patch: { qty?: number | null; supplier_id?: string | null; status?: ItemStatus }, okMsg?: string) {
    start(async () => {
      const res = await updatePurchaseRequestItem(item.id, patch);
      setDeciding(null);
      if (!res.ok) {
        // An inline save failing on the server: no field-level cause to show.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      if (okMsg) toast.success(okMsg);
      router.refresh();
    });
  }

  function saveQtyOnBlur() {
    const parsed = qty.trim() ? parseDecimal(qty) : null;
    if (parsed === item.qty) {
      setQtyError(null);
      return;
    }
    if (parsed == null || parsed <= 0) {
      setQtyError("Qty must be more than 0");
      return;
    }
    setQtyError(null);
    save({ qty: parsed }, "Qty updated");
  }

  function decide(next: ItemStatus) {
    setDeciding(next);
    save({ status: next }, next === "approved" ? "Item approved" : "Item rejected");
  }

  return (
    <TableRow>
      <TableCell>{item.item?.name ?? "—"}</TableCell>

      {/* Requested qty — approvers edit it in place, saved on blur. */}
      <TableCell align="right">
        {canApprove ? (
          <div style={{ display: "inline-flex", alignItems: "flex-start", gap: "var(--mp-spacing-2)" }}>
            <FormControl isInvalid={!!qtyError} errorMessage={qtyError}>
              <Input
                inputMode="decimal"
                aria-label={`Requested qty of ${itemName}`}
                value={qty}
                onChange={(e) => {
                  setQty(cleanDecimal(e.target.value));
                  setQtyError(null);
                }}
                onBlur={saveQtyOnBlur}
                isInvalid={!!qtyError}
                style={{ width: "var(--mp-spacing-24)", textAlign: "right" }}
              />
            </FormControl>
            <Text as="span" size="body" style={{ lineHeight: "var(--mp-sizes-9)" }}>
              {item.unit}
            </Text>
          </div>
        ) : item.qty ? (
          `${formatNum(Number(item.qty))} ${item.unit}`
        ) : (
          "—"
        )}
      </TableCell>

      {/* Available at request (snapshot) */}
      <TableCell align="right" className="pxl-datatable__td--nowrap">
        {availableLabel}
      </TableCell>

      {/* Supplier — clearing it removes the supplier. */}
      <TableCell>
        {canApprove ? (
          <div style={{ minWidth: "var(--mp-spacing-64)" }}>
            <SupplierAutocomplete
              aria-label={`Supplier for ${itemName}`}
              suppliers={suppliers}
              value={item.supplier_id}
              onChange={(v) => save({ supplier_id: v }, "Supplier updated")}
              isClearable
            />
          </div>
        ) : (
          supplierName
        )}
      </TableCell>

      {/* Status + per-item approve / reject */}
      <TableCell align="right">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: "var(--mp-spacing-2)",
          }}
        >
          {item.status !== "pending" && (
            <Badge color={badgeColor(item.status)}>{STATUS_LABEL[item.status]}</Badge>
          )}
          {canApprove && item.status !== "approved" && (
            <Button variant="secondary" isLoading={pending && deciding === "approved"} onClick={() => decide("approved")}>
              Approve
            </Button>
          )}
          {canApprove && item.status !== "rejected" && (
            <Button variant="secondary" isLoading={pending && deciding === "rejected"} onClick={() => decide("rejected")}>
              Reject
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
