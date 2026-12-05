"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Button,
  FormControl,
  Icon,
  Input,
  RowActions,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Tooltip,
  badgeColor,
  toast,
  useTableSort,
} from "@/pixel";
import { SupplierAutocomplete } from "./supplier-autocomplete";
import { ChevronDown, ChevronRight } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { formatDate, formatNo } from "@/lib/format";
import { formatNum, parseDecimal } from "@/lib/units";
import { updatePurchaseRequestItem, submitDraftRequest } from "@/app/actions/purchasing";
import { PurchaseRequestDeleteDialog } from "./purchase-request-delete-dialog";
import type { PurchaseRequestStatus, Updater } from "@/lib/supabase/types";

const STATUS_LABEL: Record<PurchaseRequestStatus, string> = {
  draft: "Draft",
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

type ItemStatus = "pending" | "approved" | "rejected";

export type RequestRowItem = {
  id: string;
  qty: number;
  unit: string;
  status: ItemStatus;
  supplier_id: string | null;
  available_snapshot: number | null;
  available_unit: string | null;
  item: { name: string; unit: string } | null;
};

type Props = {
  id: string;
  number: number;
  status: PurchaseRequestStatus;
  items: RequestRowItem[];
  note: string | null;
  creator: Updater | null;
  createdAt: string;
  isAdmin: boolean;
  canApprove: boolean;
  suppliers: { id: string; name: string }[];
  isOwn: boolean;
  colSpan: number;
  showStatus?: boolean;
  showRequestor?: boolean;
  showRequestDate?: boolean;
  showItems?: boolean;
  showNote?: boolean;
};

/** Request-level status derived from per-item statuses. Adds "Partial" when
 *  some items are decided but others are still pending. */
function requestStatusDisplay(status: PurchaseRequestStatus, items: RequestRowItem[]) {
  const total = items.length;
  if (status === "draft" || total === 0) {
    return { key: status as string, label: STATUS_LABEL[status], note: null as string | null };
  }
  const approved = items.filter((i) => i.status === "approved").length;
  const rejected = items.filter((i) => i.status === "rejected").length;
  const pending = total - approved - rejected;
  const note = total > 1 ? `${approved}/${total} approved` : null;

  if (pending === total) return { key: "pending", label: "Pending", note };
  if (rejected === total) return { key: "rejected", label: "Rejected", note: null };
  if (pending === 0) return { key: "approved", label: "Approved", note };
  return { key: "partial", label: "Partial", note };
}

const stop = (e: MouseEvent) => e.stopPropagation();

export function PurchaseRequestRow({
  id, number, status, items, note, creator, createdAt, isAdmin, canApprove, suppliers, isOwn, colSpan,
  showStatus = true, showRequestor = true, showRequestDate = true, showItems = true, showNote = true,
}: Props) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [, startSubmit] = useTransition();
  const canDelete = isAdmin || (isOwn && (status === "pending" || status === "draft"));
  const canEditDraft = status === "draft" && (isOwn || isAdmin);
  const requestorLabel = creator?.full_name ?? creator?.email ?? "—";
  const display = requestStatusDisplay(status, items);
  const numberText = formatNo(number);
  const { rows: sortedItems, sortHead } = useTableSort(items, {
    item: { type: "text", value: (it) => it.item?.name },
    requested: { type: "number", value: (it) => it.qty },
    available: { type: "number", value: (it) => it.available_snapshot ?? 0 },
    supplier: { type: "text", value: (it) => suppliers.find((s) => s.id === it.supplier_id)?.name },
    status: { type: "text", value: (it) => STATUS_LABEL[it.status] },
  });

  function submitDraft() {
    startSubmit(async () => {
      const res = await submitDraftRequest(id);
      if (!res.ok) {
        // A failed workflow step has no field to sit under (rule/toast-success-only).
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Request submitted");
      router.refresh();
    });
  }

  return (
    <>
      {/* The whole row opens the request's items in place. */}
      <TableRow interactive onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <TableCell onClick={stop}>
          <Tooltip content={open ? "Hide items" : "Show items"} placement="right">
            <Button
              variant="ghost"
              iconOnly
              aria-label={open ? `Hide items of ${numberText}` : `Show items of ${numberText}`}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              <Icon size="sm">{open ? <ChevronDown /> : <ChevronRight />}</Icon>
            </Button>
          </Tooltip>
        </TableCell>
        <TableCell className="pxl-datatable__td--nowrap">{numberText}</TableCell>
        {showStatus && (
          <TableCell>
            <Badge color={badgeColor(display.key)}>{display.label}</Badge>
            {display.note && (
              <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                {display.note}
              </Text>
            )}
          </TableCell>
        )}
        {showRequestor && <TableCell>{requestorLabel}</TableCell>}
        {showRequestDate && <TableCell className="pxl-datatable__td--nowrap">{formatDate(createdAt)}</TableCell>}
        {showItems && <TableCell align="right">{items.length}</TableCell>}
        {showNote && <TableCell>{note ?? "—"}</TableCell>}
        <TableCell align="right" onClick={stop}>
          <RowActions
            label={`Actions for ${numberText}`}
            groups={[
              [{ label: open ? "Hide items" : "View items", onClick: () => setOpen((o) => !o) }],
              [
                { label: "Edit draft", href: `/purchasing/requests/${id}/edit`, hidden: !canEditDraft },
                { label: "Submit request", onClick: submitDraft, hidden: !canEditDraft },
              ],
              [{ label: "Delete", onClick: () => setDeleteOpen(true), hidden: !canDelete }],
            ]}
          />
        </TableCell>
      </TableRow>

      {open && (
        <TableRow>
          <TableCell />
          <TableCell colSpan={colSpan - 1}>
            {items.length === 0 ? (
              <Text size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                No items.
              </Text>
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>{sortHead("item", "Item")}</TableHeaderCell>
                    <TableHeaderCell align="right">{sortHead("requested", "Requested")}</TableHeaderCell>
                    <TableHeaderCell align="right">{sortHead("available", "Available at request")}</TableHeaderCell>
                    <TableHeaderCell>{sortHead("supplier", "Supplier")}</TableHeaderCell>
                    <TableHeaderCell align="right">{sortHead("status", "Status")}</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sortedItems.map((it) => (
                    <RequestItemRow key={it.id} item={it} canApprove={canApprove} suppliers={suppliers} />
                  ))}
                </TableBody>
              </Table>
            )}
          </TableCell>
        </TableRow>
      )}

      <PurchaseRequestDeleteDialog id={id} number={numberText} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </>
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
