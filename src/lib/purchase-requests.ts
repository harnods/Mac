import type { PurchaseRequestStatus } from "@/lib/supabase/types";

export const STATUS_LABEL: Record<PurchaseRequestStatus, string> = {
  draft: "Draft",
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

export type ItemStatus = "pending" | "approved" | "rejected";

export type RequestRowItem = {
  id: string;
  item_id?: string;
  qty: number | null;
  approved_qty: number | null;
  unit: string;
  status: ItemStatus;
  supplier_id: string | null;
  available_snapshot: number | null;
  available_unit: string | null;
  item: { name: string; unit: string } | null;
};

/** Request-level status derived from per-item statuses: "Partial" when some
 *  items are decided but others are still pending. Shown as a badge only. */
export function requestStatusDisplay(status: PurchaseRequestStatus, items: { status: ItemStatus }[]) {
  const total = items.length;
  if (status === "draft" || total === 0) {
    return { key: status as string, label: STATUS_LABEL[status] };
  }
  const approved = items.filter((i) => i.status === "approved").length;
  const rejected = items.filter((i) => i.status === "rejected").length;
  const pending = total - approved - rejected;

  if (pending === total) return { key: "pending", label: "Pending" };
  if (rejected === total) return { key: "rejected", label: "Rejected" };
  if (pending === 0) return { key: "approved", label: "Approved" };
  return { key: "partial", label: "Partial" };
}


export type PurchaseOrderStatus = "ordered" | "received" | "cancelled";

export const PO_STATUS: Record<PurchaseOrderStatus, { label: string; color: "information" | "completed" | "critical" }> = {
  ordered: { label: "Ordered", color: "information" },
  received: { label: "Received", color: "completed" },
  cancelled: { label: "Cancelled", color: "critical" },
};
