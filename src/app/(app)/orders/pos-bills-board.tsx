"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  Divider,
  EmptyState,
  FormControl,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  Skeleton,
  Tag,
  Text,
  toast,
} from "@/pixel";
import { settleOrderItems, settleTableBill } from "@/app/actions/orders";
import { createClient } from "@/lib/supabase/client";
import { formatRp } from "@/lib/format";
import { calculateOrderCharges, formatRate, PBJT_RATE, SERVICE_CHARGE_RATE } from "@/lib/order-charges";

const OPEN_STATUSES = ["new", "preparing", "ready"];

export type PosTable = {
  id: string;
  name: string;
  code: string;
};

export type PosBillOrder = {
  id: string;
  order_number: string;
  table_id: string;
  table_name_snapshot: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  status: "new" | "preparing" | "ready" | "completed";
  total: number;
  created_at: string;
  updated_at: string;
  order_items: OrderLine[];
};

type OrderLine = {
  id: string;
  name_snapshot: string;
  qty: number;
  unit_price: number;
  line_total: number;
  closed_at: string | null;
};

type PosBill = {
  id: string;
  tableId: string;
  tableName: string;
  orderCount: number;
  subtotal: number;
  total: number;
  statuses: string[];
  orderIds: string[];
  itemIds: string[];
  orderNumbers: string[];
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
};

type OrderDetail = {
  id: string;
  order_number: string;
  subtotal: number;
  service_charge: number;
  tax_total: number;
  total: number;
  order_items: OrderLine[];
};

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDuration(fromIso: string, toIso: string) {
  const minutes = Math.max(0, Math.floor((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60000));
  if (minutes < 1) return "less than 1 min";
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours < 24) return remainingMinutes > 0 ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`;

  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours > 0 ? `${days} day ${remainingHours} hr` : `${days} day`;
}

function getTableName(order: PosBillOrder) {
  return order.table_name_snapshot ?? order.customer_name ?? order.customer_phone ?? "Untitled table";
}

function groupOpenBills(orders: PosBillOrder[]) {
  const map = new Map<string, PosBill>();
  for (const order of orders.filter((item) => OPEN_STATUSES.includes(item.status))) {
    const openItems = order.order_items.filter((item) => !item.closed_at);
    if (openItems.length === 0) continue;
    const subtotal = openItems.reduce((sum, item) => sum + Number(item.line_total), 0);
    const existing = map.get(order.table_id);
    if (existing) {
      existing.orderCount++;
      existing.subtotal += subtotal;
      existing.orderIds.push(order.id);
      existing.itemIds.push(...openItems.map((item) => item.id));
      existing.orderNumbers.push(order.order_number);
      if (!existing.statuses.includes(order.status)) existing.statuses.push(order.status);
      if (order.created_at < existing.createdAt) existing.createdAt = order.created_at;
      if (order.updated_at > existing.updatedAt) existing.updatedAt = order.updated_at;
    } else {
      map.set(order.table_id, {
        id: order.table_id,
        tableId: order.table_id,
        tableName: getTableName(order),
        orderCount: 1,
        subtotal,
        total: 0,
        statuses: [order.status],
        orderIds: [order.id],
        itemIds: openItems.map((item) => item.id),
        orderNumbers: [order.order_number],
        createdAt: order.created_at,
        updatedAt: order.updated_at,
        closedAt: null,
      });
    }
  }
  return [...map.values()]
    .map((bill) => ({ ...bill, total: calculateOrderCharges(bill.subtotal).total }))
    .sort((a, b) => a.tableName.localeCompare(b.tableName));
}

function groupClosedBills(orders: PosBillOrder[]) {
  const map = new Map<string, PosBill>();
  for (const order of orders) {
    for (const item of order.order_items.filter((line) => line.closed_at)) {
      const closedAt = item.closed_at!;
      const closedBucket = closedAt.slice(0, 16);
      const key = `${order.table_id}:${closedBucket}`;
      const subtotal = Number(item.line_total);
      const existing = map.get(key);
      if (existing) {
        if (!existing.orderIds.includes(order.id)) {
          existing.orderCount++;
          existing.orderIds.push(order.id);
          existing.orderNumbers.push(order.order_number);
        }
        existing.subtotal += subtotal;
        existing.itemIds.push(item.id);
        if (order.created_at < existing.createdAt) existing.createdAt = order.created_at;
        if (closedAt > existing.updatedAt) existing.updatedAt = closedAt;
        if (!existing.closedAt || closedAt > existing.closedAt) existing.closedAt = closedAt;
      } else {
        map.set(key, {
          id: key,
          tableId: order.table_id,
          tableName: getTableName(order),
          orderCount: 1,
          subtotal,
          total: 0,
          statuses: ["completed"],
          orderIds: [order.id],
          itemIds: [item.id],
          orderNumbers: [order.order_number],
          createdAt: order.created_at,
          updatedAt: closedAt,
          closedAt,
        });
      }
    }
  }
  return [...map.values()]
    .map((bill) => ({ ...bill, total: calculateOrderCharges(bill.subtotal).total }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 30);
}

/* ── Layout pieces (token-only inline styles; the board is not a table) ── */

const secondary: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
const card: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "var(--mp-spacing-3)",
  padding: "var(--mp-spacing-3) var(--mp-spacing-4)",
  border: "var(--mp-border-widths-sm) solid var(--pxl-border-default)",
  borderRadius: "var(--pxl-radius-md)",
  background: "var(--mp-colors-background-surface)",
};
const spread: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--mp-spacing-3)",
};
const stack = (gap: string): CSSProperties => ({ display: "flex", flexDirection: "column", gap });

/** One label/amount line of a bill's totals. */
function AmountRow({ label, value, strong = false }: { label: ReactNode; value: number; strong?: boolean }) {
  return (
    <div style={spread}>
      <Text as="span" size={strong ? "h3" : "body"} weight={strong ? "semiBold" : "regular"} style={strong ? undefined : secondary}>
        {label}
      </Text>
      <Text as="span" size={strong ? "h3" : "body"} weight={strong ? "semiBold" : "regular"}>
        {formatRp(value)}
      </Text>
    </div>
  );
}

/** A board column: heading with its count, then the cards (or an inline empty state). */
function BoardColumn({ title, count, empty, children }: { title: string; count: number; empty: string; children: ReactNode }) {
  return (
    <section style={stack("var(--mp-spacing-3)")}>
      <div style={spread}>
        <Text as="h2" size="h3" weight="semiBold">
          {title}
        </Text>
        <Tag size="sm">{count}</Tag>
      </div>
      {count === 0 ? <EmptyState inline title={empty} /> : <div style={stack("var(--mp-spacing-3)")}>{children}</div>}
    </section>
  );
}

function BillCard({
  bill,
  closed = false,
  onView,
  paymentMethods,
}: {
  bill: PosBill;
  closed?: boolean;
  onView: (bill: PosBill) => void;
  paymentMethods: string[];
}) {
  const [settling, startSettle] = useTransition();
  const [settleOpen, setSettleOpen] = useState(false);
  const [method, setMethod] = useState(paymentMethods[0] ?? "");
  const [methodError, setMethodError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();

  function closeSettle() {
    setSettleOpen(false);
    setMethodError(null);
    setServerError(null);
  }

  function settle() {
    if (paymentMethods.length === 0) return;
    if (!method) {
      setMethodError("Pilih metode pembayaran");
      return;
    }
    startSettle(async () => {
      const res = await settleTableBill(bill.tableId, method);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(`Bill ${bill.tableName} lunas — tercatat di Sales`);
      closeSettle();
      router.refresh();
    });
  }

  return (
    <div style={card}>
      <div style={{ ...spread, alignItems: "flex-start" }}>
        <div style={{ ...stack("var(--mp-spacing-1)"), minWidth: 0 }}>
          <Text as="span" size="h3" weight="semiBold">
            {bill.tableName}
          </Text>
          <Text as="span" size="body-small" style={secondary}>
            {bill.orderCount} order{bill.orderCount === 1 ? "" : "s"} · {bill.orderNumbers.join(", ")}
          </Text>
        </div>
        <Text as="span" size="body-small" style={{ ...secondary, whiteSpace: "nowrap" }}>
          {formatTime(bill.updatedAt)}
        </Text>
      </div>

      <Divider />

      <div style={spread}>
        <Text as="span" size="body" weight="semiBold">
          {formatRp(bill.total)}
        </Text>
        <ButtonGroup>
          <Button variant="secondary" onClick={() => onView(bill)}>
            View details
          </Button>
          {!closed && (
            <Button variant="secondary" onClick={() => setSettleOpen(true)}>
              Settle &amp; pay
            </Button>
          )}
        </ButtonGroup>
      </div>

      <Modal isOpen={settleOpen} onClose={closeSettle} size="sm">
        <ModalContent>
          <ModalHeader>
            Settle {bill.tableName}
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={stack("var(--mp-spacing-5)")}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <AmountRow label="Total" value={bill.total} strong />
              {paymentMethods.length === 0 ? (
                <Banner variant="warning">Belum ada metode pembayaran. Tambahkan di Settings → Payment methods.</Banner>
              ) : (
                <FormControl
                  label="Metode pembayaran"
                  htmlFor={`settle-method-${bill.id}`}
                  isRequired
                  isInvalid={!!methodError}
                  errorMessage={methodError}
                >
                  <Select
                    id={`settle-method-${bill.id}`}
                    isFullWidth
                    isInvalid={!!methodError}
                    placeholder="Pilih metode"
                    value={method}
                    onChange={(e) => {
                      setMethod(e.target.value);
                      setMethodError(null);
                    }}
                    options={paymentMethods.map((m) => ({ value: m, label: m }))}
                  />
                </FormControl>
              )}
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={closeSettle}>
                Batal
              </Button>
              {paymentMethods.length > 0 && (
                <Button onClick={settle} isLoading={settling}>
                  Settle &amp; pay
                </Button>
              )}
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}

export function PosBillsBoard({
  initialOrders,
  paymentMethods = [],
}: {
  initialOrders: PosBillOrder[];
  paymentMethods?: string[];
}) {
  const router = useRouter();
  const supabase = useRef(createClient());
  const [selectedBill, setSelectedBill] = useState<PosBill | null>(null);
  const [orderDetails, setOrderDetails] = useState<OrderDetail[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
  const [closingSelected, startCloseSelected] = useTransition();
  const [splitMethod, setSplitMethod] = useState(paymentMethods[0] ?? "");
  const [detailError, setDetailError] = useState<string | null>(null);
  const [methodError, setMethodError] = useState<string | null>(null);
  const openBills = useMemo(() => groupOpenBills(initialOrders), [initialOrders]);
  const closedBills = useMemo(() => groupClosedBills(initialOrders), [initialOrders]);

  useEffect(() => {
    const client = supabase.current;
    const channel = client
      .channel("pos-bills-board")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        router.refresh();
      })
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  }, [router]);

  async function openBillDetails(bill: PosBill) {
    setSelectedBill(bill);
    setDetailError(null);
    setMethodError(null);
    setLoadingDetails(true);
    const { data } = await supabase.current
      .from("orders")
      .select("id, order_number, subtotal, service_charge, tax_total, total, order_items(id, name_snapshot, qty, unit_price, line_total, closed_at)")
      .in("id", bill.orderIds)
      .order("created_at", { ascending: true });

    setOrderDetails((data ?? []) as unknown as OrderDetail[]);
    setSelectedItemIds(new Set(bill.itemIds));
    setLoadingDetails(false);
  }

  const detailItems = orderDetails.flatMap((order) =>
    order.order_items
      .filter((item) => selectedBill?.itemIds.includes(item.id))
      .map((item) => ({ ...item, orderNumber: order.order_number })),
  );
  const selectedSubtotal = detailItems
    .filter((item) => selectedItemIds.has(item.id))
    .reduce((sum, item) => sum + Number(item.line_total), 0);
  const detailSubtotal = selectedBill?.closedAt ? selectedBill.subtotal : selectedSubtotal;
  const detailCharges = calculateOrderCharges(detailSubtotal);
  const detailServiceCharge = detailCharges.serviceCharge;
  const detailTaxTotal = detailCharges.taxTotal;
  const detailTotal = detailCharges.total;
  const agingEnd = selectedBill?.closedAt ?? new Date().toISOString();
  const canSplit = !!selectedBill && !selectedBill.closedAt;

  function printBill() {
    // rule/btn-no-disabled-validation: Print stays clickable; say why inline.
    if (canSplit && selectedItemIds.size === 0) {
      setDetailError("Pilih minimal satu item.");
      return;
    }
    window.print();
  }

  function toggleItem(itemId: string) {
    setDetailError(null);
    setSelectedItemIds((current) => {
      const next = new Set(current);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  function settleSelectedItems() {
    if (selectedItemIds.size === 0) {
      setDetailError("Pilih minimal satu item.");
      return;
    }
    if (!splitMethod) {
      setMethodError("Pilih metode pembayaran");
      return;
    }
    const ids = [...selectedItemIds];
    startCloseSelected(async () => {
      const res = await settleOrderItems(ids, splitMethod);
      if (!res.ok) {
        setDetailError(res.error);
        return;
      }
      toast.success("Item terpilih lunas — tercatat di Sales");
      setSelectedBill(null);
      router.refresh();
    });
  }

  return (
    <>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, var(--mp-sizes-sm)), 1fr))",
          gap: "var(--mp-spacing-6)",
          alignItems: "start",
        }}
      >
        <BoardColumn title="Open bills" count={openBills.length} empty="No open bills">
          {openBills.map((bill) => (
            <BillCard key={bill.id} bill={bill} onView={openBillDetails} paymentMethods={paymentMethods} />
          ))}
        </BoardColumn>

        <BoardColumn title="Closed bills" count={closedBills.length} empty="No closed bills">
          {closedBills.map((bill) => (
            <BillCard key={bill.id} bill={bill} closed onView={openBillDetails} paymentMethods={paymentMethods} />
          ))}
        </BoardColumn>
      </div>

      <Modal isOpen={!!selectedBill} onClose={() => setSelectedBill(null)} size="md">
        <ModalContent>
          <ModalHeader>
            {selectedBill?.tableName}
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            {loadingDetails ? (
              <div style={stack("var(--mp-spacing-3)")} aria-busy="true">
                <Skeleton width="60%" height={20} />
                <Skeleton width="80%" height={20} />
                <Skeleton width="40%" height={20} />
              </div>
            ) : (
              <div style={stack("var(--mp-spacing-5)")}>
                {detailError && <Banner variant="danger">{detailError}</Banner>}

                {selectedBill && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--mp-spacing-4)" }}>
                    <div style={stack("var(--mp-spacing-1)")}>
                      <Text as="span" size="body-small" style={secondary}>
                        Created
                      </Text>
                      <Text as="span" size="body">
                        {formatDateTime(selectedBill.createdAt)}
                      </Text>
                    </div>
                    <div style={stack("var(--mp-spacing-1)")}>
                      <Text as="span" size="body-small" style={secondary}>
                        Closed
                      </Text>
                      <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                        <Text as="span" size="body">
                          {selectedBill.closedAt ? formatDateTime(selectedBill.closedAt) : "Not closed yet"}
                        </Text>
                        <Tag size="sm">{formatDuration(selectedBill.createdAt, agingEnd)}</Tag>
                      </span>
                    </div>
                  </div>
                )}

                {orderDetails.map((order, orderIndex) => {
                  const visibleItems = order.order_items.filter((item) => selectedBill?.itemIds.includes(item.id));
                  if (visibleItems.length === 0) return null;
                  return (
                    <div key={order.id} style={stack("var(--mp-spacing-2)")}>
                      <Text as="span" size="body-small" weight="semiBold" style={secondary}>
                        Order #{orderIndex + 1} · {order.order_number}
                      </Text>
                      {visibleItems.map((item) => (
                        <div key={item.id} style={spread}>
                          {canSplit ? (
                            <Checkbox
                              checked={selectedItemIds.has(item.id)}
                              onChange={() => toggleItem(item.id)}
                              label={`${item.qty}x ${item.name_snapshot}`}
                            />
                          ) : (
                            <Text as="span" size="body">
                              <span style={secondary}>{item.qty}x</span> {item.name_snapshot}
                            </Text>
                          )}
                          <Text as="span" size="body" style={{ whiteSpace: "nowrap" }}>
                            {formatRp(item.line_total)}
                          </Text>
                        </div>
                      ))}
                    </div>
                  );
                })}

                <Divider />

                <div style={stack("var(--mp-spacing-2)")}>
                  <AmountRow label="Subtotal" value={detailSubtotal} />
                  <AmountRow label={`Service charge (${formatRate(SERVICE_CHARGE_RATE)})`} value={detailServiceCharge} />
                  <AmountRow label={`PBJT (${formatRate(PBJT_RATE)})`} value={detailTaxTotal} />
                </div>
                <AmountRow label="Total" value={detailTotal} strong />

                {canSplit && paymentMethods.length > 0 && (
                  <FormControl
                    label="Metode pembayaran"
                    htmlFor="split-method"
                    isInvalid={!!methodError}
                    errorMessage={methodError}
                  >
                    <Select
                      id="split-method"
                      isFullWidth
                      isInvalid={!!methodError}
                      placeholder="Metode pembayaran"
                      value={splitMethod}
                      onChange={(e) => {
                        setSplitMethod(e.target.value);
                        setMethodError(null);
                      }}
                      options={paymentMethods.map((m) => ({ value: m, label: m }))}
                    />
                  </FormControl>
                )}
                {canSplit && paymentMethods.length === 0 && (
                  <Banner variant="warning">Belum ada metode pembayaran. Tambahkan di Settings → Payment methods.</Banner>
                )}
              </div>
            )}
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant={canSplit && paymentMethods.length > 0 ? "secondary" : "primary"} onClick={printBill}>
                {canSplit ? "Print selected" : "Print"}
              </Button>
              {canSplit && paymentMethods.length > 0 && (
                <Button onClick={settleSelectedItems} isLoading={closingSelected}>
                  Settle selected
                </Button>
              )}
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
